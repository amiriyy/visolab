import {
  ArrowRight,
  Atom,
  CheckCircle2,
  Hand,
  Heart,
  LineChart,
  Orbit,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import type { UserProfile } from '../types/lab';

interface LandingPageProps {
  existingUser: UserProfile | null;
  onEnterLab: (user: UserProfile) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ existingUser, onEnterLab }) => {
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState('');

  const handleLaunchClick = () => {
    if (existingUser) {
      onEnterLab(existingUser);
    } else {
      setAuthOpen(true);
    }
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

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-slate-950 text-slate-100">
      {/* Ambient Hero Glows */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(6,182,212,0.16),transparent_45%),radial-gradient(circle_at_80%_30%,rgba(244,63,94,0.12),transparent_45%),radial-gradient(circle_at_50%_85%,rgba(59,130,246,0.12),transparent_50%)]" />

      {/* Header */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/25">
            <Sparkles className="h-5 w-5 text-slate-950" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-white">VisoLab</span>
          <span className="hidden sm:inline-block rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
            EdTech AI + AR
          </span>
        </div>

        <div className="flex items-center gap-3">
          {existingUser ? (
            <button
              onClick={() => onEnterLab(existingUser)}
              className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-400"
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
                className="rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-cyan-500/50"
              >
                Kirish
              </button>
              <button
                onClick={() => {
                  setAuthTab('register');
                  setAuthOpen(true);
                }}
                className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-400"
              >
                Ro‘yxatdan o‘tish
              </button>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
            <Hand className="h-3.5 w-3.5" />
            VR ko‘zoynaksiz • Oddiy veb-kamera orqali 3D boshqaruv
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl leading-[1.1]">
            Nazariy bilimlarni{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-rose-400 bg-clip-text text-transparent">
              havoda qo‘l bilan
            </span>{' '}
            amaliy o‘rganing
          </h1>

          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
            <strong>VisoLab</strong> — maktab va universitetlar uchun sun’iy intellekt (Computer
            Vision) va 3D simulyatsiyaga asoslangan virtual laboratoriya. Qimmat jihozlarsiz,
            shunchaki noutbuk kamerasi oldida qo‘lingizni harakatlantirib inson yuragini qismlarga
            ajrating, 3D matematik grafiklarni va fizik jarayonlarni jonli boshqaring.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={handleLaunchClick}
              className="group flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-7 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-cyan-500/25 transition hover:scale-[1.02]"
            >
              VisoLab’ni ishga tushirish
              <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
            </button>

            <button
              onClick={handleQuickDemo}
              className="rounded-2xl border border-slate-700 bg-slate-900/70 px-6 py-4 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-300"
            >
              1-bosishda Demo kirish →
            </button>
          </div>
        </div>

        {/* Problem & Solution Cards */}
        <section className="mt-16 grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
            <div className="mb-3 inline-flex rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-white">Muammo: Qimmat laboratoriyalar</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Ko‘plab o‘quv yurtlarida real anatomik maketlar, fizik stendlar yoki $3,000 lik VR
              ko‘zoynaklar yetishmaydi. Talabalar faqat rasmlardan yodlashga majbur.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
            <div className="mb-3 inline-flex rounded-xl bg-cyan-500/15 p-2.5 text-cyan-400">
              <Hand className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-white">Yechim: AI Qo‘l Kuzatuvi (AR)</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              MediaPipe AI yordamida 1 yoki 2 qo‘lning 21 ta nuqtasini real vaqtda aniqlaydi:
              aylantirish, zoom, qismlarga ajratish va barmoq bilan qismni tanlash!
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
            <div className="mb-3 inline-flex rounded-xl bg-emerald-500/15 p-2.5 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-white">Natija: 100% Amaliy Ta’lim</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Har bir o‘quvchi va o‘qituvchi $0 xarajat bilan brauzerda jonli 3D laboratoriya
              o‘tkazishi, xavfsiz tajriba qilishi va chuqur tushunishi mumkin.
            </p>
          </div>
        </section>

        {/* 4 Interactive Labs Preview */}
        <section className="mt-14">
          <h2 className="mb-6 text-center text-2xl font-bold text-white">
            Platformadagi 3D Virtual Laboratoriyalar
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Heart,
                color: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
                title: 'Anatomiya: Yurak',
                desc: 'Fotorealistik 3D yurak, jonli EKG, qon oqimi va 11 qismga ajratish.',
              },
              {
                icon: LineChart,
                color: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
                title: 'Matematika: 3D Grafik',
                desc: 'XYZ koordinata fazosida z = f(x, y) funksiyalarning jonli 3D sirtlari.',
              },
              {
                icon: Atom,
                color: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
                title: 'Fizika: Atom Modeli',
                desc: 'Proton, neytron va orbital elektronlar harakatini qo‘lda boshqarish.',
              },
              {
                icon: Orbit,
                color: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
                title: 'Astronomiya: Koinot',
                desc: 'Quyosh tizimi sayyoralari, orbitalar va gravitatsiya simulyatsiyasi.',
              },
            ].map((lab) => {
              const Icon = lab.icon;
              return (
                <div
                  key={lab.title}
                  className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 transition hover:border-slate-700"
                >
                  <div className={`mb-3 inline-flex rounded-xl border p-2.5 ${lab.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-white">{lab.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{lab.desc}</p>
                </div>
              );
            })}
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
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Ismingiz
                  </label>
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
                className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-400"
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
