import {
  Activity,
  ArrowRight,
  Atom,
  CheckCircle2,
  Cpu,
  Eye,
  Hand,
  Heart,
  LineChart,
  Orbit,
  Play,
  Sparkles,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { UserProfile } from '../types/lab';
import { disposeObject3D } from '../utils/sceneInteraction';

interface LandingPageProps {
  existingUser: UserProfile | null;
  onEnterLab: (user: UserProfile) => void;
}

const PREVIEW_LABS = [
  {
    id: 'heart',
    label: 'Anatomiya',
    title: 'Fotorealistik 3D Yurak',
    subtitle: 'ZBrush PBR • 11 qism • Rentgen (X-Ray) • EKG',
    accent: 'from-rose-500/30 to-cyan-500/20',
    badgeColor: 'text-rose-300 border-rose-500/40 bg-rose-500/15',
    stats: [
      { k: 'Rejim', v: 'X-Ray & 11 qism' },
      { k: 'Ritm', v: '72–135 BPM' },
      { k: 'Audio', v: 'Lub-Dub + Ovoz' },
    ],
  },
  {
    id: 'math',
    label: 'Matematika 3D',
    title: 'XYZ Koordinata Sirtlari',
    subtitle: 'z = f(x, y, t) • Jonli To‘lqin • Custom Formula',
    accent: 'from-cyan-500/30 to-blue-500/20',
    badgeColor: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/15',
    stats: [
      { k: 'Fazo', v: 'XYZ 3D Grid' },
      { k: 'Formula', v: 'Istalgan f(x,y)' },
      { k: 'Boshqaruv', v: '🤏 + ✌️ Zoom' },
    ],
  },
  {
    id: 'atom',
    label: 'Fizika',
    title: 'Kvant Atom Modeli',
    subtitle: 'H, He, C, O • Nuklonlar • Elektron Izlari',
    accent: 'from-amber-500/30 to-rose-500/20',
    badgeColor: 'text-amber-300 border-amber-500/40 bg-amber-500/15',
    stats: [
      { k: 'Element', v: 'H / He / C / O' },
      { k: 'Yadro', v: 'Proton + Neytron' },
      { k: 'Orbita', v: 'Jonli Izlari' },
    ],
  },
  {
    id: 'solar',
    label: 'Koinot',
    title: 'Quyosh Tizimi Simulyatori',
    subtitle: '2,000 Yulduz • Teksturali Sayyoralar • Interaktiv',
    accent: 'from-indigo-500/30 to-cyan-500/20',
    badgeColor: 'text-indigo-300 border-indigo-500/40 bg-indigo-500/15',
    stats: [
      { k: 'Kosmos', v: '2,000 Yulduz' },
      { k: 'Sayyoralar', v: '6 ta Teksturali' },
      { k: 'Interaktiv', v: 'Bosib o‘rganish' },
    ],
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ existingUser, onEnterLab }) => {
  const bgCanvasRef = useRef<HTMLDivElement | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState('');

  const [previewIdx, setPreviewIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  // Live Interactive 3D Particle & Hologram Hero Background
  useEffect(() => {
    const container = bgCanvasRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.z = 7.5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Holographic Wireframe Core
    const holoGroup = new THREE.Group();
    holoGroup.position.set(2.2, 0.2, -1);
    scene.add(holoGroup);

    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.5, 0.42, 120, 18),
      new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
      })
    );
    holoGroup.add(knot);

    const outerRing = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.6, 1),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        wireframe: true,
        transparent: true,
        opacity: 0.08,
      })
    );
    holoGroup.add(outerRing);

    // Floating 3D Particle Field
    const pCount = 700;
    const positions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.045, transparent: true, opacity: 0.65 })
    );
    scene.add(particles);

    let targetMx = 0;
    let targetMy = 0;
    const onMouseMove = (e: MouseEvent) => {
      targetMx = (e.clientX / window.innerWidth - 0.5) * 1.4;
      targetMy = (e.clientY / window.innerHeight - 0.5) * 0.9;
    };
    window.addEventListener('mousemove', onMouseMove);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      knot.rotation.x += 0.003;
      knot.rotation.y += 0.005;
      outerRing.rotation.y -= 0.0025;
      particles.rotation.y += 0.0008;

      camera.position.x += (targetMx - camera.position.x) * 0.04;
      camera.position.y += (-targetMy - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      disposeObject3D(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []);

  const handleLaunchClick = () => {
    if (existingUser) onEnterLab(existingUser);
    else setAuthOpen(true);
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim() || (authTab === 'register' && !name.trim())) {
      setError('Iltimos, barcha maydonlarni to‘ldiring.');
      return;
    }
    const profile: UserProfile = {
      name: authTab === 'register' ? name.trim() : email.split('@')[0],
      email: email.trim(),
      role,
    };
    localStorage.setItem('visolab_user', JSON.stringify(profile));
    onEnterLab(profile);
  };

  const handleQuickDemo = () => {
    const demoUser: UserProfile = {
      name: 'Amir (Demo)',
      email: 'demo@visolab.uz',
      role: 'student',
    };
    localStorage.setItem('visolab_user', JSON.stringify(demoUser));
    onEnterLab(demoUser);
  };

  const handleCardMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 12,
      ry: (px - 0.5) * 14,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const activePreview = PREVIEW_LABS[previewIdx];

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-slate-950 text-slate-100">
      {/* Live 3D WebGL Particle & Hologram Canvas */}
      <div ref={bgCanvasRef} className="pointer-events-none fixed inset-0 z-0 opacity-85" />

      {/* Subtle Grid & Ambient Vignette */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_18%_22%,rgba(6,182,212,0.18),transparent_42%),radial-gradient(circle_at_85%_75%,rgba(244,63,94,0.14),transparent_45%)]" />

      {/* Header */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/30">
            <Sparkles className="h-5 w-5 text-slate-950" />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950 animate-pulse" />
          </div>
          <div>
            <span className="text-xl font-black tracking-tight text-white">VisoLab</span>
            <span className="ml-2 hidden sm:inline-block rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              AR • AI • 3D
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {existingUser ? (
            <button
              onClick={() => onEnterLab(existingUser)}
              className="flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-300"
            >
              <UserCheck className="h-4 w-4" />
              Kirish ({existingUser.name})
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  setAuthTab('login');
                  setAuthOpen(true);
                }}
                className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2 text-sm font-medium text-slate-200 backdrop-blur transition hover:border-cyan-400/60"
              >
                Kirish
              </button>
              <button
                onClick={() => {
                  setAuthTab('register');
                  setAuthOpen(true);
                }}
                className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-300"
              >
                Ro‘yxatdan o‘tish
              </button>
            </>
          )}
        </div>
      </header>

      {/* Split Hero Section */}
      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-8 lg:pt-12">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left: Bold Kinetic Hero Copy */}
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              LIVE AR ENGINE • VR ko‘zoynaksiz boshqaruv
            </div>

            <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl leading-[1.06]">
              Ilm-fanni{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-rose-400 bg-clip-text text-transparent">
                havoda qo‘l bilan
              </span>{' '}
              his qiling
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
              Oddiy noutbuk kamerasi — endi <strong>3D AR laboratoriya</strong>. Inson yuragini
              rentgenda ko‘ring, 3D matematik to‘lqinlarni aylantiring, atom va sayyoralarni qo‘l
              imo-ishoralari bilan boshqaring.
            </p>

            {/* Magnetic Shimmer CTA */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={handleLaunchClick}
                className="group relative overflow-hidden rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 px-7 py-4 text-base font-extrabold text-slate-950 shadow-2xl shadow-cyan-500/30 transition hover:scale-[1.03]"
              >
                <span className="animate-shimmer pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent skew-x-[-20deg]" />
                <span className="relative flex items-center gap-2.5">
                  <Play className="h-4 w-4 fill-slate-950" />
                  Laboratoriyani Ochish
                  <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
                </span>
              </button>

              <button
                onClick={handleQuickDemo}
                className="rounded-2xl border border-slate-700/80 bg-slate-900/70 px-6 py-4 text-sm font-semibold text-slate-200 backdrop-blur transition hover:border-cyan-400/60 hover:text-cyan-300"
              >
                1-bosishda Demo →
              </button>
            </div>

            {/* Live Mini Metrics */}
            <div className="mt-9 grid grid-cols-3 gap-4 border-t border-slate-800/80 pt-6">
              <div>
                <div className="text-2xl font-black text-cyan-300">$0</div>
                <div className="text-xs text-slate-400">Jihoz xarajati</div>
              </div>
              <div>
                <div className="text-2xl font-black text-rose-400">21 nuqta</div>
                <div className="text-xs text-slate-400">Real-vaqt AI kuzatuv</div>
              </div>
              <div>
                <div className="text-2xl font-black text-emerald-400">4 ta fan</div>
                <div className="text-xs text-slate-400">3D & AR simulyatsiya</div>
              </div>
            </div>
          </div>

          {/* Right: 3D Tilt Interactive Holographic Lab Simulator Card */}
          <div className="lg:col-span-6">
            <div
              onMouseMove={handleCardMove}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
              style={{
                transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
              className="animate-float-slow relative overflow-hidden rounded-3xl border border-cyan-400/30 bg-slate-900/75 p-6 shadow-[0_30px_80px_rgba(6,182,212,0.18)] backdrop-blur-2xl transition-transform duration-200 ease-out"
            >
              {/* Cursor Spotlight Glow */}
              <div
                className="pointer-events-none absolute inset-0 opacity-60 transition-opacity"
                style={{
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(34,211,238,0.18), transparent 55%)`,
                }}
              />
              {/* Holographic Scanline */}
              <div className="animate-scanline pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-cyan-400/10 to-transparent" />

              {/* Lab Switcher Tabs */}
              <div className="relative z-10 flex flex-wrap gap-1.5 rounded-2xl bg-slate-950/80 p-1.5">
                {PREVIEW_LABS.map((lab, i) => (
                  <button
                    key={lab.id}
                    onClick={() => setPreviewIdx(i)}
                    className={`flex-1 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                      previewIdx === i
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lab.label}
                  </button>
                ))}
              </div>

              {/* Dynamic Preview Viewport */}
              <div
                className={`relative z-10 mt-4 rounded-2xl border border-slate-800 bg-gradient-to-br ${activePreview.accent} p-5`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${activePreview.badgeColor}`}
                  >
                    Active Module
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    60 FPS WebGL
                  </span>
                </div>

                <h3 className="mt-3 text-xl font-black text-white">{activePreview.title}</h3>
                <p className="mt-1 text-xs text-slate-300">{activePreview.subtitle}</p>

                {/* Animated Live EKG Line */}
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-800/80 bg-slate-950/80 px-3 py-2.5">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-emerald-400">
                    <span className="flex items-center gap-1">
                      <Activity className="h-3 w-3" /> REAL-TIME TELEMETRY
                    </span>
                    <span className="font-mono">AI HAND TRACKING READY</span>
                  </div>
                  <svg viewBox="0 0 320 42" className="h-10 w-full">
                    <path
                      d="M0,24 L45,24 L56,18 L66,24 L82,24 L90,32 L98,4 L106,38 L114,24 L138,24 L152,15 L168,24 L215,24 L226,18 L236,24 L252,24 L260,32 L268,4 L276,38 L284,24 L320,24"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.2"
                      className="animate-ecg"
                    />
                  </svg>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {activePreview.stats.map((st) => (
                    <div
                      key={st.k}
                      className="rounded-xl border border-slate-800/70 bg-slate-950/75 p-2.5 text-center"
                    >
                      <div className="text-[10px] text-slate-400">{st.k}</div>
                      <div className="mt-0.5 text-xs font-bold text-white">{st.v}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gesture Bar */}
              <div className="relative z-10 mt-4 flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/70 px-3.5 py-2.5 text-[11px] text-slate-300">
                <span>🤏 Aylantirish</span>
                <span>✌️ Zoom</span>
                <span>☝️ Tanlash</span>
                <span>🙌 2 Qo‘l</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Feature Grid */}
        <section className="mt-20 grid gap-4 md:grid-cols-12">
          <div className="group rounded-3xl border border-slate-800/90 bg-slate-900/60 p-6 backdrop-blur transition hover:border-cyan-400/50 md:col-span-5">
            <div className="mb-3 inline-flex rounded-xl bg-cyan-500/15 p-2.5 text-cyan-300">
              <Hand className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-white">Apple Vision Pro uslubidagi boshqaruv</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Chimchilab ushlang — model aylanadi; qo‘yib yuborsangiz — joyida to‘xtaydi. Ikki
              barmoq (✌️) bilan yaqinlashtiring, ko‘rsatkich barmoq (☝️) bilan qismlarni tanlang.
            </p>
          </div>

          <div className="group rounded-3xl border border-slate-800/90 bg-slate-900/60 p-6 backdrop-blur transition hover:border-rose-400/50 md:col-span-4">
            <div className="mb-3 inline-flex rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
              <Eye className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-white">Rentgen (X-Ray) & Klinik Rejimlar</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Yurak devorini shaffof qilib qon oqimini ko‘ring, Sport va Aritmiya ritmlarini
              realistik «Lub-Dub» tovushi bilan eshiting.
            </p>
          </div>

          <div className="group rounded-3xl border border-slate-800/90 bg-slate-900/60 p-6 backdrop-blur transition hover:border-emerald-400/50 md:col-span-3">
            <div className="mb-3 inline-flex rounded-xl bg-emerald-500/15 p-2.5 text-emerald-400">
              <Volume2 className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-white">Ovozli AI & Imtihon</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Tanlangan qism ovozli tushuntiriladi va 3D Amaliy Imtihon bilimingizni tekshiradi.
            </p>
          </div>

          <div className="group rounded-3xl border border-slate-800/90 bg-slate-900/60 p-6 backdrop-blur transition hover:border-amber-400/50 md:col-span-4">
            <div className="mb-3 inline-flex rounded-xl bg-amber-500/15 p-2.5 text-amber-400">
              <Cpu className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-white">100% Brauzerda & Maxfiy</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Lokal MediaPipe AI modeli internetsiz ham ishlaydi. Kamera tasviri serverga
              yuborilmaydi.
            </p>
          </div>

          <div className="group flex flex-col justify-between rounded-3xl border border-slate-800/90 bg-gradient-to-r from-slate-900/80 via-slate-900/60 to-cyan-950/40 p-6 backdrop-blur transition hover:border-cyan-400/50 md:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">4 ta Fan Bitta Platformada</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Anatomiya • Matematika 3D • Fizika • Astronomiya
                </p>
              </div>
              <div className="flex gap-2">
                <span className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-400">
                  <Heart className="h-5 w-5" />
                </span>
                <span className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
                  <LineChart className="h-5 w-5" />
                </span>
                <span className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-400">
                  <Atom className="h-5 w-5" />
                </span>
                <span className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-2.5 text-indigo-400">
                  <Orbit className="h-5 w-5" />
                </span>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Anti-Camera Guard
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> UZ / EN / RU tillari
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> PNG Snapshot
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Auth Modal */}
      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <button
              onClick={() => setAuthOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-5 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-cyan-400" />
              <h2 className="text-xl font-bold text-white">VisoLab Akkaunt</h2>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1">
              <button
                onClick={() => setAuthTab('register')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  authTab === 'register'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Ro‘yxatdan o‘tish
              </button>
              <button
                onClick={() => setAuthTab('login')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  authTab === 'login'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Kirish
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authTab === 'register' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Ismingiz</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masalan: Amirbek"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ism@example.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Parol</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>

              {authTab === 'register' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      role === 'student'
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    🎓 O‘quvchi / Talaba
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('teacher')}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      role === 'teacher'
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    👨‍🏫 O‘qituvchi
                  </button>
                </div>
              )}

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                className="w-full rounded-xl bg-cyan-400 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-300"
              >
                {authTab === 'register' ? 'Akkaunt yaratish va kirish' : 'Laboratoriyaga kirish'}
              </button>
            </form>

            <div className="mt-4 border-t border-slate-800 pt-3 text-center">
              <button
                type="button"
                onClick={handleQuickDemo}
                className="text-xs font-medium text-cyan-400 hover:underline"
              >
                Tezkor Demo akkaunt bilan kirish →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
