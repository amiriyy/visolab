import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { HandState } from '../types/lab';

interface SolarLabSceneProps {
  handState: HandState;
  timeScale: number;
  onTimeScaleChange: (val: number) => void;
  resetSignal: number;
}

const PLANETS = [
  { name: 'Merkuriy', radius: 0.1, dist: 1.2, speed: 1.6, color: 0x94a3b8 },
  { name: 'Venera', radius: 0.16, dist: 1.65, speed: 1.2, color: 0xfbbf24 },
  { name: 'Yer', radius: 0.18, dist: 2.2, speed: 0.95, color: 0x3b82f6 },
  { name: 'Mars', radius: 0.13, dist: 2.75, speed: 0.78, color: 0xef4444 },
  { name: 'Yupiter', radius: 0.36, dist: 3.6, speed: 0.48, color: 0xf97316 },
  { name: 'Saturn', radius: 0.3, dist: 4.55, speed: 0.35, color: 0xeab308, ring: true },
];

export const SolarLabScene: React.FC<SolarLabSceneProps> = ({
  handState,
  timeScale,
  onTimeScaleChange,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handRef = useRef(handState);
  handRef.current = handState;
  const timeRef = useRef(timeScale);
  timeRef.current = timeScale;
  const onTimeChangeRef = useRef(onTimeScaleChange);
  onTimeChangeRef.current = onTimeScaleChange;

  const rootRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (rootRef.current) rootRef.current.rotation.set(0.35, 0, 0);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 3.8, 8.8);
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
    camera.position.set(0, 3.8, 8.8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const sunLight = new THREE.PointLight(0xfff7ed, 4, 30);
    scene.add(sunLight);

    const root = new THREE.Group();
    root.rotation.set(0.35, 0, 0);
    scene.add(root);
    rootRef.current = root;

    // Sun
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    root.add(sun);

    const planetNodes: {
      mesh: THREE.Group;
      dist: number;
      speed: number;
      offset: number;
    }[] = [];

    PLANETS.forEach((p, idx) => {
      const orbitGeo = new THREE.RingGeometry(p.dist - 0.012, p.dist + 0.012, 96);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      });
      const orbit = new THREE.Mesh(orbitGeo, orbitMat);
      orbit.rotation.x = -Math.PI / 2;
      root.add(orbit);

      const pGroup = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(p.radius, 24, 24),
        new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.5 })
      );
      pGroup.add(sphere);

      if (p.ring) {
        const sRing = new THREE.Mesh(
          new THREE.RingGeometry(p.radius * 1.35, p.radius * 2.1, 48),
          new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide,
          })
        );
        sRing.rotation.x = Math.PI / 2.4;
        pGroup.add(sRing);
      }

      root.add(pGroup);
      planetNodes.push({
        mesh: pGroup,
        dist: p.dist,
        speed: p.speed,
        offset: idx * 1.1,
      });
    });

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    let animId = 0;
    let simTime = 0;
    let lastTime = performance.now();
    let prevHandX = 0.5;
    let prevHandY = 0.5;
    let prevTwoDist = 0.35;
    let wasPinching = false;
    let wasTwoPinching = false;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      simTime += dt * timeRef.current;

      for (const pn of planetNodes) {
        const a = pn.offset + simTime * pn.speed;
        pn.mesh.position.set(Math.cos(a) * pn.dist, 0, Math.sin(a) * pn.dist);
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
          root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 2.8, -0.6, 1.3);
          if (dDist !== 0) {
            camera.position.z = THREE.MathUtils.clamp(camera.position.z - dDist * 10, 4, 16);
          }
          wasPinching = false;
        } else {
          wasTwoPinching = false;
          if (h.gesture === 'PINCH') {
            if (!wasPinching) {
              prevHandX = h.x;
              prevHandY = h.y;
              wasPinching = true;
            }
            const dx = Math.abs(h.x - prevHandX) > 0.0025 ? h.x - prevHandX : 0;
            const dy = Math.abs(h.y - prevHandY) > 0.0025 ? h.y - prevHandY : 0;
            prevHandX = h.x;
            prevHandY = h.y;

            root.rotation.y += dx * 4.5;
            root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 3.0, -0.6, 1.3);
          } else {
            wasPinching = false;
          }
        }
      } else {
        wasPinching = false;
        wasTwoPinching = false;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing" />;
};
