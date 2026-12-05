import { ArrowLeft, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { configureSmartboardControls, createAdaptiveQuality, createHandOrbitZoomController, disposeObject3D } from '../utils/sceneInteraction';
import type { HandState } from '../types/lab';

interface SolarLabSceneProps {
  handStateRef: React.RefObject<HandState>;
  timeScale: number;
  onTimeScaleChange?: (val: number) => void;
  resetSignal: number;
}

interface PlanetData {
  id: string;
  name: string;
  radius: number;
  dist: number;
  speed: number;
  type: 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';
  distanceAu: string;
  period: string;
  temp: string;
  fact: string;
}

const PLANETS: PlanetData[] = [
  {
    id: 'mercury',
    name: 'Merkuriy',
    radius: 0.13,
    dist: 1.4,
    speed: 1.5,
    type: 'mercury',
    distanceAu: '57.9 mln km',
    period: '88 kun',
    temp: '-180°C .. +430°C',
    fact: 'Quyoshga eng yaqin va Quyosh tizimidagi eng kichik sayyora.',
  },
  {
    id: 'venus',
    name: 'Venera',
    radius: 0.19,
    dist: 1.95,
    speed: 1.15,
    type: 'venus',
    distanceAu: '108.2 mln km',
    period: '225 kun',
    temp: '+465°C',
    fact: 'Zich atmosferasi tufayli Quyosh tizimidagi eng issiq sayyora.',
  },
  {
    id: 'earth',
    name: 'Yer',
    radius: 0.22,
    dist: 2.55,
    speed: 0.92,
    type: 'earth',
    distanceAu: '149.6 mln km (1 AU)',
    period: '365.25 kun',
    temp: '+15°C (o‘rtacha)',
    fact: 'Suyuq suv va hayot mavjud bo‘lgan yagona ma’lum sayyora.',
  },
  {
    id: 'mars',
    name: 'Mars',
    radius: 0.16,
    dist: 3.15,
    speed: 0.74,
    type: 'mars',
    distanceAu: '227.9 mln km',
    period: '687 kun',
    temp: '-63°C',
    fact: 'Quyosh tizimidagi eng baland tog‘ — Olimp vulqoni (21.9 km) shu yerda.',
  },
  {
    id: 'jupiter',
    name: 'Yupiter',
    radius: 0.42,
    dist: 4.1,
    speed: 0.46,
    type: 'jupiter',
    distanceAu: '778.5 mln km',
    period: '11.86 yil',
    temp: '-110°C',
    fact: 'Eng yirik gaz giganti; mashhur Katta Qizil Dog‘ — asrlar davom etayotgan bo‘ron.',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    radius: 0.35,
    dist: 5.2,
    speed: 0.34,
    type: 'saturn',
    distanceAu: '1.43 mlrd km',
    period: '29.45 yil',
    temp: '-140°C',
    fact: 'Muz va tosh bo‘laklaridan iborat ulkan halqalar tizimiga ega.',
  },
  {
    id: 'uranus',
    name: 'Uran',
    radius: 0.24,
    dist: 6.2,
    speed: 0.24,
    type: 'uranus',
    distanceAu: '2.87 mlrd km',
    period: '84 yil',
    temp: '-195°C',
    fact: 'O‘z o‘qi atrofida deyarli yonboshlab (98°) aylanadigan muz giganti.',
  },
  {
    id: 'neptune',
    name: 'Neptun',
    radius: 0.23,
    dist: 7.1,
    speed: 0.18,
    type: 'neptune',
    distanceAu: '4.50 mlrd km',
    period: '164.8 yil',
    temp: '-200°C',
    fact: 'Quyosh tizimidagi eng kuchli — 2,100 km/soat tezlikdagi shamollar sayyorasi.',
  },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPlanetTexture(type: PlanetData['type'] | 'sun'): THREE.CanvasTexture {
  const seedMap: Record<string, number> = {
    sun: 101,
    mercury: 202,
    venus: 303,
    earth: 404,
    mars: 505,
    jupiter: 606,
    saturn: 707,
    uranus: 808,
    neptune: 909,
  };
  const rand = mulberry32(seedMap[type] ?? 999);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (type === 'sun') {
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.5, '#fbbf24');
    grad.addColorStop(1, '#ea580c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,200,0.2)' : 'rgba(194,65,12,0.22)';
      ctx.beginPath();
      ctx.arc(rand() * 1024, rand() * 512, 6 + rand() * 28, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'earth') {
    const ocean = ctx.createLinearGradient(0, 0, 0, 512);
    ocean.addColorStop(0, '#075985');
    ocean.addColorStop(0.5, '#0369a1');
    ocean.addColorStop(1, '#075985');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, 1024, 512);

    // Continents with coastal shading
    for (let i = 0; i < 55; i++) {
      const cx = rand() * 1024;
      const cy = 70 + rand() * 372;
      const rx = 22 + rand() * 75;
      const ry = 14 + rand() * 44;
      ctx.fillStyle = i % 3 === 0 ? '#166534' : i % 3 === 1 ? '#15803d' : '#854d0e';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Polar ice caps
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.fillRect(0, 0, 1024, 34);
    ctx.fillRect(0, 478, 1024, 34);
    // Swirl clouds
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    for (let i = 0; i < 95; i++) {
      ctx.beginPath();
      ctx.ellipse(
        rand() * 1024,
        rand() * 512,
        28 + rand() * 90,
        4 + rand() * 10,
        0.1,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  } else if (type === 'jupiter') {
    const bands = ['#d97706', '#fde68a', '#9a3412', '#f59e0b', '#fef3c7', '#7c2d12', '#fbbf24'];
    for (let y = 0; y < 512; y += 22) {
      ctx.fillStyle = bands[(y / 22) % bands.length];
      ctx.fillRect(0, y, 1024, 24);
    }
    // Great Red Spot
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(640, 310, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (type === 'saturn') {
    const bands = ['#eab308', '#fef08a', '#ca8a04', '#fde047', '#a16207'];
    for (let y = 0; y < 512; y += 24) {
      ctx.fillStyle = bands[(y / 24) % bands.length];
      ctx.fillRect(0, y, 1024, 26);
    }
  } else if (type === 'mars') {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(124, 45, 18, 0.45)' : 'rgba(251, 146, 60, 0.18)';
      ctx.beginPath();
      ctx.arc(rand() * 1024, rand() * 512, 8 + rand() * 38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
    ctx.fillRect(0, 0, 1024, 18);
    ctx.fillRect(0, 494, 1024, 18);
  } else if (type === 'uranus') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#a5f3fc');
    grad.addColorStop(0.5, '#67e8f9');
    grad.addColorStop(1, '#22d3ee');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
  } else if (type === 'neptune') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1d4ed8');
    grad.addColorStop(0.5, '#2563eb');
    grad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = 'rgba(147, 197, 253, 0.25)';
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(rand() * 900, rand() * 500, 40 + rand() * 120, 6 + rand() * 10);
    }
  } else {
    ctx.fillStyle = type === 'venus' ? '#d97706' : '#64748b';
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.arc(rand() * 1024, rand() * 512, 4 + rand() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

export const SolarLabScene: React.FC<SolarLabSceneProps> = ({
  handStateRef,
  timeScale,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetData | null>(null);

  const handRef = handStateRef;
  const timeRef = useRef(timeScale);
  const selectedRef = useRef<PlanetData | null>(selectedPlanet);

  useEffect(() => {
    timeRef.current = timeScale;
    selectedRef.current = selectedPlanet;
  }, [timeScale, selectedPlanet]);

  const rootRef = useRef<THREE.Group | null>(null);
  const focusGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const flyTargetRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    setSelectedPlanet(null);
    if (rootRef.current) rootRef.current.rotation.set(0.35, 0, 0);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 4.2, 9.6);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  // Rebuild Google-Earth-style single-planet focus mesh when selectedPlanet changes
  useEffect(() => {
    const focusGroup = focusGroupRef.current;
    if (!focusGroup) return;
    disposeObject3D(focusGroup);
    focusGroup.clear();
    if (!selectedPlanet) return;

    const planetSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 64, 64),
      new THREE.MeshStandardMaterial({
        map: createPlanetTexture(selectedPlanet.type),
        roughness: 0.55,
        metalness: 0.05,
      })
    );
    focusGroup.add(planetSphere);

    if (selectedPlanet.type === 'earth') {
      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(1.53, 48, 48),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.2,
          side: THREE.BackSide,
        })
      );
      focusGroup.add(atmo);
    }

    if (selectedPlanet.type === 'saturn') {
      const sRing = new THREE.Mesh(
        new THREE.RingGeometry(1.85, 3.05, 96),
        new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        })
      );
      sRing.rotation.x = Math.PI / 2.35;
      focusGroup.add(sRing);
    }

    if (cameraRef.current && controlsRef.current) {
      flyTargetRef.current = new THREE.Vector3(0, 0.4, 4.4);
      controlsRef.current.target.set(0, 0, 0);
    }
  }, [selectedPlanet]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      150
    );
    camera.position.set(0, 4.2, 9.6);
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

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sunLight = new THREE.PointLight(0xfff7ed, 4.5, 45);
    scene.add(sunLight);
    const focusKey = new THREE.DirectionalLight(0xffffff, 1.4);
    focusKey.position.set(4, 3, 5);
    scene.add(focusKey);

    // 2,000-star field
    const starPositions = new Float32Array(2000 * 3);
    for (let i = 0; i < 2000; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 90;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 90;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.09 })));

    const root = new THREE.Group();
    root.rotation.set(0.35, 0, 0);
    scene.add(root);
    rootRef.current = root;

    // Dedicated Google Earth-style Focus Group
    const focusGroup = new THREE.Group();
    focusGroup.visible = false;
    scene.add(focusGroup);
    focusGroupRef.current = focusGroup;

    // Sun + Corona Glow
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 40, 40),
      new THREE.MeshBasicMaterial({ map: createPlanetTexture('sun') })
    );
    const corona = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.22,
        side: THREE.BackSide,
      })
    );
    root.add(sun, corona);

    const planetNodes: {
      data: PlanetData;
      group: THREE.Group;
      sphere: THREE.Mesh;
      offset: number;
    }[] = [];
    const clickablePlanets: THREE.Mesh[] = [];

    PLANETS.forEach((p, idx) => {
      const orbitGeo = new THREE.RingGeometry(p.dist - 0.012, p.dist + 0.012, 96);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      });
      const orbit = new THREE.Mesh(orbitGeo, orbitMat);
      orbit.rotation.x = -Math.PI / 2;
      root.add(orbit);

      const pGroup = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(p.radius, 32, 32),
        new THREE.MeshStandardMaterial({
          map: createPlanetTexture(p.type),
          roughness: 0.6,
        })
      );
      sphere.userData.planet = p;
      clickablePlanets.push(sphere);
      pGroup.add(sphere);

      if (p.type === 'earth') {
        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(p.radius * 1.08, 24, 24),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.22,
            side: THREE.BackSide,
          })
        );
        pGroup.add(atmo);
      }

      if (p.type === 'saturn') {
        const sRing = new THREE.Mesh(
          new THREE.RingGeometry(p.radius * 1.35, p.radius * 2.25, 64),
          new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.68,
            side: THREE.DoubleSide,
          })
        );
        sRing.rotation.x = Math.PI / 2.35;
        pGroup.add(sRing);
      }

      root.add(pGroup);
      planetNodes.push({ data: p, group: pGroup, sphere, offset: idx * 1.15 });
    });

    // Asteroid Belt between Mars (2.95) and Jupiter (4.1)
    const astCount = 450;
    const astPos = new Float32Array(astCount * 3);
    for (let i = 0; i < astCount; i++) {
      const a = (i / astCount) * Math.PI * 2 + (i % 7) * 0.13;
      const r = 3.35 + ((i * 37) % 100) / 220;
      astPos[i * 3] = Math.cos(a) * r;
      astPos[i * 3 + 1] = (((i * 19) % 100) / 100 - 0.5) * 0.22;
      astPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const astGeo = new THREE.BufferGeometry();
    astGeo.setAttribute('position', new THREE.BufferAttribute(astPos, 3));
    const astMat = new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.045, transparent: true, opacity: 0.7 });
    root.add(new THREE.Points(astGeo, astMat));

    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;
    const handlePointerDown = (e: PointerEvent) => {
      if (e.isPrimary) pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!e.isPrimary || !pointerDownPos) return;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (moved >= 8 || selectedRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const hits = raycaster.intersectObjects(clickablePlanets, false);
      if (hits.length > 0) {
        const p = hits[0].object.userData.planet as PlanetData;
        if (p) setSelectedPlanet(p);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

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
    const updateHandControls = createHandOrbitZoomController({
      minDist: 2.5,
      maxDist: 16,
      minRotX: -0.9,
      maxRotX: 1.3,
      rotSpeedY: 4.5,
      rotSpeedX: 3.0,
      zoomSpeed: 11,
    });

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      simTime += dt * timeRef.current;

      const isFocused = Boolean(selectedRef.current);
      root.visible = !isFocused;
      focusGroup.visible = isFocused;
      sunLight.visible = !isFocused;
      focusKey.visible = isFocused;

      const activeTarget = isFocused ? focusGroup : root;

      if (isFocused) {
        focusGroup.rotation.y += 0.0025;
      } else {
        sun.rotation.y += 0.003;
        for (const pn of planetNodes) {
          const a = pn.offset + simTime * pn.data.speed;
          pn.group.position.set(Math.cos(a) * pn.data.dist, 0, Math.sin(a) * pn.data.dist);
          pn.sphere.rotation.y += 0.012;
        }
      }

      if (flyTargetRef.current) {
        camera.position.lerp(flyTargetRef.current, 0.09);
        if (camera.position.distanceTo(flyTargetRef.current) < 0.05) {
          flyTargetRef.current = null;
        }
      }

      updateHandControls(handRef.current, activeTarget, camera, controls);

      controls.update();
      tickQuality(performance.now());
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const exitFocus = () => {
    setSelectedPlanet(null);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 4.2, 9.6);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing">
      {selectedPlanet && (
        <div className="pointer-events-auto fixed left-4 top-4 z-30 w-72 rounded-2xl border border-indigo-400/40 bg-slate-950/90 p-4 text-slate-100 shadow-2xl backdrop-blur-xl">
          <button
            onClick={exitFocus}
            className="absolute right-2.5 top-2.5 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <h3 className="text-base font-extrabold text-amber-300">{selectedPlanet.name}</h3>
          <div className="mt-2 space-y-1 text-xs text-slate-300">
            <p>
              <span className="text-slate-400">Masofa:</span> {selectedPlanet.distanceAu}
            </p>
            <p>
              <span className="text-slate-400">Orbita davri:</span> {selectedPlanet.period}
            </p>
            <p>
              <span className="text-slate-400">Harorat:</span> {selectedPlanet.temp}
            </p>
          </div>
          <p className="mt-2.5 rounded-xl bg-slate-900 p-2.5 text-[11px] text-cyan-200">
            💡 {selectedPlanet.fact}
          </p>
          <button
            onClick={exitFocus}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quyosh tizimiga qaytish
          </button>
        </div>
      )}
    </div>
  );
};
