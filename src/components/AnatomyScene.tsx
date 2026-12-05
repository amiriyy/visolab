import { X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getAnatomyPart } from '../data/anatomyOrgans';
import type { AnatomyOrganId, AppLanguage, HandState, ThemeMode } from '../types/lab';
import { applyStudioEnvironment, configureSmartboardControls, createAdaptiveQuality, disposeObject3D, zoomCameraRadial } from '../utils/sceneInteraction';

interface AnatomySceneProps {
  organId: Exclude<AnatomyOrganId, 'heart'>;
  handStateRef: React.RefObject<HandState>;
  xrayMode: boolean;
  explodeAmount: number;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  resetSignal: number;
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

function addOrganicNoise(geo: THREE.BufferGeometry, amp = 0.06, freq = 6.5) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq) * Math.cos(y * freq) * Math.sin(z * freq) +
      0.5 * Math.sin(x * freq * 2.1 + y * 3.1);
    const scale = 1 + n * amp;
    pos.setXYZ(i, x * scale, y * scale, z * scale);
  }
  geo.computeVertexNormals();
}

export const AnatomyScene: React.FC<AnatomySceneProps> = ({
  organId,
  handStateRef,
  xrayMode,
  explodeAmount,
  selectedPartId,
  onSelectPart,
  resetSignal,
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
  const [hoverInfo, setHoverInfo] = useState<{ id: string; x: number; y: number } | null>(null);

  const handRef = handStateRef;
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
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);
    const disposeEnv = applyStudioEnvironment(scene, renderer);

    const controls = new OrbitControls(camera, renderer.domElement);
    configureSmartboardControls(controls);
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfff1f2, 2.2);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
    rimLight.position.set(-4, -2, -4);
    scene.add(rimLight);
    const fillLight = new THREE.PointLight(0xfef3c7, 1.0, 14);
    fillLight.position.set(0, -3, 3);
    scene.add(fillLight);

    const root = new THREE.Group();
    root.rotation.set(0.08, -0.22, 0);
    scene.add(root);
    rootRef.current = root;

    const entries: PartMeshEntry[] = [];
    const clickable: THREE.Mesh[] = [];
    const partAnchors = new Map<string, THREE.Object3D>();

    // Helper to register a part mesh
    const registerPart = (
      mesh: THREE.Mesh,
      partId: string,
      explodeDir: THREE.Vector3,
      mat: THREE.MeshStandardMaterial
    ) => {
      mesh.userData.partId = partId;
      root.add(mesh);
      clickable.push(mesh);
      if (!partAnchors.has(partId)) partAnchors.set(partId, mesh);
      entries.push({
        mesh,
        partId,
        basePos: mesh.position.clone(),
        explodeDir,
        baseColor: mat.color.clone(),
        baseEmissive: mat.emissive.clone(),
        baseOpacity: mat.opacity,
        baseTransparent: mat.transparent,
        mat,
      });
    };

    const makeMat = (
      hex: number,
      roughness = 0.42,
      metalness = 0.08,
      opacity = 1
    ) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness,
        opacity,
        transparent: opacity < 1,
      });

    // Build selected organ
    let animLungLeft: THREE.Mesh | null = null;
    let animLungRight: THREE.Mesh | null = null;
    let animDiaphragm: THREE.Mesh | null = null;
    let animPupil: THREE.Mesh | null = null;

    if (organId === 'brain') {
      // Frontal lobe (front pink)
      const frontalGeo = new THREE.SphereGeometry(0.76, 36, 28);
      frontalGeo.scale(1.05, 0.92, 0.95);
      addOrganicNoise(frontalGeo, 0.055, 7.5);
      const frontal = new THREE.Mesh(frontalGeo, makeMat(0xf472b6, 0.48));
      frontal.position.set(0, 0.25, 0.48);
      registerPart(frontal, 'frontal-lobe', new THREE.Vector3(0, 0.35, 0.85), frontal.material as THREE.MeshStandardMaterial);

      // Parietal lobe (top sky)
      const parietalGeo = new THREE.SphereGeometry(0.74, 36, 28);
      parietalGeo.scale(1.12, 0.78, 0.92);
      addOrganicNoise(parietalGeo, 0.055, 7.5);
      const parietal = new THREE.Mesh(parietalGeo, makeMat(0x38bdf8, 0.48));
      parietal.position.set(0, 0.56, -0.15);
      registerPart(parietal, 'parietal-lobe', new THREE.Vector3(0, 0.9, -0.2), parietal.material as THREE.MeshStandardMaterial);

      // Temporal lobes (left & right violet)
      [-1, 1].forEach((side) => {
        const tempGeo = new THREE.SphereGeometry(0.48, 28, 22);
        tempGeo.scale(0.62, 0.72, 1.25);
        addOrganicNoise(tempGeo, 0.05, 8.0);
        const temp = new THREE.Mesh(tempGeo, makeMat(0xa78bfa, 0.48));
        temp.position.set(side * 0.72, -0.05, 0.08);
        registerPart(temp, 'temporal-lobe', new THREE.Vector3(side * 0.95, -0.1, 0.1), temp.material as THREE.MeshStandardMaterial);
      });

      // Occipital lobe (back emerald)
      const occGeo = new THREE.SphereGeometry(0.62, 30, 24);
      occGeo.scale(1.0, 0.85, 0.78);
      addOrganicNoise(occGeo, 0.055, 7.5);
      const occ = new THREE.Mesh(occGeo, makeMat(0x34d399, 0.48));
      occ.position.set(0, 0.12, -0.78);
      registerPart(occ, 'occipital-lobe', new THREE.Vector3(0, 0.15, -0.95), occ.material as THREE.MeshStandardMaterial);

      // Cerebellum (lower back amber)
      const cereGeo = new THREE.SphereGeometry(0.46, 28, 22);
      cereGeo.scale(1.25, 0.72, 0.82);
      addOrganicNoise(cereGeo, 0.035, 13.0);
      const cere = new THREE.Mesh(cereGeo, makeMat(0xfbbf24, 0.45));
      cere.position.set(0, -0.52, -0.45);
      registerPart(cere, 'cerebellum', new THREE.Vector3(0, -0.6, -0.75), cere.material as THREE.MeshStandardMaterial);

      // Brainstem (rose)
      const stemGeo = new THREE.CylinderGeometry(0.18, 0.13, 0.88, 24);
      const stem = new THREE.Mesh(stemGeo, makeMat(0xfb7185, 0.4));
      stem.position.set(0, -0.78, -0.05);
      stem.rotation.x = 0.22;
      registerPart(stem, 'brainstem', new THREE.Vector3(0, -0.95, 0.1), stem.material as THREE.MeshStandardMaterial);
    } else if (organId === 'lungs') {
      // Trachea with rings
      const trachGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.15, 24);
      const trachea = new THREE.Mesh(trachGeo, makeMat(0x60a5fa, 0.38));
      trachea.position.set(0, 0.92, 0);
      for (let r = -4; r <= 4; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.145, 0.018, 8, 24),
          makeMat(0x93c5fd, 0.35)
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = r * 0.11;
        trachea.add(ring);
      }
      registerPart(trachea, 'trachea', new THREE.Vector3(0, 0.85, 0), trachea.material as THREE.MeshStandardMaterial);

      // Bronchi (Y-junction)
      const bronchusGeo = new THREE.CylinderGeometry(0.09, 0.08, 0.75, 18);
      [-1, 1].forEach((side) => {
        const br = new THREE.Mesh(bronchusGeo, makeMat(0x38bdf8, 0.4));
        br.position.set(side * 0.26, 0.28, 0);
        br.rotation.z = side * 0.82;
        registerPart(br, 'bronchi', new THREE.Vector3(side * 0.35, 0.35, 0.3), br.material as THREE.MeshStandardMaterial);
      });

      // Right lung (larger, viewer's left)
      const rLungGeo = new THREE.SphereGeometry(0.75, 32, 24);
      rLungGeo.scale(0.76, 1.38, 0.72);
      const rLung = new THREE.Mesh(rLungGeo, makeMat(0xfb7185, 0.55));
      rLung.position.set(-0.68, -0.08, 0);
      rLung.rotation.z = -0.1;
      animLungRight = rLung;
      registerPart(rLung, 'right-lung', new THREE.Vector3(-0.95, 0, 0), rLung.material as THREE.MeshStandardMaterial);

      // Left lung (slightly narrower)
      const lLungGeo = new THREE.SphereGeometry(0.7, 32, 24);
      lLungGeo.scale(0.72, 1.32, 0.7);
      const lLung = new THREE.Mesh(lLungGeo, makeMat(0xf43f5e, 0.55));
      lLung.position.set(0.68, -0.06, 0);
      lLung.rotation.z = 0.1;
      animLungLeft = lLung;
      registerPart(lLung, 'left-lung', new THREE.Vector3(0.95, 0, 0), lLung.material as THREE.MeshStandardMaterial);

      // Diaphragm dome
      const diaGeo = new THREE.SphereGeometry(1.18, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.42);
      diaGeo.scale(1.08, 0.42, 0.68);
      const diaphragm = new THREE.Mesh(diaGeo, makeMat(0xf59e0b, 0.5));
      diaphragm.position.set(0, -1.08, 0);
      animDiaphragm = diaphragm;
      registerPart(diaphragm, 'diaphragm', new THREE.Vector3(0, -0.9, 0), diaphragm.material as THREE.MeshStandardMaterial);
    } else if (organId === 'eye') {
      // Retina / Sclera outer globe (open front)
      const retinaGeo = new THREE.SphereGeometry(1.05, 36, 28, 0, Math.PI * 2, 0.55, Math.PI - 0.55);
      const retinaMat = makeMat(0xfb923c, 0.45);
      retinaMat.side = THREE.DoubleSide;
      const retina = new THREE.Mesh(retinaGeo, retinaMat);
      retina.rotation.x = Math.PI / 2;
      registerPart(retina, 'retina', new THREE.Vector3(0, 0, -0.6), retinaMat);

      // Cornea (clear front dome)
      const corneaGeo = new THREE.SphereGeometry(0.62, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.46);
      const corneaMat = makeMat(0x38bdf8, 0.12, 0.1, 0.42);
      const cornea = new THREE.Mesh(corneaGeo, corneaMat);
      cornea.rotation.x = Math.PI / 2;
      cornea.position.set(0, 0, 0.82);
      registerPart(cornea, 'cornea', new THREE.Vector3(0, 0, 1.15), corneaMat);

      // Iris (colored ring)
      const irisGeo = new THREE.RingGeometry(0.22, 0.48, 36);
      const irisMat = makeMat(0x0ea5e9, 0.35);
      irisMat.side = THREE.DoubleSide;
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(0, 0, 0.88);
      registerPart(iris, 'iris', new THREE.Vector3(0, 0.2, 0.85), irisMat);

      // Pupil (center dark disc)
      const pupilGeo = new THREE.CircleGeometry(0.22, 32);
      const pupilMat = makeMat(0x0f172a, 0.2);
      pupilMat.side = THREE.DoubleSide;
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0, 0, 0.89);
      animPupil = pupil;
      registerPart(pupil, 'pupil', new THREE.Vector3(0, -0.2, 0.85), pupilMat);

      // Crystalline Lens
      const lensGeo = new THREE.SphereGeometry(0.38, 28, 22);
      lensGeo.scale(1, 1, 0.48);
      const lensMat = makeMat(0xa5f3fc, 0.15, 0.05, 0.72);
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(0, 0, 0.54);
      registerPart(lens, 'lens', new THREE.Vector3(0, 0, 0.55), lensMat);

      // Optic Nerve (back cable)
      const nerveGeo = new THREE.CylinderGeometry(0.17, 0.2, 1.05, 22);
      const nerve = new THREE.Mesh(nerveGeo, makeMat(0xfacc15, 0.45));
      nerve.rotation.x = Math.PI / 2;
      nerve.position.set(0.12, -0.08, -1.35);
      registerPart(nerve, 'optic-nerve', new THREE.Vector3(0, 0, -1.05), nerve.material as THREE.MeshStandardMaterial);
    } else if (organId === 'skeleton') {
      // Skull
      const skullGeo = new THREE.SphereGeometry(0.32, 24, 20);
      skullGeo.scale(0.88, 1.08, 0.96);
      const skull = new THREE.Mesh(skullGeo, makeMat(0xe2e8f0, 0.45));
      skull.position.set(0, 1.25, 0);
      registerPart(skull, 'skull', new THREE.Vector3(0, 0.85, 0), skull.material as THREE.MeshStandardMaterial);

      // Spine
      const spineGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.35, 18);
      const spine = new THREE.Mesh(spineGeo, makeMat(0xcbd5e1, 0.5));
      spine.position.set(0, 0.35, -0.06);
      registerPart(spine, 'spine', new THREE.Vector3(0, 0, -0.75), spine.material as THREE.MeshStandardMaterial);

      // Ribcage (stacked rings)
      const ribGroup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.28, 0.68, 18, 1, true),
        makeMat(0x94a3b8, 0.45, 0.1, 0.35)
      );
      ribGroup.scale.set(1.15, 1, 0.72);
      ribGroup.position.set(0, 0.62, 0.02);
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(0.32 - Math.abs(i) * 0.02, 0.022, 8, 24),
          makeMat(0xe2e8f0, 0.4)
        );
        rib.rotation.x = Math.PI / 2;
        rib.position.y = i * 0.12;
        ribGroup.add(rib);
      }
      registerPart(ribGroup, 'ribcage', new THREE.Vector3(0, 0.2, 0.8), ribGroup.material as THREE.MeshStandardMaterial);

      // Pelvis
      const pelvisGeo = new THREE.TorusGeometry(0.28, 0.09, 14, 24);
      pelvisGeo.scale(1.2, 0.65, 0.75);
      const pelvis = new THREE.Mesh(pelvisGeo, makeMat(0xcbd5e1, 0.45));
      pelvis.position.set(0, -0.22, 0);
      registerPart(pelvis, 'pelvis', new THREE.Vector3(0, -0.25, 0.6), pelvis.material as THREE.MeshStandardMaterial);

      // Upper limbs (left & right)
      [-1, 1].forEach((side) => {
        const armGeo = new THREE.CylinderGeometry(0.055, 0.045, 1.05, 14);
        const arm = new THREE.Mesh(armGeo, makeMat(0xf1f5f9, 0.45));
        arm.position.set(side * 0.56, 0.38, 0);
        arm.rotation.z = side * 0.18;
        registerPart(arm, 'upper-limbs', new THREE.Vector3(side * 0.9, 0.1, 0), arm.material as THREE.MeshStandardMaterial);
      });

      // Lower limbs (left & right)
      [-1, 1].forEach((side) => {
        const legGeo = new THREE.CylinderGeometry(0.075, 0.055, 1.25, 16);
        const leg = new THREE.Mesh(legGeo, makeMat(0xe2e8f0, 0.45));
        leg.position.set(side * 0.22, -0.96, 0);
        leg.rotation.z = side * -0.04;
        registerPart(leg, 'lower-limbs', new THREE.Vector3(side * 0.45, -0.75, 0), leg.material as THREE.MeshStandardMaterial);
      });
    }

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
    let wasZooming = false;
    let lastPointPart: string | null = null;
    let pointDwell = 0;
    let wasPointing = false;
    let currentExplode = 0;
    let prevXray = xrayRef.current;
    const projVec = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Living organic animations
      if (organId === 'lungs' && animLungLeft && animLungRight && animDiaphragm) {
        const breath = Math.sin(elapsed * 1.45) * 0.055;
        animLungLeft.scale.set(1 + breath, 1 + breath * 0.7, 1 + breath);
        animLungRight.scale.set(1 + breath, 1 + breath * 0.7, 1 + breath);
        animDiaphragm.position.y = -1.08 - breath * 1.3;
      } else if (organId === 'eye' && animPupil) {
        const dilate = 1 + Math.sin(elapsed * 1.1) * 0.14;
        animPupil.scale.set(dilate, dilate, 1);
      }

      // Explode interpolation
      const targetExplode = Math.min(1, explodeRef.current + handExplodeOffset);
      currentExplode += (targetExplode - currentExplode) * 0.1;
      for (const item of entries) {
        if (organId === 'lungs' && item.mesh === animDiaphragm) continue;
        item.mesh.position.copy(item.basePos).addScaledVector(item.explodeDir, currentExplode * 0.85);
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
          item.mat.opacity = isSel ? 0.85 : 0.34;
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
            zoomCameraRadial(camera, controls, -dDist * 8.5, 2.0, 8.5);
          }
          prevTwoDist = hand.twoHandDistance;
          wasTwoPinching = true;
          wasPinching = false;
        } else {
          wasTwoPinching = false;
          if (hand.gesture === 'PINCH') {
            if (wasPinching) {
              const dx = hand.x - prevHandX;
              const dy = hand.y - prevHandY;
              root.rotation.y += dx * 4.4;
              root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 3.4, -1.35, 1.35);
            }
            prevHandX = hand.x;
            prevHandY = hand.y;
            wasPinching = true;
            wasZooming = false;
          } else if (hand.gesture === 'ZOOM') {
            if (wasZooming) {
              const dy = hand.y - prevZoomY;
              zoomCameraRadial(camera, controls, dy * 8.0, 2.0, 8.5);
            }
            prevZoomY = hand.y;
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
  }, [organId]);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (rootRef.current) {
      rootRef.current.rotation.set(0.08, -0.22, 0);
    }
    if (controlsRef.current) {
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

      <div
        ref={laserRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed left-0 top-0 z-30 h-5 w-5 rounded-full border-2 border-cyan-300 bg-cyan-400/30 shadow-[0_0_16px_rgba(34,211,238,0.9)] transition-opacity duration-150"
      />
    </div>
  );
};
