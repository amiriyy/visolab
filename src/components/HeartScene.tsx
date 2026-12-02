import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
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

interface PartGroupRecord {
  id: string;
  group: THREE.Group;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  meshes: THREE.Mesh[];
}

function createMuscleTexture(baseColor: string, veinColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle muscle fiber striations
  for (let i = 0; i < 400; i++) {
    const y = Math.random() * 512;
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(255, 190, 190, 0.06)' : 'rgba(40, 0, 10, 0.12)';
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + (Math.random() - 0.5) * 18, 340, y + (Math.random() - 0.5) * 18, 512, y);
    ctx.stroke();
  }

  // Fine capillary web
  ctx.strokeStyle = veinColor;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 28; i++) {
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 70;
      y += (Math.random() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function sculptVentricleGeometry(
  radius: number,
  widthSegments: number,
  heightSegments: number,
  side: 'left' | 'right'
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Elongate vertically & taper toward apex (bottom)
    v.y *= 1.38;
    const t = (v.y + radius * 1.38) / (2 * radius * 1.38); // 0 bottom, 1 top
    const taper = 0.42 + 0.65 * Math.pow(t, 0.65);
    v.x *= taper;
    v.z *= taper * 0.88;

    // Slight apex tilt toward viewer's right (anatomical left)
    if (v.y < 0) {
      v.x += (-v.y / (radius * 1.38)) * (side === 'left' ? 0.25 : 0.12);
    }

    // Subtle organic surface undulation
    const noise =
      Math.sin(v.x * 4.5 + v.y * 3.2) * 0.025 +
      Math.cos(v.z * 5.1 - v.y * 2.7) * 0.02;
    v.addScaledVector(v.clone().normalize(), noise);

    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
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

  // Refs to keep animation loop synchronized with latest props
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

  // Reset camera & rotation on resetSignal
  useEffect(() => {
    if (resetSignal === 0) return;
    if (heartRootRef.current) {
      heartRootRef.current.rotation.set(0.08, -0.2, 0);
    }
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 0.3, 5.6);
      controlsRef.current.target.set(0, 0.1, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020617, 0.045);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 0.3, 5.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 10;
    controlsRef.current = controls;

    // Studio Medical Lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff1f2, 2.2);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    const warmUnder = new THREE.PointLight(0xf43f5e, 1.2, 12);
    warmUnder.position.set(0, -3.2, 2.2);
    scene.add(warmUnder);

    // Subtle floating lab grid ring beneath heart
    const ringGeo = new THREE.RingGeometry(1.9, 1.94, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const baseRing = new THREE.Mesh(ringGeo, ringMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = -2.05;
    scene.add(baseRing);

    const heartRoot = new THREE.Group();
    heartRoot.rotation.set(0.08, -0.2, 0);
    scene.add(heartRoot);
    heartRootRef.current = heartRoot;

    // Materials
    const muscleTex = createMuscleTexture('#b91c1c', 'rgba(127, 29, 29, 0.35)');
    const atriumTex = createMuscleTexture('#dc2626', 'rgba(153, 27, 27, 0.3)');

    const makeHeartMat = (color: number, tex?: THREE.Texture, roughness = 0.36) =>
      new THREE.MeshPhysicalMaterial({
        color,
        map: tex ?? null,
        roughness,
        metalness: 0.04,
        clearcoat: 0.55,
        clearcoatRoughness: 0.25,
      });

    const parts: PartGroupRecord[] = [];
    const clickableMeshes: THREE.Mesh[] = [];

    const registerPart = (
      id: string,
      basePos: THREE.Vector3,
      explodeOffset: THREE.Vector3,
      buildFn: (group: THREE.Group) => THREE.Mesh[]
    ) => {
      const group = new THREE.Group();
      group.position.copy(basePos);
      const meshes = buildFn(group);
      meshes.forEach((m) => {
        m.userData.partId = id;
        clickableMeshes.push(m);
      });
      heartRoot.add(group);
      parts.push({ id, group, basePos: basePos.clone(), explodeOffset, meshes });
    };

    // 1. Left Ventricle (larger, forms apex)
    registerPart(
      'left_ventricle',
      new THREE.Vector3(0.32, -0.38, 0.04),
      new THREE.Vector3(0.75, -0.45, 0.25),
      (g) => {
        const geo = sculptVentricleGeometry(0.86, 40, 32, 'left');
        const mesh = new THREE.Mesh(geo, makeHeartMat(0xdc2626, muscleTex));
        mesh.rotation.z = -0.22;
        g.add(mesh);
        return [mesh];
      }
    );

    // 2. Right Ventricle
    registerPart(
      'right_ventricle',
      new THREE.Vector3(-0.36, -0.26, 0.18),
      new THREE.Vector3(-0.75, -0.35, 0.35),
      (g) => {
        const geo = sculptVentricleGeometry(0.74, 36, 28, 'right');
        const mesh = new THREE.Mesh(geo, makeHeartMat(0xb91c1c, muscleTex));
        mesh.rotation.z = 0.14;
        g.add(mesh);
        return [mesh];
      }
    );

    // 3. Left Atrium
    registerPart(
      'left_atrium',
      new THREE.Vector3(0.55, 0.55, -0.15),
      new THREE.Vector3(0.8, 0.5, -0.45),
      (g) => {
        const mainGeo = new THREE.SphereGeometry(0.48, 28, 24);
        mainGeo.scale(1.05, 0.88, 0.92);
        const main = new THREE.Mesh(mainGeo, makeHeartMat(0xef4444, atriumTex));
        g.add(main);

        // Pulmonary vein stubs
        const veinMat = makeHeartMat(0xf87171, undefined, 0.4);
        const v1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.45, 16), veinMat);
        v1.rotation.z = Math.PI / 2.3;
        v1.position.set(0.45, 0.12, -0.05);
        const v2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.42, 16), veinMat);
        v2.rotation.z = Math.PI / 2.1;
        v2.position.set(0.42, -0.12, -0.12);
        g.add(v1, v2);

        return [main, v1, v2];
      }
    );

    // 4. Right Atrium
    registerPart(
      'right_atrium',
      new THREE.Vector3(-0.56, 0.48, 0.05),
      new THREE.Vector3(-0.85, 0.45, 0.1),
      (g) => {
        const geo = new THREE.SphereGeometry(0.5, 28, 24);
        geo.scale(0.95, 0.92, 0.95);
        const mesh = new THREE.Mesh(geo, makeHeartMat(0x991b1b, atriumTex));
        g.add(mesh);
        return [mesh];
      }
    );

    // 5. Aorta Arch + 3 Superior Branches
    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 0.25, 0.08),
      new THREE.Vector3(0.1, 0.95, 0.12),
      new THREE.Vector3(0.02, 1.42, -0.05),
      new THREE.Vector3(0.32, 1.38, -0.35),
      new THREE.Vector3(0.35, 0.65, -0.55),
      new THREE.Vector3(0.28, -0.65, -0.55),
    ]);

    registerPart(
      'aorta',
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.15, 0.95, -0.25),
      (g) => {
        const mat = makeHeartMat(0xf43f5e, undefined, 0.32);
        const arch = new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 48, 0.2, 20, false), mat);
        g.add(arch);

        // 3 supra-aortic branches
        const b1Curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.02, 1.38, 0.02),
          new THREE.Vector3(-0.18, 1.75, 0.06),
          new THREE.Vector3(-0.22, 2.02, 0.05),
        ]);
        const b2Curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.1, 1.42, -0.1),
          new THREE.Vector3(0.08, 1.82, -0.1),
          new THREE.Vector3(0.07, 2.08, -0.1),
        ]);
        const b3Curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.24, 1.38, -0.24),
          new THREE.Vector3(0.35, 1.76, -0.26),
          new THREE.Vector3(0.42, 2.0, -0.28),
        ]);
        const b1 = new THREE.Mesh(new THREE.TubeGeometry(b1Curve, 16, 0.075, 12, false), mat);
        const b2 = new THREE.Mesh(new THREE.TubeGeometry(b2Curve, 16, 0.065, 12, false), mat);
        const b3 = new THREE.Mesh(new THREE.TubeGeometry(b3Curve, 16, 0.065, 12, false), mat);
        g.add(b1, b2, b3);
        return [arch, b1, b2, b3];
      }
    );

    // 6. Pulmonary Trunk + Left/Right Pulmonary Arteries
    const pulmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.18, 0.42),
      new THREE.Vector3(-0.1, 0.72, 0.36),
      new THREE.Vector3(0.05, 1.02, 0.14),
    ]);

    registerPart(
      'pulmonary_trunk',
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.3, 0.75, 0.65),
      (g) => {
        const mat = makeHeartMat(0x3b82f6, undefined, 0.35);
        const trunk = new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, 28, 0.16, 18, false), mat);

        const leftBranch = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(0.05, 1.02, 0.14),
              new THREE.Vector3(0.55, 1.04, 0.02),
              new THREE.Vector3(0.95, 0.98, -0.08),
            ]),
            18,
            0.1,
            14,
            false
          ),
          mat
        );

        const rightBranch = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(0.05, 1.02, 0.14),
              new THREE.Vector3(-0.45, 0.96, -0.05),
              new THREE.Vector3(-0.92, 0.88, -0.15),
            ]),
            18,
            0.1,
            14,
            false
          ),
          mat
        );

        g.add(trunk, leftBranch, rightBranch);
        return [trunk, leftBranch, rightBranch];
      }
    );

    // 7. Superior & Inferior Vena Cava
    registerPart(
      'vena_cava',
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.95, 0.2, -0.35),
      (g) => {
        const mat = makeHeartMat(0x2563eb, undefined, 0.38);
        const svc = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.62, 0.72, -0.02),
              new THREE.Vector3(-0.66, 1.32, -0.06),
              new THREE.Vector3(-0.7, 1.85, -0.08),
            ]),
            20,
            0.14,
            16,
            false
          ),
          mat
        );
        const ivc = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.6, 0.15, -0.15),
              new THREE.Vector3(-0.64, -0.55, -0.2),
              new THREE.Vector3(-0.64, -1.25, -0.22),
            ]),
            20,
            0.15,
            16,
            false
          ),
          mat
        );
        g.add(svc, ivc);
        return [svc, ivc];
      }
    );

    // 8. Coronary Arteries wrapping anterior surface
    registerPart(
      'coronary_arteries',
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.15, 0.85),
      (g) => {
        const mat = makeHeartMat(0xfb7185, undefined, 0.25);
        const lad = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(0.05, 0.32, 0.56),
              new THREE.Vector3(-0.02, -0.05, 0.72),
              new THREE.Vector3(0.08, -0.55, 0.66),
              new THREE.Vector3(0.24, -1.08, 0.42),
            ]),
            28,
            0.036,
            10,
            false
          ),
          mat
        );
        const lcx = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(0.05, 0.32, 0.56),
              new THREE.Vector3(0.55, 0.18, 0.55),
              new THREE.Vector3(0.88, -0.18, 0.24),
              new THREE.Vector3(0.75, -0.62, -0.22),
            ]),
            24,
            0.03,
            10,
            false
          ),
          mat
        );
        const rca = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.18, 0.28, 0.56),
              new THREE.Vector3(-0.62, 0.05, 0.55),
              new THREE.Vector3(-0.82, -0.38, 0.22),
              new THREE.Vector3(-0.48, -0.82, -0.18),
            ]),
            24,
            0.03,
            10,
            false
          ),
          mat
        );
        g.add(lad, lcx, rca);
        return [lad, lcx, rca];
      }
    );

    // Blood Flow Particles (Oxygenated Red & Deoxygenated Blue)
    const flowGroup = new THREE.Group();
    heartRoot.add(flowGroup);

    const redFlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.85, 0.55, -0.15),
      new THREE.Vector3(0.55, 0.55, -0.1),
      new THREE.Vector3(0.35, -0.35, 0.05),
      new THREE.Vector3(0.12, 0.25, 0.08),
      new THREE.Vector3(0.05, 1.38, -0.05),
      new THREE.Vector3(0.35, 0.65, -0.55),
    ]);

    const blueFlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.68, 1.75, -0.08),
      new THREE.Vector3(-0.56, 0.48, 0.05),
      new THREE.Vector3(-0.36, -0.26, 0.18),
      new THREE.Vector3(-0.2, 0.22, 0.4),
      new THREE.Vector3(0.05, 1.02, 0.14),
      new THREE.Vector3(0.85, 0.98, -0.06),
    ]);

    const particleGeo = new THREE.SphereGeometry(0.042, 10, 10);
    const redParticleMat = new THREE.MeshBasicMaterial({ color: 0xff6b81 });
    const blueParticleMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });

    const flowParticles: { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; offset: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(particleGeo, redParticleMat);
      flowGroup.add(m);
      flowParticles.push({ mesh: m, curve: redFlowCurve, offset: i / 16 });
    }
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(particleGeo, blueParticleMat);
      flowGroup.add(m);
      flowParticles.push({ mesh: m, curve: blueFlowCurve, offset: i / 16 });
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

    // Resize observer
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

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // 1. Heartbeat (Lub-Dub physiology)
      const beatFreq = bpmRef.current / 60;
      const phase = (elapsed * beatFreq) % 1;
      // Double peak: systole lub + dub
      const lub = Math.exp(-Math.pow((phase - 0.16) / 0.07, 2)) * 0.065;
      const dub = Math.exp(-Math.pow((phase - 0.34) / 0.06, 2)) * 0.038;
      const pulse = 1 + lub + dub;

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
          // Moving hand horizontally while pinching controls Exploded View smoothly
          const nextExplode = THREE.MathUtils.clamp(explodeRef.current + dx * 2.4, 0, 1);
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
          if (now - lastPointSelectTime > 320) {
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

      for (const p of parts) {
        p.group.position.lerpVectors(
          p.basePos,
          p.basePos.clone().add(p.explodeOffset),
          exp
        );
        // Chambers pulse more strongly than great vessels
        const chamberFactor =
          p.id.includes('ventricle') || p.id.includes('atrium') ? pulse : 1 + (pulse - 1) * 0.35;
        p.group.scale.setScalar(chamberFactor);

        const isSelected = selId === p.id;
        for (const m of p.meshes) {
          const mat = m.material as THREE.MeshPhysicalMaterial;
          if (isSelected) {
            mat.emissive.setHex(0x22d3ee);
            mat.emissiveIntensity = 0.25 + Math.sin(elapsed * 5) * 0.1;
          } else {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      }

      // 4. Blood Flow Particles
      flowGroup.visible = bloodFlowRef.current && exp < 0.25;
      if (flowGroup.visible) {
        const speed = 0.18 * (bpmRef.current / 72);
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
      {/* Virtual Hand Laser Pointer */}
      <div
        ref={pointerDotRef}
        className="pointer-events-none absolute z-20 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300 bg-emerald-400/40 opacity-0 shadow-[0_0_20px_#34d399] transition-opacity duration-150"
      />
    </div>
  );
};
