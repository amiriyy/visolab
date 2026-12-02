import { X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { HandState } from '../types/lab';

interface SolarLabSceneProps {
  handState: HandState;
  timeScale: number;
  onTimeScaleChange: (val: number) => void;
  resetSignal: number;
}

interface PlanetData {
  id: string;
  name: string;
  radius: number;
  dist: number;
  speed: number;
  type: 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn';
  distanceAu: string;
  period: string;
  temp: string;
  fact: string;
}

const PLANETS: PlanetData[] = [
  {
    id: 'mercury',
    name: 'Merkuriy',
    radius: 0.11,
    dist: 1.35,
    speed: 1.6,
    type: 'mercury',
    distanceAu: '57.9 mln km',
    period: '88 kun',
    temp: '-180°C .. +430°C',
    fact: 'Quyoshga eng yaqin va Quyosh tizimidagi eng kichik sayyora.',
  },
  {
    id: 'venus',
    name: 'Venera',
    radius: 0.17,
    dist: 1.85,
    speed: 1.2,
    type: 'venus',
    distanceAu: '108.2 mln km',
    period: '225 kun',
    temp: '+465°C',
    fact: 'Zich atmosferasi tufayli Quyosh tizimidagi eng issiq sayyora.',
  },
  {
    id: 'earth',
    name: 'Yer',
    radius: 0.2,
    dist: 2.45,
    speed: 0.95,
    type: 'earth',
    distanceAu: '149.6 mln km (1 AU)',
    period: '365.25 kun',
    temp: '+15°C (o‘rtacha)',
    fact: 'Suyuq suv va hayot mavjud bo‘lgan yagona ma’lum sayyora.',
  },
  {
    id: 'mars',
    name: 'Mars',
    radius: 0.14,
    dist: 3.05,
    speed: 0.78,
    type: 'mars',
    distanceAu: '227.9 mln km',
    period: '687 kun',
    temp: '-63°C',
    fact: 'Quyosh tizimidagi eng baland tog‘ — Olimp vulqoni (21.9 km) shu yerda.',
  },
  {
    id: 'jupiter',
    name: 'Yupiter',
    radius: 0.4,
    dist: 4.0,
    speed: 0.48,
    type: 'jupiter',
    distanceAu: '778.5 mln km',
    period: '11.86 yil',
    temp: '-110°C',
    fact: 'Eng yirik gaz giganti; mashhur Katta Qizil Dog‘ — asrlar davom etayotgan bo‘ron.',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    radius: 0.33,
    dist: 5.1,
    speed: 0.35,
    type: 'saturn',
    distanceAu: '1.43 mlrd km',
    period: '29.45 yil',
    temp: '-140°C',
    fact: 'Muz va tosh bo‘laklaridan iborat ulkan halqalar tizimiga ega.',
  },
];

function createPlanetTexture(type: PlanetData['type'] | 'sun'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (type === 'sun') {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.5, '#fbbf24');
    grad.addColorStop(1, '#ea580c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,200,0.22)' : 'rgba(194,65,12,0.2)';
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 256, 4 + Math.random() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'earth') {
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, 512, 256);
    // Continents
    ctx.fillStyle = '#15803d';
    for (let i = 0; i < 32; i++) {
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 512,
        40 + Math.random() * 176,
        15 + Math.random() * 45,
        10 + Math.random() * 25,
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    // Polar ice caps
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.fillRect(0, 0, 512, 16);
    ctx.fillRect(0, 240, 512, 16);
    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    for (let i = 0; i < 45; i++) {
      ctx.fillRect(Math.random() * 512, Math.random() * 256, 30 + Math.random() * 60, 4);
    }
  } else if (type === 'jupiter') {
    const bands = ['#d97706', '#fde68a', '#b45309', '#f59e0b', '#fef3c7', '#92400e'];
    for (let y = 0; y < 256; y += 14) {
      ctx.fillStyle = bands[(y / 14) % bands.length];
      ctx.fillRect(0, y, 512, 15);
    }
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(320, 155, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'saturn') {
    const bands = ['#eab308', '#fef08a', '#ca8a04', '#fde047', '#a16207'];
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = bands[(y / 16) % bands.length];
      ctx.fillRect(0, y, 512, 17);
    }
  } else if (type === 'mars') {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = 'rgba(124, 45, 18, 0.45)';
    for (let i = 0; i < 50; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 256, 6 + Math.random() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = type === 'venus' ? '#d97706' : '#64748b';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 60; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 256, 3 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return new THREE.CanvasTexture(c);
}

export const SolarLabScene: React.FC<SolarLabSceneProps> = ({
  handState,
  timeScale,
  onTimeScaleChange,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetData | null>(null);

  const handRef = useRef(handState);
  const timeRef = useRef(timeScale);
  const onTimeChangeRef = useRef(onTimeScaleChange);

  useEffect(() => {
    handRef.current = handState;
    timeRef.current = timeScale;
    onTimeChangeRef.current = onTimeScaleChange;
  }, [handState, timeScale, onTimeScaleChange]);

  const rootRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (rootRef.current) rootRef.current.rotation.set(0.35, 0, 0);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 4.2, 9.6);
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const sunLight = new THREE.PointLight(0xfff7ed, 4.5, 40);
    scene.add(sunLight);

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
          roughness: 0.65,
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

    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();
    const handlePointerDown = (e: PointerEvent) => {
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

      sun.rotation.y += 0.003;
      for (const pn of planetNodes) {
        const a = pn.offset + simTime * pn.data.speed;
        pn.group.position.set(Math.cos(a) * pn.data.dist, 0, Math.sin(a) * pn.data.dist);
        pn.sphere.rotation.y += 0.012;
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
              camera.position.z = THREE.MathUtils.clamp(camera.position.z + dy * 11, 4, 16);
            } else {
              root.rotation.y += dx * 4.5;
              root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 3.0, -0.6, 1.3);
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
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing">
      {selectedPlanet && (
        <div className="pointer-events-auto fixed left-4 top-4 z-30 w-72 rounded-2xl border border-indigo-400/40 bg-slate-950/88 p-4 text-slate-100 shadow-2xl backdrop-blur-xl">
          <button
            onClick={() => setSelectedPlanet(null)}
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
        </div>
      )}
    </div>
  );
};
