import { Loader2, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getAnatomyPart, getOrganMeta } from '../data/anatomyOrgans';
import type { AnatomyOrganId, AppLanguage, HandState, ThemeMode } from '../types/lab';
import {
  applyStudioEnvironment,
  configureSmartboardControls,
  createAdaptiveQuality,
  disposeObject3D,
  panCamera,
  setControlsPanMode,
  zoomCameraRadial,
} from '../utils/sceneInteraction';

interface AnatomySceneProps {
  organId: Exclude<AnatomyOrganId, 'heart'>;
  handStateRef: React.RefObject<HandState>;
  xrayMode: boolean;
  explodeAmount: number;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  resetSignal: number;
  panMode?: boolean;
  language: AppLanguage;
  theme: ThemeMode;
  examActive?: boolean;
  examTargetId?: string | null;
}

interface PartMeshEntry {
  mesh: THREE.Mesh;
  partId: string;
  basePos: THREE.Vector3;
  explodeDir: THREE.Vector3;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseOpacity: number;
  baseTransparent: boolean;
  mat: THREE.MeshStandardMaterial;
}

function mapMeshToPartId(
  organId: Exclude<AnatomyOrganId, 'heart'>,
  rawName: string,
  localCenter: THREE.Vector3,
  idx: number
): string {
  const n = rawName.toLowerCase();

  if (organId === 'brain') {
    if (n.includes('cerebell')) return 'cerebellum';
    if (n.includes('stem') || n.includes('pons') || n.includes('medulla') || n.includes('midbrain') || n.includes('spinal')) return 'brainstem';
    if (n.includes('occipital')) return 'occipital-lobe';
    if (n.includes('temporal')) return 'temporal-lobe';
    if (n.includes('parietal')) return 'parietal-lobe';
    if (n.includes('frontal')) return 'frontal-lobe';
    // Spatial fallback for unnamed/artery sub-meshes
    if (localCenter.y < -0.35 && localCenter.z < 0) return 'cerebellum';
    if (localCenter.y < -0.4) return 'brainstem';
    if (localCenter.z > 0.2) return 'frontal-lobe';
    if (localCenter.z < -0.25) return 'occipital-lobe';
    if (Math.abs(localCenter.x) > 0.35 && localCenter.y < 0.2) return 'temporal-lobe';
    return 'parietal-lobe';
  }

  if (organId === 'lungs') {
    if (n.includes('trach')) return 'trachea';
    if (n.includes('bronch')) return 'bronchi';
    if (n.includes('diaph')) return 'diaphragm';
    if (n.includes('part01') || n.includes('right')) return 'right-lung';
    if (n.includes('part02') || n.includes('left')) return 'left-lung';
    return idx % 2 === 0 ? 'right-lung' : 'left-lung';
  }

  if (organId === 'eye') {
    if (n.includes('cornea')) return 'cornea';
    if (n.includes('iris') || n.includes('ciliary')) return 'iris';
    if (n.includes('pupil')) return 'pupil';
    if (n.includes('lens')) return 'lens';
    if (n.includes('optic')) return 'optic-nerve';
    if (n.includes('retina') || n.includes('fovea') || n.includes('macula') || n.includes('sclera') || n.includes('choroid')) return 'retina';
    return localCenter.z > 0.2 ? 'cornea' : 'retina';
  }

  // Skeleton
  if (
    n.includes('skull') || n.includes('crani') || n.includes('frontal') || n.includes('parietal') ||
    n.includes('occipital') || n.includes('temporal') || n.includes('mandible') || n.includes('maxilla') ||
    n.includes('nasal') || n.includes('zygomatic') || n.includes('sphenoid') || n.includes('ethmoid') ||
    n.includes('hyoid') || n.includes('lacrimal') || n.includes('palatine') || n.includes('vomer')
  ) {
    return 'skull';
  }
  if (n.includes('rib') || n.includes('sternum') || n.includes('costal') || n.includes('thorax')) {
    return 'ribcage';
  }
  if (n.includes('pelvis') || n.includes('ilium') || n.includes('ischium') || n.includes('pubis') || n.includes('sacrum') || n.includes('coccyx') || n.includes('hip')) {
    return 'pelvis';
  }
  if (n.includes('vertebr') || n.includes('atlas') || n.includes('axis') || n.includes('spine') || n.includes('cervical') || n.includes('lumbar') || n.includes('thoracic')) {
    return 'spine';
  }
  if (
    n.includes('humerus') || n.includes('radius') || n.includes('ulna') || n.includes('clavicle') ||
    n.includes('scapula') || n.includes('carpal') || n.includes('metacarpal') || n.includes('hand')
  ) {
    return 'upper-limbs';
  }
  if (
    n.includes('femur') || n.includes('tibia') || n.includes('fibula') || n.includes('patella') ||
    n.includes('tarsal') || n.includes('metatarsal') || n.includes('calcaneus') || n.includes('talus') || n.includes('foot')
  ) {
    return 'lower-limbs';
  }
  return localCenter.y > 0.7 ? 'skull' : localCenter.y > 0 ? 'upper-limbs' : 'lower-limbs';
}

