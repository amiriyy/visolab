import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { configureSmartboardControls, createAdaptiveQuality, disposeObject3D, zoomCameraRadial } from '../utils/sceneInteraction';
import type { HandState } from '../types/lab';
import { compileMathFormula, type CompiledMathFn } from '../utils/mathEval';

export type MathPresetId = 'wave' | 'ripple' | 'saddle' | 'paraboloid' | 'custom';

interface MathLabSceneProps {
  handStateRef: React.RefObject<HandState>;
  preset: MathPresetId;
  customFormula: string;
  amplitude: number;
  onAmplitudeChange?: (val: number) => void;
  wireframe: boolean;
  animateWave: boolean;
  resetSignal: number;
}

function evalPreset(preset: MathPresetId, x: number, y: number, t: number): number {
  switch (preset) {
    case 'wave':
      return Math.sin(x * 1.1 + t) * Math.cos(y * 1.1 + t * 0.7);
    case 'ripple': {
      const r = Math.hypot(x, y);
      return Math.sin(r * 1.6 - t * 2.2) * Math.exp(-r * 0.12);
    }
    case 'saddle':
      return (x * x - y * y) * 0.08 * (1 + 0.15 * Math.sin(t));
    case 'paraboloid':
      return (x * x + y * y) * 0.06 - 1.0;
    default:
      return 0;
  }
}

export const MathLabScene: React.FC<MathLabSceneProps> = ({
  handStateRef,
  preset,
  customFormula,
  amplitude,
  wireframe,
  animateWave,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handRef = handStateRef;
  const presetRef = useRef(preset);
  const customFnRef = useRef<CompiledMathFn | null>(null);
  const ampRef = useRef(amplitude);
  const wireRef = useRef(wireframe);
  const animWaveRef = useRef(animateWave);
  const surfaceDirtyRef = useRef(true);

  useEffect(() => {
    presetRef.current = preset;
    ampRef.current = amplitude;
    wireRef.current = wireframe;
    animWaveRef.current = animateWave;
    surfaceDirtyRef.current = true;
  }, [preset, amplitude, wireframe, animateWave]);

  useEffect(() => {
    const { fn } = compileMathFormula(customFormula);
    customFnRef.current = fn;
    surfaceDirtyRef.current = true;
  }, [customFormula]);

  const rootRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (rootRef.current) rootRef.current.rotation.set(0.35, -0.5, 0);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 3.2, 8.5);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 3.2, 8.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    const tickQuality = createAdaptiveQuality(renderer, 1.5);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    configureSmartboardControls(controls);
    controls.minDistance = 4;
    controls.maxDistance = 16;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dirLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    dirLight.position.set(5, 8, 5);
    scene.add(dirLight);

    const root = new THREE.Group();
    root.rotation.set(0.35, -0.5, 0);
    scene.add(root);
    rootRef.current = root;

    const grid = new THREE.GridHelper(8, 16, 0x22d3ee, 0x1e293b);
    grid.position.y = -1.6;
    root.add(grid);

    const axes = new THREE.AxesHelper(4.4);
    root.add(axes);

    const segs = 64;
    const size = 7.2;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.35,
      metalness: 0.15,
      wireframe: wireRef.current,
    });

    const surface = new THREE.Mesh(geo, mat);
    root.add(surface);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    let animId = 0;
    const clock = new THREE.Clock();
    let prevHandX = 0.5;
    let prevHandY = 0.5;
    let prevTwoDist = 0.35;
    let wasPinching = false;
    let wasTwoPinching = false;
    const colorObj = new THREE.Color();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = animWaveRef.current ? clock.getElapsedTime() * 1.4 : 0;

      mat.wireframe = wireRef.current;
      const posAttr = geo.attributes.position;
      const colAttr = geo.attributes.color;
      const amp = ampRef.current;
      const curPreset = presetRef.current;
      const customFn = customFnRef.current;

      if (animWaveRef.current || surfaceDirtyRef.current) {
        surfaceDirtyRef.current = false;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const z = posAttr.getZ(i);
          let rawY = 0;
          if (curPreset === 'custom' && customFn) {
            try {
              const v = customFn(x, z, t);
              rawY = Number.isFinite(v) ? THREE.MathUtils.clamp(v, -3.5, 3.5) : 0;
            } catch {
              rawY = 0;
            }
          } else {
            rawY = evalPreset(curPreset, x, z, t);
          }

          const y = rawY * amp;
          posAttr.setY(i, y);

          const normH = THREE.MathUtils.clamp((y + 1.5) / 3.0, 0, 1);
          colorObj.setHSL(0.62 - normH * 0.58, 0.9, 0.55);
          colAttr.setXYZ(i, colorObj.r, colorObj.g, colorObj.b);
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        geo.computeVertexNormals();
      }

      const h = handRef.current;
      if (h.detected) {
        if (h.handCount === 2 && h.twoHandBothPinched) {
          if (!wasTwoPinching) {
            prevHandX = h.x;
            prevHandY = h.y;
            prevTwoDist = h.twoHandDistance;
            wasTwoPinching = true;
          }
          const dx = Math.abs(h.x - prevHandX) > 0.0025 ? h.x - prevHandX : 0;
          const dy = Math.abs(h.y - prevHandY) > 0.0025 ? h.y - prevHandY : 0;
          const dDist =
            Math.abs(h.twoHandDistance - prevTwoDist) > 0.0025
              ? h.twoHandDistance - prevTwoDist
              : 0;
          prevHandX = h.x;
          prevHandY = h.y;
          prevTwoDist = h.twoHandDistance;

          root.rotation.y += dx * 4.0;
          root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 2.8, -0.8, 1.2);
          if (dDist !== 0) {
            zoomCameraRadial(camera, controls, -dDist * 9, 4, 15);
          }
          wasPinching = false;
        } else {
          wasTwoPinching = false;
          if (h.gesture === 'PINCH' || h.gesture === 'ZOOM') {
            if (!wasPinching) {
              prevHandX = h.x;
              prevHandY = h.y;
              wasPinching = true;
            }
            const dx = Math.abs(h.x - prevHandX) > 0.0025 ? h.x - prevHandX : 0;
            const dy = Math.abs(h.y - prevHandY) > 0.0025 ? h.y - prevHandY : 0;
            prevHandX = h.x;
            prevHandY = h.y;

            if (h.gesture === 'ZOOM') {
              zoomCameraRadial(camera, controls, dy * 10, 4, 15);
            } else {
              root.rotation.y += dx * 4.5;
              root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 3.2, -0.8, 1.2);
            }
          } else {
            wasPinching = false;
          }
        }
      } else {
        wasPinching = false;
        wasTwoPinching = false;
      }

      controls.update();
      tickQuality(performance.now());
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing" />;
};
