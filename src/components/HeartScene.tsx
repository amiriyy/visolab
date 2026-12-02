import { Loader2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HandState } from '../types/lab';

interface HeartSceneProps {
  handState: HandState;
  bpm: number;
  explodeAmount: number;
  onExplodeChange: (val: number) => void;
  showBloodFlow: boolean;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  resetSignal: number;
}

interface MeshRecord {
  id: string;
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  explodeVec: THREE.Vector3;
  baseScale: THREE.Vector3;
}

export const HeartScene: React.FC<HeartSceneProps> = ({
  handState,
  bpm,
  explodeAmount,
  onExplodeChange,
  showBloodFlow,
  selectedPartId,
  onSelectPart,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerDotRef = useRef<HTMLDivElement | null>(null);
  const ecgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [modelLoading, setModelLoading] = useState(true);
  const [modelError, setModelError] = useState<string | null>(null);

  const handRef = useRef(handState);
  handRef.current = handState;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const explodeRef = useRef(explodeAmount);
  explodeRef.current = explodeAmount;
  const bloodFlowRef = useRef(showBloodFlow);
  bloodFlowRef.current = showBloodFlow;
  const selectedPartRef = useRef(selectedPartId);
  selectedPartRef.current = selectedPartId;
  const onSelectPartRef = useRef(onSelectPart);
  onSelectPartRef.current = onSelectPart;
  const onExplodeChangeRef = useRef(onExplodeChange);
  onExplodeChangeRef.current = onExplodeChange;

  const heartRootRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (heartRootRef.current) {
      heartRootRef.current.rotation.set(0.05, -0.25, 0);
    }
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 0.2, 4.6);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020617, 0.045);

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 0.2, 4.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 9.0;
    controlsRef.current = controls;

    // Medical Studio Three-Point Lighting
    scene.add(new THREE.AmbientLight(0xe2e8f0, 0.9));

    const keyLight = new THREE.DirectionalLight(0xfff5f5, 2.4);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 1.1);
    fillLight.position.set(-5, 1, 3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
    rimLight.position.set(-3, 4, -5);
    scene.add(rimLight);

    const underLight = new THREE.PointLight(0xf43f5e, 1.0, 10);
    underLight.position.set(0, -3, 2);
    scene.add(underLight);

    // Lab holo-ring below specimen
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.65, 1.69, 64),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -1.75;
    scene.add(ring);

    const heartRoot = new THREE.Group();
    heartRoot.rotation.set(0.05, -0.25, 0);
    scene.add(heartRoot);
    heartRootRef.current = heartRoot;

    const meshRecords: MeshRecord[] = [];
    const clickableMeshes: THREE.Mesh[] = [];

    // Load real anatomical GLB model
    const loader = new GLTFLoader();
    loader.load(
      '/models/heart.glb',
      (gltf) => {
        const model = gltf.scene;

        // Compute bounding box to center and normalize scale
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetSize = 2.75;
        const scale = targetSize / maxDim;

        const modelWrapper = new THREE.Group();
        modelWrapper.scale.setScalar(scale);
        modelWrapper.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        modelWrapper.add(model);
        heartRoot.add(modelWrapper);

        // Register every anatomical mesh with its outward explode vector
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.userData.partId = mesh.name;
            clickableMeshes.push(mesh);

            // Clone material so each part can highlight independently
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => m.clone());
            } else if (mesh.material) {
              mesh.material = mesh.material.clone();
            }

            // Compute mesh center in model local space to determine radial explode direction
            mesh.geometry.computeBoundingBox();
            const mCenter = new THREE.Vector3();
            if (mesh.geometry.boundingBox) {
              mesh.geometry.boundingBox.getCenter(mCenter);
            }
            const dir = mCenter.clone().sub(center);
            if (dir.lengthSq() < 0.0001) dir.set(0, 0.2, 0.2);
            dir.normalize().multiplyScalar(0.55 / scale);

            meshRecords.push({
              id: mesh.name,
              mesh,
              basePos: mesh.position.clone(),
              explodeVec: dir,
              baseScale: mesh.scale.clone(),
            });
          }
        });

        setModelLoading(false);
      },
      undefined,
      (err) => {
        console.error('Failed to load heart.glb:', err);
        setModelError('3D yurak modelini yuklab bo‘lmadi');
        setModelLoading(false);
      }
    );

    // Subtle Oxygenated/Deoxygenated Blood Flow Particles around Great Vessels
    const flowGroup = new THREE.Group();
    heartRoot.add(flowGroup);

    const redCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, 0.2, -0.05),
      new THREE.Vector3(0.15, 0.55, 0.05),
      new THREE.Vector3(0.05, 1.05, -0.02),
      new THREE.Vector3(-0.22, 0.92, -0.25),
      new THREE.Vector3(-0.2, 0.1, -0.35),
    ]);
    const blueCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.45, 1.15, -0.05),
      new THREE.Vector3(-0.38, 0.45, 0.08),
      new THREE.Vector3(-0.18, -0.15, 0.25),
      new THREE.Vector3(-0.05, 0.45, 0.32),
      new THREE.Vector3(0.18, 0.72, 0.12),
    ]);

    const pGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const flowParticles: { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; offset: number }[] = [];

    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(pGeo, redMat);
      flowGroup.add(m);
      flowParticles.push({ mesh: m, curve: redCurve, offset: i / 14 });
    }
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(pGeo, blueMat);
      flowGroup.add(m);
      flowParticles.push({ mesh: m, curve: blueCurve, offset: i / 14 });
    }

    // Raycaster for mouse click & hand POINT gesture
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();

    const handlePointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as string;
        onSelectPartRef.current(partId);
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

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();
    let prevHandX = 0.5;
    let prevHandY = 0.5;
    let wasHandActive = false;
    let lastPointSelectTime = 0;
    const ecgHistory: number[] = new Array(120).fill(0);

    const drawEcg = (phase: number) => {
      const ecg = ecgCanvasRef.current;
      if (!ecg) return;
      const ctx = ecg.getContext('2d');
      if (!ctx) return;

      // Realistic P-QRS-T cardiac waveform
      let val = 0;
      if (phase > 0.08 && phase < 0.16) {
        val = Math.sin(((phase - 0.08) / 0.08) * Math.PI) * 0.2; // P wave
      } else if (phase >= 0.2 && phase < 0.23) {
        val = -0.18; // Q
      } else if (phase >= 0.23 && phase < 0.27) {
        val = 0.95; // R spike
      } else if (phase >= 0.27 && phase < 0.31) {
        val = -0.32; // S
      } else if (phase > 0.42 && phase < 0.56) {
        val = Math.sin(((phase - 0.42) / 0.14) * Math.PI) * 0.28; // T wave
      }

      ecgHistory.push(val);
      if (ecgHistory.length > 120) ecgHistory.shift();

      ctx.clearRect(0, 0, ecg.width, ecg.height);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const midY = ecg.height * 0.62;
      for (let i = 0; i < ecgHistory.length; i++) {
        const x = (i / (ecgHistory.length - 1)) * ecg.width;
        const y = midY - ecgHistory[i] * (ecg.height * 0.48);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // 1. Physiological Lub-Dub Pulse
      const beatFreq = bpmRef.current / 60;
      const phase = (elapsed * beatFreq) % 1;
      const lub = Math.exp(-Math.pow((phase - 0.24) / 0.055, 2)) * 0.055;
      const dub = Math.exp(-Math.pow((phase - 0.42) / 0.05, 2)) * 0.032;
      const pulse = 1 + lub + dub;

      drawEcg(phase);

      // 2. Hand Gesture Control
      const h = handRef.current;
      if (h.detected) {
        if (!wasHandActive) {
          prevHandX = h.x;
          prevHandY = h.y;
          wasHandActive = true;
        }
        const dx = h.x - prevHandX;
        const dy = h.y - prevHandY;
        prevHandX = h.x;
        prevHandY = h.y;

        if (h.gesture === 'ROTATE') {
          heartRoot.rotation.y += dx * 4.5;
          heartRoot.rotation.x = THREE.MathUtils.clamp(
            heartRoot.rotation.x + dy * 3.5,
            -1.1,
            1.1
          );
        } else if (h.gesture === 'PINCH') {
          const nextExplode = THREE.MathUtils.clamp(explodeRef.current + dx * 2.5, 0, 1);
          if (Math.abs(dx) > 0.002) {
            onExplodeChangeRef.current(nextExplode);
          }
        } else if (h.gesture === 'POINT') {
          if (pointerDotRef.current) {
            pointerDotRef.current.style.opacity = '1';
            pointerDotRef.current.style.left = `${h.pointerX * 100}%`;
            pointerDotRef.current.style.top = `${h.pointerY * 100}%`;
          }
          const now = performance.now();
          if (now - lastPointSelectTime > 300) {
            lastPointSelectTime = now;
            mouseNdc.set(h.pointerX * 2 - 1, -(h.pointerY * 2 - 1));
            raycaster.setFromCamera(mouseNdc, camera);
            const hits = raycaster.intersectObjects(clickableMeshes, false);
            if (hits.length > 0) {
              const partId = hits[0].object.userData.partId as string;
              onSelectPartRef.current(partId);
            }
          }
        }

        if (h.gesture !== 'POINT' && pointerDotRef.current) {
          pointerDotRef.current.style.opacity = '0';
        }
      } else {
        wasHandActive = false;
        if (pointerDotRef.current) {
          pointerDotRef.current.style.opacity = '0';
        }
      }

      // 3. Apply Exploded View + Heartbeat + Selection Highlight
      const exp = explodeRef.current;
      const selId = selectedPartRef.current;

      for (const rec of meshRecords) {
        rec.mesh.position.lerpVectors(
          rec.basePos,
          rec.basePos.clone().add(rec.explodeVec),
          exp
        );

        const isChamber =
          rec.id.includes('ventricle') || rec.id.includes('atrium') || rec.id.includes('wall');
        const pFactor = isChamber ? pulse : 1 + (pulse - 1) * 0.35;
        rec.mesh.scale.copy(rec.baseScale).multiplyScalar(pFactor);

        const isSelected = selId === rec.id;
        const mats = Array.isArray(rec.mesh.material) ? rec.mesh.material : [rec.mesh.material];
        for (const m of mats) {
          if (m && 'emissive' in m) {
            const stdMat = m as THREE.MeshStandardMaterial;
            if (isSelected) {
              stdMat.emissive.setHex(0x06b6d4);
              stdMat.emissiveIntensity = 0.32 + Math.sin(elapsed * 5) * 0.12;
            } else {
              stdMat.emissive.setHex(0x000000);
              stdMat.emissiveIntensity = 0;
            }
          }
        }
      }

      // 4. Blood Flow Particles
      flowGroup.visible = bloodFlowRef.current && exp < 0.2;
      if (flowGroup.visible) {
        const speed = 0.2 * (bpmRef.current / 72);
        for (const fp of flowParticles) {
          const t = (elapsed * speed + fp.offset) % 1;
          fp.curve.getPointAt(t, fp.mesh.position);
        }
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
      {/* Live ECG Monitor Overlay */}
      <div className="pointer-events-none absolute left-4 top-4 z-20 flex flex-col gap-1 rounded-xl border border-emerald-500/30 bg-slate-950/80 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
          <span>EKG Monitor (Real-Time)</span>
          <span className="font-mono">{bpm} BPM</span>
        </div>
        <canvas ref={ecgCanvasRef} width={180} height={44} className="rounded bg-slate-900/60" />
      </div>

      {/* Loading / Error State */}
      {modelLoading && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/75 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
          <span className="text-sm font-medium text-cyan-200">
            Realistik 3D Anatomik Yurak yuklanmoqda...
          </span>
        </div>
      )}

      {modelError && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 text-sm text-rose-400">
          {modelError}
        </div>
      )}

      {/* Virtual Hand Laser Pointer */}
      <div
        ref={pointerDotRef}
        className="pointer-events-none absolute z-20 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300 bg-emerald-400/40 opacity-0 shadow-[0_0_20px_#34d399] transition-opacity duration-150"
      />
    </div>
  );
};
