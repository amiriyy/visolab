import { Loader2, Volume2, VolumeX, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyStudioEnvironment, configureSmartboardControls, createAdaptiveQuality, disposeObject3D, panCamera, setControlsPanMode, zoomCameraRadial } from '../utils/sceneInteraction';
import { HEART_PARTS } from '../data/heartData';
import type { AppLanguage, HandState, HeartClinicalMode, ThemeMode } from '../types/lab';
import { playHeartThump } from '../utils/heartAudio';
import { speakText, stopSpeech } from '../utils/speech';

interface HeartSceneProps {
  handStateRef: React.RefObject<HandState>;
  bpm: number;
  clinicalMode: HeartClinicalMode;
  xrayMode: boolean;
  heartSoundEnabled: boolean;
  explodeAmount: number;
  onExplodeChange: (val: number) => void;
  showBloodFlow: boolean;
  showEcg: boolean;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  resetSignal: number;
  sliceLevel?: number;
  panMode?: boolean;
  language: AppLanguage;
  theme: ThemeMode;
}

interface MeshRecord {
  id: string;
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  explodeVec: THREE.Vector3;
  baseScale: THREE.Vector3;
}

export const HeartScene: React.FC<HeartSceneProps> = ({
  handStateRef,
  bpm,
  clinicalMode,
  xrayMode,
  heartSoundEnabled,
  explodeAmount,
  onExplodeChange,
  showBloodFlow,
  showEcg,
  voiceEnabled,
  onToggleVoice,
  selectedPartId,
  onSelectPart,
  resetSignal,
  sliceLevel = 1.5,
  panMode = false,
  language,
  theme,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerDotRef = useRef<HTMLDivElement | null>(null);
  const ecgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const calloutRef = useRef<HTMLDivElement | null>(null);

  const [modelLoading, setModelLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [modelError, setModelError] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ id: string; x: number; y: number } | null>(null);

  const handRef = handStateRef;
  const showEcgRef = useRef(showEcg);
  showEcgRef.current = showEcg;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const clinicalRef = useRef(clinicalMode);
  clinicalRef.current = clinicalMode;
  const xrayRef = useRef(xrayMode);
  xrayRef.current = xrayMode;
  const soundRef = useRef(heartSoundEnabled);
  soundRef.current = heartSoundEnabled;
  const explodeRef = useRef(explodeAmount);
  explodeRef.current = explodeAmount;
  const sliceRef = useRef(sliceLevel);
  sliceRef.current = sliceLevel;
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
  const panModeRef = useRef(panMode);
  panModeRef.current = panMode;

  useEffect(() => {
    if (controlsRef.current) {
      setControlsPanMode(controlsRef.current, panMode);
    }
  }, [panMode]);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (heartRootRef.current) {
      heartRootRef.current.position.set(0, 0, 0);
      heartRootRef.current.rotation.set(0.05, -0.25, 0);
    }
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 0.15, 4.5);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 0.15, 4.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    const tickQuality = createAdaptiveQuality(renderer, 1.5);
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);
    const disposeEnv = applyStudioEnvironment(scene, renderer, 0.36);
    const slicePlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    configureSmartboardControls(controls);
    controls.minDistance = 1.8;
    controls.maxDistance = 8.5;
    controlsRef.current = controls;

    // Photorealistic Medical Studio Lighting (360-degree balanced)
    scene.add(new THREE.AmbientLight(0xf1f5f9, 0.72));

    const keyLight = new THREE.DirectionalLight(0xfff5f5, 2.1);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfff1f2, 1.35);
    fillLight.position.set(-5, 1, 3);
    scene.add(fillLight);

    const backFillLight = new THREE.DirectionalLight(0xfff1f2, 1.25);
    backFillLight.position.set(4, 2, -5);
    scene.add(backFillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLight.position.set(-3, 4, -5);
    scene.add(rimLight);

    const underLight = new THREE.PointLight(0xf43f5e, 1.2, 10);
    underLight.position.set(0, -3, 2);
    scene.add(underLight);

    const heartRoot = new THREE.Group();
    heartRoot.rotation.set(0.05, -0.25, 0);
    scene.add(heartRoot);
    heartRootRef.current = heartRoot;

    // Group 1: Photorealistic ZBrush Textured Heart (heart_real.glb)
    const realHeartGroup = new THREE.Group();
    heartRoot.add(realHeartGroup);

    // Group 2: 11-Part Dissection Heart (heart.glb) — invisible collider when intact, visible when exploded
    const dissectHeartGroup = new THREE.Group();
    dissectHeartGroup.visible = true;
    heartRoot.add(dissectHeartGroup);

    const meshRecords: MeshRecord[] = [];
    const clickableMeshes: THREE.Mesh[] = [];
    const realHeartMats: THREE.MeshStandardMaterial[] = [];

    const base = import.meta.env.BASE_URL;
    const loader = new GLTFLoader();

    loader.load(
      `${base}models/heart_real.glb`,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.85 / maxDim;

        const wrapper = new THREE.Group();
        wrapper.scale.setScalar(scale);
        wrapper.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        wrapper.add(model);

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat) {
              mat.roughness = Math.min(mat.roughness ?? 0.5, 0.42);
              mat.metalness = 0.05;
              mat.clippingPlanes = [slicePlane];
              mat.clipShadows = true;
              mat.side = THREE.DoubleSide;
              mat.needsUpdate = true;
              realHeartMats.push(mat);
            }
          }
        });

        realHeartGroup.add(wrapper);
        setModelLoading(false);
      },
      (xhr) => {
        if (xhr.total > 0) {
          setLoadProgress(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      (err) => {
        console.error('Failed to load heart_real.glb:', err);
        setModelError('Realistik 3D yurak modelini yuklab bo‘lmadi');
        setModelLoading(false);
      }
    );

    loader.load(`${base}models/heart.glb`, (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 2.75 / maxDim;

      const wrapper = new THREE.Group();
      wrapper.scale.setScalar(scale);
      wrapper.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      wrapper.add(model);
      dissectHeartGroup.add(wrapper);

      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.userData.partId = mesh.name;
          clickableMeshes.push(mesh);

          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => m.clone());
          } else if (mesh.material) {
            mesh.material = mesh.material.clone();
          }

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
    });

    // Blood Flow Particles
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

    const pGeo = new THREE.SphereGeometry(0.03, 10, 10);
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

    // Raycaster (tap vs drag so smartboard/touch rotation doesn't accidentally select)
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.isPrimary) {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      }
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!e.isPrimary || !pointerDownPos) return;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (moved >= 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as string;
        if (partId) onSelectPartRef.current(partId);
      }
    };
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as string;
        if (partId) {
          setHoverInfo({ id: partId, x: e.clientX - rect.left, y: e.clientY - rect.top });
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      setHoverInfo(null);
      renderer.domElement.style.cursor = 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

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
    let prevTwoDist = 0.35;
    let wasPinching = false;
    let prevGesture = 'NONE';
    let zoomAnchorY = 0.5;
    let zoomUnlocked = false;
    let wasTwoPinching = false;
    let wasExploding = false;
    let lastPointSelectTime = 0;
    let lastExplodeToggleTime = 0;
    const ecgHistory: number[] = new Array(120).fill(0);
    const projVec = new THREE.Vector3();

    const drawEcg = (phase: number) => {
      const ecg = ecgCanvasRef.current;
      if (!ecg) return;
      const ctx = ecg.getContext('2d');
      if (!ctx) return;

      let val = 0;
      if (phase > 0.08 && phase < 0.16) {
        val = Math.sin(((phase - 0.08) / 0.08) * Math.PI) * 0.2;
      } else if (phase >= 0.2 && phase < 0.23) {
        val = -0.18;
      } else if (phase >= 0.23 && phase < 0.27) {
        val = 0.95;
      } else if (phase >= 0.27 && phase < 0.31) {
        val = -0.32;
      } else if (phase > 0.42 && phase < 0.56) {
        val = Math.sin(((phase - 0.42) / 0.14) * Math.PI) * 0.28;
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

    let prevPhase = 0;
    let lastEcgDraw = 0;
    let prevXray = xrayRef.current;
    const _targetPos = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const nowMs = performance.now();

      // Physiological & Arrhythmia beat modulation
      let beatFreq = bpmRef.current / 60;
      if (clinicalRef.current === 'arrhythmia') {
        beatFreq *= 1 + 0.35 * Math.sin(elapsed * 2.3) + 0.2 * Math.cos(elapsed * 5.7);
      }
      const phase = (elapsed * beatFreq) % 1;
      const lub = Math.exp(-Math.pow((phase - 0.24) / 0.055, 2)) * 0.05;
      const dub = Math.exp(-Math.pow((phase - 0.42) / 0.05, 2)) * 0.03;
      const pulse = 1 + lub + dub;

      if (soundRef.current) {
        if (prevPhase < 0.23 && phase >= 0.23) playHeartThump('lub');
        if (prevPhase < 0.41 && phase >= 0.41) playHeartThump('dub');
      }
      prevPhase = phase;

      if (showEcgRef.current && nowMs - lastEcgDraw >= 16) {
        lastEcgDraw = nowMs;
        drawEcg(phase);
      }

      // Hand Gesture Control (Apple Vision Pro Pinch-to-Grab Clutch)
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

          heartRoot.rotation.y += dx * 4.2;
          heartRoot.rotation.x = THREE.MathUtils.clamp(
            heartRoot.rotation.x + dy * 3.2,
            -1.1,
            1.1
          );
          if (dDist !== 0) {
            zoomCameraRadial(camera, controls, -dDist * 8.5, 2.0, 7.5);
          }
          wasPinching = false;
          if (pointerDotRef.current) pointerDotRef.current.style.opacity = '0';
        } else {
          wasTwoPinching = false;
          if (h.gesture === 'PINCH' || h.gesture === 'ZOOM' || h.gesture === 'FIST') {
            if (!wasPinching || prevGesture !== h.gesture) {
              prevHandX = h.x;
              prevHandY = h.y;
              zoomAnchorY = h.y;
              zoomUnlocked = false;
              wasPinching = true;
              prevGesture = h.gesture;
              // Auto-dismiss floating explanation card when user starts rotating with hand
              if (h.gesture === 'PINCH' && selectedPartRef.current) {
                stopSpeech();
                onSelectPartRef.current(null);
              }
            } else if (h.gesture === 'ZOOM') {
              if (!zoomUnlocked && Math.abs(h.y - zoomAnchorY) >= 0.015) {
                zoomUnlocked = true;
                prevHandY = h.y;
              }
              if (zoomUnlocked) {
                const dy = h.y - prevHandY;
                if (dy !== 0) {
                  zoomCameraRadial(camera, controls, dy * 11.5, 1.8, 7.5);
                }
                prevHandY = h.y;
              }
            } else {
              const dx = Math.abs(h.x - prevHandX) > 0.0025 ? h.x - prevHandX : 0;
              const dy = Math.abs(h.y - prevHandY) > 0.0025 ? h.y - prevHandY : 0;
              prevHandX = h.x;
              prevHandY = h.y;

              if (h.gesture === 'FIST' || panModeRef.current) {
                panCamera(camera, controls, dx * 4.2, dy * 4.2);
              } else {
                heartRoot.rotation.y += dx * 5.0;
                heartRoot.rotation.x = THREE.MathUtils.clamp(
                  heartRoot.rotation.x + dy * 3.8,
                  -1.1,
                  1.1
                );
              }
            }
          } else {
            wasPinching = false;
            prevGesture = h.gesture;
          }

          if (h.gesture === 'EXPLODE') {
            if (!wasExploding) {
              wasExploding = true;
              const now = performance.now();
              if (now - lastExplodeToggleTime > 900) {
                lastExplodeToggleTime = now;
                onExplodeChangeRef.current(explodeRef.current > 0.1 ? 0 : 0.85);
              }
            }
          } else {
            wasExploding = false;
          }

          if (h.gesture === 'POINT') {
            if (pointerDotRef.current) {
              pointerDotRef.current.style.opacity = '1';
              pointerDotRef.current.style.left = `${h.pointerX * 100}%`;
              pointerDotRef.current.style.top = `${h.pointerY * 100}%`;
            }
            const now = performance.now();
            if (now - lastPointSelectTime > 280) {
              lastPointSelectTime = now;
              mouseNdc.set(h.pointerX * 2 - 1, -(h.pointerY * 2 - 1));
              raycaster.setFromCamera(mouseNdc, camera);
              const hits = raycaster.intersectObjects(clickableMeshes, false);
              if (hits.length > 0) {
                const partId = hits[0].object.userData.partId as string;
                if (partId) onSelectPartRef.current(partId);
              }
            }
          } else if (pointerDotRef.current) {
            pointerDotRef.current.style.opacity = '0';
          }
        }
      } else {
        wasPinching = false;
        wasTwoPinching = false;
        if (pointerDotRef.current) {
          pointerDotRef.current.style.opacity = '0';
        }
        // Subtle idle rotation when no part is selected
        if (!selectedPartRef.current) {
          heartRoot.rotation.y += 0.0022;
        }
      }

      const exp = explodeRef.current;
      const isDissected = exp > 0.03;
      realHeartGroup.visible = !isDissected;

      const selId = selectedPartRef.current;

      if (!isDissected) {
        slicePlane.constant = sliceRef.current;
        realHeartGroup.scale.setScalar(pulse);
        const isXray = xrayRef.current;
        const xrayChanged = isXray !== prevXray;
        prevXray = isXray;
        for (const mat of realHeartMats) {
          mat.transparent = isXray;
          mat.opacity = isXray ? 0.32 : 1.0;
          mat.depthWrite = !isXray;
          mat.emissive.setHex(isXray ? 0x0891b2 : 0x000000);
          mat.emissiveIntensity = isXray ? 0.45 : 0;
          if (xrayChanged) mat.needsUpdate = true;
        }
      }

      for (const rec of meshRecords) {
        if (isDissected) {
          _targetPos.copy(rec.basePos).add(rec.explodeVec);
          rec.mesh.position.lerpVectors(rec.basePos, _targetPos, exp);
        } else {
          rec.mesh.position.copy(rec.basePos);
        }

        const isChamber =
          rec.id.includes('ventricle') || rec.id.includes('atrium') || rec.id.includes('wall');
        const pFactor = isChamber ? pulse : 1 + (pulse - 1) * 0.35;
        rec.mesh.scale.copy(rec.baseScale).multiplyScalar(pFactor);

        const isSelected = selId === rec.id;
        const mats = Array.isArray(rec.mesh.material) ? rec.mesh.material : [rec.mesh.material];
        for (const m of mats) {
          if (m && 'opacity' in m) {
            const stdMat = m as THREE.MeshStandardMaterial;
            if (!isDissected) {
              // Invisible raycast collider over photorealistic heart (zero dots!)
              stdMat.transparent = true;
              stdMat.opacity = 0;
              stdMat.depthWrite = false;
              stdMat.colorWrite = false;
            } else {
              stdMat.transparent = false;
              stdMat.opacity = 1;
              stdMat.depthWrite = true;
              stdMat.colorWrite = true;
              if (isSelected) {
                stdMat.emissive.setHex(0x06b6d4);
                stdMat.emissiveIntensity = 0.35 + Math.sin(elapsed * 5) * 0.12;
              } else {
                stdMat.emissive.setHex(0x000000);
                stdMat.emissiveIntensity = 0;
              }
            }
          }
        }
      }

      // Blood Flow Particles
      flowGroup.visible = bloodFlowRef.current && !isDissected;
      if (flowGroup.visible) {
        const speed = 0.2 * (bpmRef.current / 72);
        for (const fp of flowParticles) {
          const t = (elapsed * speed + fp.offset) % 1;
          fp.curve.getPointAt(t, fp.mesh.position);
        }
      }

      controls.update();

      // Update floating 3D-projected callout position near selected part (no dots!)
      if (selId && calloutRef.current) {
        const targetObj = meshRecords.find((m) => m.id === selId)?.mesh ?? null;
        if (targetObj) {
          targetObj.getWorldPosition(projVec);
          projVec.project(camera);
          const sx = (projVec.x * 0.5 + 0.5) * container.clientWidth;
          const sy = (-projVec.y * 0.5 + 0.5) * container.clientHeight;

          const cardX = Math.min(Math.max(sx + 36, 16), container.clientWidth - 320);
          const cardY = Math.min(Math.max(sy - 80, 16), container.clientHeight - 230);
          calloutRef.current.style.transform = `translate3d(${cardX}px, ${cardY}px, 0)`;
          calloutRef.current.style.opacity = '1';
        }
      } else if (calloutRef.current) {
        calloutRef.current.style.opacity = '0';
      }

      tickQuality(performance.now());
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      disposeEnv();
      disposeObject3D(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const selectedPart = selectedPartId ? HEART_PARTS[selectedPartId] : null;
  const partName = selectedPart
    ? language === 'en'
      ? selectedPart.nameEn
      : language === 'ru'
        ? selectedPart.nameRu
        : selectedPart.nameUz
    : '';
  const partSummary = selectedPart
    ? language === 'en'
      ? selectedPart.summaryEn
      : language === 'ru'
        ? selectedPart.summaryRu
        : selectedPart.summaryUz
    : '';

  useEffect(() => {
    if (!voiceEnabled || !selectedPart) {
      stopSpeech();
      return;
    }
    speakText(`${partName}. ${partSummary}`, language, selectedPart.id);
  }, [selectedPartId, voiceEnabled, language]);
  const partFunction = selectedPart
    ? language === 'en'
      ? selectedPart.functionEn
      : language === 'ru'
        ? selectedPart.functionRu
        : selectedPart.functionUz
    : '';
  const partFact = selectedPart
    ? language === 'en'
      ? selectedPart.factEn
      : language === 'ru'
        ? selectedPart.factRu
        : selectedPart.factUz
    : '';

  const isDark = theme === 'dark';

  return (
    <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing">
      {/* Live ECG Monitor (only when enabled in Tools) */}
      {showEcg && (
        <div
          className={`pointer-events-none absolute left-4 top-4 z-20 flex flex-col gap-1 rounded-xl border px-3 py-2 backdrop-blur-md ${
            isDark
              ? 'border-emerald-500/30 bg-slate-950/75'
              : 'border-emerald-600/30 bg-white/80'
          }`}
        >
          <div className="flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            <span>EKG Monitor</span>
            <span className="font-mono">{bpm} BPM</span>
          </div>
          <canvas ref={ecgCanvasRef} width={170} height={40} className="rounded bg-slate-950/40" />
        </div>
      )}

      {/* Hover Tooltip */}
      {hoverInfo && HEART_PARTS[hoverInfo.id] && hoverInfo.id !== selectedPartId && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-lg border border-cyan-400/40 bg-slate-950/90 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 shadow-lg backdrop-blur"
          style={{ left: hoverInfo.x, top: hoverInfo.y - 12 }}
        >
          {language === 'en'
            ? HEART_PARTS[hoverInfo.id].nameEn
            : language === 'ru'
              ? HEART_PARTS[hoverInfo.id].nameRu
              : HEART_PARTS[hoverInfo.id].nameUz}
        </div>
      )}

      {/* Contextual Floating Callout Card (appears ONLY when a part is selected!) */}
      {selectedPart && (
        <div
          ref={calloutRef}
          className={`pointer-events-auto absolute left-0 top-0 z-30 w-72 rounded-2xl border p-4 shadow-2xl backdrop-blur-xl transition-opacity duration-300 ${
            isDark
              ? 'border-cyan-400/40 bg-slate-950/85 text-slate-100'
              : 'border-cyan-600/40 bg-white/90 text-slate-900'
          }`}
          style={{ opacity: 0 }}
        >
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
            <button
              onClick={onToggleVoice}
              className={`rounded-lg p-1 transition ${
                voiceEnabled
                  ? 'text-cyan-400 hover:bg-cyan-500/15'
                  : 'text-slate-400 hover:bg-slate-800/50'
              }`}
              title={voiceEnabled ? 'Ovozni o‘chirish' : 'Ovozli tushuntirish'}
            >
              {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={() => {
                stopSpeech();
                onSelectPart(null);
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/50 hover:text-white"
              title="Yopish"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 pr-6">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selectedPart.colorHex }}
            />
            <h3 className="text-sm font-extrabold leading-tight">{partName}</h3>
          </div>
          <p className="mt-0.5 text-[11px] italic text-cyan-400">{selectedPart.nameLatin}</p>

          <p className="mt-2 text-xs leading-relaxed opacity-90">{partSummary}</p>

          <div
            className={`mt-2.5 rounded-xl p-2.5 text-[11px] leading-relaxed ${
              isDark ? 'bg-slate-900/90 text-slate-300' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {partFunction}
          </div>

          <p className="mt-2 text-[11px] text-amber-400">💡 {partFact}</p>
        </div>
      )}

      {modelLoading && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/70 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
          <span className="text-sm font-medium text-cyan-200">
            Fotorealistik 3D Yurak yuklanmoqda...{loadProgress > 0 ? ` ${loadProgress}%` : ''}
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
        className="pointer-events-none fixed z-30 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300 bg-emerald-400/40 opacity-0 shadow-[0_0_20px_#34d399] transition-opacity duration-150"
      />
    </div>
  );
};