export const AnatomyScene: React.FC<AnatomySceneProps> = ({
  organId,
  handStateRef,
  xrayMode,
  explodeAmount,
  selectedPartId,
  onSelectPart,
  resetSignal,
  panMode = false,
  language,
  theme,
  examActive = false,
  examTargetId = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rootRef = useRef<THREE.Group | null>(null);
  const calloutRef = useRef<HTMLDivElement | null>(null);
  const laserRef = useRef<HTMLDivElement | null>(null);

  const [modelLoading, setModelLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [modelError, setModelError] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ id: string; x: number; y: number } | null>(null);

  const handRef = handStateRef;
  const panModeRef = useRef(panMode);
  panModeRef.current = panMode;
  const xrayRef = useRef(xrayMode);
  xrayRef.current = xrayMode;
  const explodeRef = useRef(explodeAmount);
  explodeRef.current = explodeAmount;
  const selectedRef = useRef(selectedPartId);
  selectedRef.current = selectedPartId;
  const onSelectPartRef = useRef(onSelectPart);
  onSelectPartRef.current = onSelectPart;
  const examActiveRef = useRef(examActive);
  examActiveRef.current = examActive;
  const examTargetRef = useRef(examTargetId);
  examTargetRef.current = examTargetId;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setModelLoading(true);
    setLoadProgress(0);
    setModelError(null);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 0.2, 4.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    const tickQuality = createAdaptiveQuality(renderer, 1.5);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);
    const disposeEnv = applyStudioEnvironment(scene, renderer, 0.38);

    const controls = new OrbitControls(camera, renderer.domElement);
    configureSmartboardControls(controls);
    controls.minDistance = 1.8;
    controls.maxDistance = 9.0;
    controlsRef.current = controls;

    // 360-degree balanced medical studio lighting
    scene.add(new THREE.AmbientLight(0xf1f5f9, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfff5f5, 2.0);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xfff1f2, 1.35);
    fillLight.position.set(-5, 1, 3);
    scene.add(fillLight);
    const backFillLight = new THREE.DirectionalLight(0xfff1f2, 1.25);
    backFillLight.position.set(4, 2, -5);
    scene.add(backFillLight);

    const root = new THREE.Group();
    root.rotation.set(0.08, -0.22, 0);
    scene.add(root);
    rootRef.current = root;

    const entries: PartMeshEntry[] = [];
    const clickable: THREE.Mesh[] = [];
    const partAnchors = new Map<string, THREE.Object3D>();
    const _targetPos = new THREE.Vector3();

    const base = import.meta.env.BASE_URL || '/';
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${base}draco/`);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    let disposed = false;

    loader.load(
      `${base}models/${organId}.glb`,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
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
        root.add(wrapper);

        const meshBox = new THREE.Box3();
        const meshCenter = new THREE.Vector3();
        let meshIdx = 0;

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            meshBox.setFromObject(mesh);
            meshBox.getCenter(meshCenter);
            const relCenter = meshCenter.clone().sub(center).multiplyScalar(scale);

            const partId = mapMeshToPartId(organId, mesh.name || mesh.parent?.name || '', relCenter, meshIdx++);
            mesh.userData.partId = partId;
            clickable.push(mesh);
            if (!partAnchors.has(partId)) partAnchors.set(partId, mesh);

            // Clone material per mesh so individual highlight/X-Ray works cleanly
            const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
            let stdMat: THREE.MeshStandardMaterial;
            if (origMat && 'isMeshStandardMaterial' in origMat) {
              stdMat = (origMat as THREE.MeshStandardMaterial).clone();
            } else {
              stdMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
            }
            stdMat.roughness = Math.min(stdMat.roughness ?? 0.5, 0.48);
            mesh.material = stdMat;

            const dir = relCenter.length() > 0.05
              ? relCenter.clone().normalize()
              : new THREE.Vector3((meshIdx % 3) - 1, 0.3, 0.5).normalize();

            entries.push({
              mesh,
              partId,
              basePos: mesh.position.clone(),
              explodeDir: dir.multiplyScalar(0.35 / scale),
              baseColor: stdMat.color.clone(),
              baseEmissive: stdMat.emissive ? stdMat.emissive.clone() : new THREE.Color(0x000000),
              baseOpacity: stdMat.opacity ?? 1,
              baseTransparent: stdMat.transparent ?? false,
              mat: stdMat,
            });
          }
        });

        setModelLoading(false);
      },
      (xhr) => {
        if (xhr.total > 0) {
          setLoadProgress(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      (err) => {
        console.error(`Failed to load ${organId}.glb:`, err);
        if (!disposed) {
          setModelError(`${getOrganMeta(organId).labelUz} 3D modelini yuklab bo‘lmadi`);
          setModelLoading(false);
        }
      }
    );

    // Tap vs Drag raycasting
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
      if (moved >= 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const hits = raycaster.intersectObjects(clickable, false);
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
      const hits = raycaster.intersectObjects(clickable, false);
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

    let animId = 0;
    const clock = new THREE.Clock();
    let prevHandX = 0.5;
    let prevHandY = 0.5;
    let prevTwoDist = 0.35;
    let wasPinching = false;
    let wasTwoPinching = false;
    let handExplodeOffset = 0;
    let prevZoomY = 0.5;
    let zoomAnchorY = 0.5;
    let zoomUnlocked = false;
    let wasZooming = false;
    let prevGesture = 'NONE';
    let lastPointPart: string | null = null;
    let pointDwell = 0;
    let wasPointing = false;
    let currentExplode = 0;
    let prevXray = xrayRef.current;
    const projVec = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Explode interpolation
      const targetExplode = Math.min(1, explodeRef.current + handExplodeOffset);
      currentExplode += (targetExplode - currentExplode) * 0.1;
      if (entries.length > 0) {
        for (const item of entries) {
          _targetPos.copy(item.basePos).addScaledVector(item.explodeDir, currentExplode);
          item.mesh.position.copy(_targetPos);
        }
      }

      // X-Ray & Highlight materials
      const isXray = xrayRef.current;
      const xrayChanged = isXray !== prevXray;
      prevXray = isXray;
      const selId = selectedRef.current;
      for (const item of entries) {
        const isSel = item.partId === selId;
        const isExamHint = examActiveRef.current && item.partId === examTargetRef.current;
        if (isXray) {
          item.mat.color.setHex(isSel ? 0x38bdf8 : 0x0ea5e9);
          item.mat.emissive.setHex(isSel ? 0x22d3ee : 0x0284c7);
          item.mat.emissiveIntensity = isSel ? 0.9 : 0.35;
          item.mat.transparent = true;
          item.mat.opacity = isSel ? 0.85 : 0.32;
          item.mat.depthWrite = false;
        } else {
          item.mat.color.copy(item.baseColor);
          item.mat.transparent = item.baseTransparent;
          item.mat.opacity = item.baseOpacity;
          item.mat.depthWrite = item.baseOpacity >= 0.99;
          if (isSel) {
            item.mat.emissive.setHex(0x38bdf8);
            item.mat.emissiveIntensity = 0.55 + Math.sin(elapsed * 4) * 0.15;
          } else if (isExamHint) {
            item.mat.emissive.setHex(0xf59e0b);
            item.mat.emissiveIntensity = 0.25 + Math.sin(elapsed * 5) * 0.15;
          } else {
            item.mat.emissive.copy(item.baseEmissive);
            item.mat.emissiveIntensity = 0;
          }
        }
        if (xrayChanged) item.mat.needsUpdate = true;
      }

      // Hand gesture control
      const hand = handRef.current;
      if (laserRef.current) {
        if (hand.detected && hand.gesture === 'POINT') {
          laserRef.current.style.opacity = '1';
          laserRef.current.style.transform = `translate3d(${hand.pointerX * window.innerWidth}px, ${hand.pointerY * window.innerHeight}px, 0) translate(-50%, -50%)`;
        } else {
          laserRef.current.style.opacity = '0';
        }
      }
      if (hand.detected) {
        if (hand.twoHandBothPinched) {
          if (wasTwoPinching) {
            const dDist = hand.twoHandDistance - prevTwoDist;
            zoomCameraRadial(camera, controls, -dDist * 8.5, 1.8, 9.0);
          }
          prevTwoDist = hand.twoHandDistance;
          wasTwoPinching = true;
          wasPinching = false;
        } else {
          wasTwoPinching = false;
          if (hand.gesture === 'PINCH' || hand.gesture === 'FIST') {
            if (wasPinching && prevGesture === hand.gesture) {
              const dx = hand.x - prevHandX;
              const dy = hand.y - prevHandY;
              if (hand.gesture === 'FIST' || panModeRef.current) {
                panCamera(camera, controls, dx * 4.2, dy * 4.2);
              } else {
                root.rotation.y += dx * 4.4;
                root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 3.4, -1.35, 1.35);
              }
            }
            prevHandX = hand.x;
            prevHandY = hand.y;
            prevGesture = hand.gesture;
            wasPinching = true;
            wasZooming = false;
          } else if (hand.gesture === 'ZOOM') {
            if (!wasZooming || prevGesture !== 'ZOOM') {
              zoomAnchorY = hand.y;
              zoomUnlocked = false;
              prevZoomY = hand.y;
            } else {
              if (!zoomUnlocked && Math.abs(hand.y - zoomAnchorY) >= 0.015) {
                zoomUnlocked = true;
                prevZoomY = hand.y;
              }
              if (zoomUnlocked) {
                const dy = hand.y - prevZoomY;
                if (dy !== 0) {
                  zoomCameraRadial(camera, controls, dy * 11.5, 1.8, 9.0);
                }
                prevZoomY = hand.y;
              }
            }
            prevGesture = 'ZOOM';
            wasZooming = true;
            wasPinching = false;
          } else if (hand.gesture === 'EXPLODE') {
            handExplodeOffset = Math.min(1, handExplodeOffset + 0.035);
            wasPinching = false;
            wasZooming = false;
          } else if (hand.gesture === 'POINT') {
            wasPointing = true;
            wasPinching = false;
            wasZooming = false;
            const ndcX = hand.pointerX * 2 - 1;
            const ndcY = -(hand.pointerY * 2 - 1);
            raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
            const hits = raycaster.intersectObjects(clickable, false);
            if (hits.length > 0) {
              const pid = hits[0].object.userData.partId as string;
              if (pid === lastPointPart) {
                pointDwell += 1;
                if (pointDwell === 8 && selectedRef.current !== pid) {
                  onSelectPartRef.current(pid);
                }
              } else {
                lastPointPart = pid;
                pointDwell = 1;
              }
            } else {
              lastPointPart = null;
              pointDwell = 0;
            }
          } else {
            wasPinching = false;
            wasZooming = false;
            if (handExplodeOffset > 0) handExplodeOffset = Math.max(0, handExplodeOffset - 0.03);
            if (wasPointing) {
              wasPointing = false;
              lastPointPart = null;
              pointDwell = 0;
              if (selectedRef.current) onSelectPartRef.current(null);
            }
          }
        }
      } else {
        wasPinching = false;
        wasTwoPinching = false;
        wasZooming = false;
        if (wasPointing) {
          wasPointing = false;
          lastPointPart = null;
          pointDwell = 0;
          if (selectedRef.current) onSelectPartRef.current(null);
        }
        root.rotation.y += 0.0022;
      }

      controls.update();

      // Project floating callout
      if (selectedRef.current && calloutRef.current && !examActiveRef.current) {
        const anchor = partAnchors.get(selectedRef.current);
        if (anchor) {
          anchor.getWorldPosition(projVec);
          projVec.project(camera);
          const sx = (projVec.x * 0.5 + 0.5) * container.clientWidth;
          const sy = (-projVec.y * 0.5 + 0.5) * container.clientHeight;
          const cardX = Math.min(Math.max(sx + 30, 16), container.clientWidth - 320);
          const cardY = Math.min(Math.max(sy - 70, 16), container.clientHeight - 230);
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
      disposed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      dracoLoader.dispose();
      disposeEnv();
      disposeObject3D(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [organId]);

  useEffect(() => {
    if (controlsRef.current) {
      setControlsPanMode(controlsRef.current, panMode);
    }
  }, [panMode]);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (rootRef.current) {
      rootRef.current.position.set(0, 0, 0);
      rootRef.current.rotation.set(0.08, -0.22, 0);
    }
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.reset();
    }
  }, [resetSignal]);

  const selectedPart = getAnatomyPart(selectedPartId);
  const hoverPart = hoverInfo ? getAnatomyPart(hoverInfo.id) : null;
  const partName =
    selectedPart &&
    (language === 'en'
      ? selectedPart.nameEn
      : language === 'ru'
        ? selectedPart.nameRu
        : selectedPart.nameUz);
  const partSummary =
    selectedPart &&
    (language === 'en'
      ? selectedPart.summaryEn
      : language === 'ru'
        ? selectedPart.summaryRu
        : selectedPart.summaryUz);
  const partFact =
    selectedPart &&
    (language === 'en'
      ? selectedPart.factEn
      : language === 'ru'
        ? selectedPart.factRu
        : selectedPart.factUz);

  const isDark = theme === 'dark';

  return (
    <div className="relative h-full w-full select-none">
      <div ref={containerRef} className="h-full w-full" />

      {hoverPart && hoverInfo && hoverInfo.id !== selectedPartId && (
        <div
          className="pointer-events-none absolute z-20 rounded-xl border border-cyan-400/50 bg-slate-950/85 px-3 py-1.5 text-xs font-semibold text-cyan-200 shadow-lg backdrop-blur-md"
          style={{ left: hoverInfo.x + 14, top: hoverInfo.y - 12 }}
        >
          {language === 'en' ? hoverPart.nameEn : language === 'ru' ? hoverPart.nameRu : hoverPart.nameUz}
        </div>
      )}

      {selectedPart && !examActive && (
        <div
          ref={calloutRef}
          className={`absolute left-0 top-0 z-20 w-[300px] rounded-2xl border p-4 shadow-2xl backdrop-blur-xl transition-opacity duration-200 ${
            isDark
              ? 'border-cyan-500/40 bg-slate-950/85 text-slate-100'
              : 'border-cyan-600/40 bg-white/90 text-slate-900'
          }`}
          style={{ opacity: 0 }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                {selectedPart.nameLatin}
              </span>
              <h3 className="mt-1 text-base font-bold leading-tight">{partName}</h3>
            </div>
            <button
              onClick={() => onSelectPart(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed opacity-85">{partSummary}</p>
          <p className="mt-2 text-[11px] text-amber-400">💡 {partFact}</p>
        </div>
      )}

      {modelLoading && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/70 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
          <span className="text-sm font-medium text-cyan-200">
            Fotorealistik 3D {getOrganMeta(organId).labelUz} yuklanmoqda...{loadProgress > 0 ? ` ${loadProgress}%` : ''}
          </span>
        </div>
      )}

      {modelError && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 text-sm text-rose-400">
          {modelError}
        </div>
      )}

      <div
        ref={laserRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed left-0 top-0 z-30 h-5 w-5 rounded-full border-2 border-cyan-300 bg-cyan-400/30 shadow-[0_0_16px_rgba(34,211,238,0.9)] transition-opacity duration-150"
      />
    </div>
  );
};
