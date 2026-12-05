import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { configureSmartboardControls, createAdaptiveQuality, disposeObject3D, zoomCameraRadial } from '../utils/sceneInteraction';
import type { HandState } from '../types/lab';

export type AtomElementId = 'H' | 'He' | 'C' | 'O';

interface AtomLabSceneProps {
  handStateRef: React.RefObject<HandState>;
  element: AtomElementId;
  orbitSpeed: number;
  onOrbitSpeedChange?: (val: number) => void;
  resetSignal: number;
}

const ELEMENTS: Record<
  AtomElementId,
  {
    name: string;
    atomicNumber: number;
    mass: string;
    config: string;
    protons: number;
    neutrons: number;
    shells: number[];
  }
> = {
  H: {
    name: 'Vodorod (Hydrogen)',
    atomicNumber: 1,
    mass: '1.008 u',
    config: '1s¹',
    protons: 1,
    neutrons: 0,
    shells: [1],
  },
  He: {
    name: 'Geliy (Helium)',
    atomicNumber: 2,
    mass: '4.0026 u',
    config: '1s²',
    protons: 2,
    neutrons: 2,
    shells: [2],
  },
  C: {
    name: 'Uglerod (Carbon)',
    atomicNumber: 6,
    mass: '12.011 u',
    config: '1s² 2s² 2p²',
    protons: 6,
    neutrons: 6,
    shells: [2, 4],
  },
  O: {
    name: 'Kislorod (Oxygen)',
    atomicNumber: 8,
    mass: '15.999 u',
    config: '1s² 2s² 2p⁴',
    protons: 8,
    neutrons: 8,
    shells: [2, 6],
  },
};

export const AtomLabScene: React.FC<AtomLabSceneProps> = ({
  handStateRef,
  element,
  orbitSpeed,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handRef = handStateRef;
  const speedRef = useRef(orbitSpeed);
  const electronsRef = useRef<{
    mesh: THREE.Mesh;
    trails: THREE.Mesh[];
    radius: number;
    angleOffset: number;
    speedMul: number;
  }[]>([]);

  useEffect(() => {
    speedRef.current = orbitSpeed;
  }, [orbitSpeed]);

  const rootRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (rootRef.current) rootRef.current.rotation.set(0.25, 0.2, 0);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 0.5, 6.2);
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
    camera.position.set(0, 0.5, 6.2);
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
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const pLight = new THREE.PointLight(0x38bdf8, 3.5, 20);
    pLight.position.set(3, 4, 4);
    scene.add(pLight);

    const root = new THREE.Group();
    root.rotation.set(0.25, 0.2, 0);
    scene.add(root);
    rootRef.current = root;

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

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      for (const el of electronsRef.current) {
        const angle = el.angleOffset + elapsed * speedRef.current * el.speedMul;
        el.mesh.position.set(Math.cos(angle) * el.radius, Math.sin(angle) * el.radius, 0);
        el.trails.forEach((tm, ti) => {
          const ta = angle - (ti + 1) * 0.11;
          tm.position.set(Math.cos(ta) * el.radius, Math.sin(ta) * el.radius, 0);
        });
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

          root.rotation.y += dx * 4.2;
          root.rotation.x += dy * 3.2;
          if (dDist !== 0) {
            zoomCameraRadial(camera, controls, -dDist * 8, 3, 12);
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
              zoomCameraRadial(camera, controls, dy * 9, 3, 12);
            } else {
              root.rotation.y += dx * 4.8;
              root.rotation.x += dy * 3.6;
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

  // Rebuild only atom meshes when element changes (preserves WebGL context)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    disposeObject3D(root);
    root.clear();

    const cfg = ELEMENTS[element];
    const nucleonGeo = new THREE.SphereGeometry(0.18, 22, 22);
    const protonMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      roughness: 0.22,
    });
    const neutronMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
    });

    const totalNucleons = cfg.protons + cfg.neutrons;
    for (let i = 0; i < totalNucleons; i++) {
      const isProton = i % 2 === 0 && i / 2 < cfg.protons;
      const m = new THREE.Mesh(nucleonGeo, isProton ? protonMat : neutronMat);
      if (totalNucleons > 1) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / totalNucleons);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = 0.26;
        m.position.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
          r * Math.cos(phi)
        );
      }
      root.add(m);
    }

    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.14,
        side: THREE.BackSide,
      })
    );
    root.add(aura);

    const electronGeo = new THREE.SphereGeometry(0.09, 16, 16);
    const trailGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const electronMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.4,
    });

    const electrons: typeof electronsRef.current = [];
    cfg.shells.forEach((count, shellIdx) => {
      const radius = 1.35 + shellIdx * 0.95;
      const ringGroup = new THREE.Group();
      ringGroup.rotation.set(shellIdx * 0.65 + 0.3, shellIdx * 0.85, 0);
      root.add(ringGroup);

      const orbitGeo = new THREE.TorusGeometry(radius, 0.015, 12, 80);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.38,
      });
      ringGroup.add(new THREE.Mesh(orbitGeo, orbitMat));

      for (let e = 0; e < count; e++) {
        const em = new THREE.Mesh(electronGeo, electronMat);
        ringGroup.add(em);

        const trails: THREE.Mesh[] = [];
        for (let t = 0; t < 4; t++) {
          const tm = new THREE.Mesh(trailGeo, trailMat);
          tm.scale.setScalar(1 - t * 0.2);
          ringGroup.add(tm);
          trails.push(tm);
        }

        electrons.push({
          mesh: em,
          trails,
          radius,
          angleOffset: (e / count) * Math.PI * 2,
          speedMul: 1.6 / (shellIdx + 1),
        });
      }
    });

    electronsRef.current = electrons;
  }, [element]);

  const info = ELEMENTS[element];

  return (
    <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing">
      {/* Compact Element Card */}
      <div className="pointer-events-none fixed left-4 top-4 z-20 rounded-2xl border border-amber-400/30 bg-slate-950/80 px-4 py-3 text-xs text-slate-200 backdrop-blur-xl">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black text-amber-400">{element}</span>
          <span className="font-bold text-white">{info.name}</span>
        </div>
        <div className="mt-1.5 flex gap-3 text-[11px] text-slate-300">
          <span>Z = {info.atomicNumber}</span>
          <span>•</span>
          <span>{info.mass}</span>
          <span>•</span>
          <span className="font-mono text-cyan-300">{info.config}</span>
        </div>
      </div>
    </div>
  );
};
