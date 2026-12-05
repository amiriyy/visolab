import {
  Activity,
  AlertTriangle,
  Atom,
  Award,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Globe,
  Hand,
  Heart,
  HelpCircle,
  LineChart,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  Orbit,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  User,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnatomyScene } from './components/AnatomyScene';
import { AtomLabScene, type AtomElementId } from './components/AtomLabScene';
import { HandTracker } from './components/HandTracker';
import { HeartScene } from './components/HeartScene';
import { LandingPage } from './components/LandingPage';
import { MathLabScene, type MathPresetId } from './components/MathLabScene';
import { SolarLabScene } from './components/SolarLabScene';
import { ORGAN_LIST, getAnatomyPart, getOrganMeta } from './data/anatomyOrgans';
import type {
  AnatomyOrganId,
  AppLanguage,
  CameraQuality,
  HandControlMode,
  HandState,
  HeartClinicalMode,
  LabType,
  ThemeMode,
  UserProfile,
} from './types/lab';
import { compileMathFormula } from './utils/mathEval';
import { speakText, stopSpeech } from './utils/speech';

const INITIAL_HAND: HandState = {
  detected: false,
  handCount: 0,
  gesture: 'NONE',
  x: 0.5,
  y: 0.5,
  pinchDistance: 0.15,
  pointerX: 0.5,
  pointerY: 0.5,
  twoHandDistance: 0.35,
  twoHandBothPinched: false,
  confidence: 0,
};

export function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('visolab_user');
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [inLab, setInLab] = useState(false);

  // Core Lab State
  const [activeLab, setActiveLab] = useState<LabType>('heart');
  const [activeOrgan, setActiveOrgan] = useState<AnatomyOrganId>('heart');
  const [language, setLanguage] = useState<AppLanguage>('uz');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [arBackground, setArBackground] = useState(true);
  const [controlMode, setControlMode] = useState<HandControlMode>('single');
  const handStateRef = useRef<HandState>(INITIAL_HAND);
  const [handBadge, setHandBadge] = useState({
    detected: false,
    handCount: 0,
    gesture: 'NONE' as HandState['gesture'],
    twoHandBothPinched: false,
  });
  const examLockRef = useRef(false);
  const [camStatus, setCamStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [camQuality, setCamQuality] = useState<CameraQuality>({
    checked: false,
    brightness: 120,
    sharpness: 20,
    status: 'good',
  });
  const [dismissedQualityWarn, setDismissedQualityWarn] = useState(false);
  const [boardMode, setBoardMode] = useState(false);
  const [cameras, setCameras] = useState<{ deviceId: string; label: string }[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Floating Popovers (zero permanent clutter!)
  const [menuOpen, setMenuOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Lab-specific tools state
  const [resetSignal, setResetSignal] = useState(0);
  // Heart
  const [bpm, setBpm] = useState(72);
  const [clinicalMode, setClinicalMode] = useState<HeartClinicalMode>('normal');
  const [xrayMode, setXrayMode] = useState(false);
  const [heartSoundEnabled, setHeartSoundEnabled] = useState(false);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [showBloodFlow, setShowBloodFlow] = useState(true);
  const [showEcg, setShowEcg] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [learnedParts, setLearnedParts] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('visolab_learned');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [bestExamScore, setBestExamScore] = useState<number>(() => {
    return Number(localStorage.getItem('visolab_best_exam') || 0);
  });
  // 3D Practical Exam
  const EXAM_TARGETS =
    activeOrgan === 'heart'
      ? ['left-ventricle', 'aortic-arch', 'right-atrium', 'pulmonary-trunk', 'left-coronary']
      : getOrganMeta(activeOrgan)
          .parts.slice(0, 5)
          .map((p) => p.id);
  const [examActive, setExamActive] = useState(false);
  const [examStep, setExamStep] = useState(0);
  const [examScore, setExamScore] = useState(0);
  const [examFeedback, setExamFeedback] = useState<'correct' | 'wrong' | null>(null);
  // Math
  const [mathPreset, setMathPreset] = useState<MathPresetId>('wave');
  const [customFormula, setCustomFormula] = useState('sin(x*1.5) * cos(y*1.5) + 0.3*sin(t)');
  const [mathAmp, setMathAmp] = useState(1.0);
  const [mathWireframe, setMathWireframe] = useState(false);
  const [mathAnimate, setMathAnimate] = useState(true);
  // Atom
  const [atomElement, setAtomElement] = useState<AtomElementId>('C');
  const [atomSpeed, setAtomSpeed] = useState(1.4);
  // Solar
  const [solarSpeed, setSolarSpeed] = useState(1.0);

  const handleHandUpdate = useCallback((state: HandState) => {
    handStateRef.current = state;
    setHandBadge((prev) =>
      prev.detected === state.detected &&
      prev.handCount === state.handCount &&
      prev.gesture === state.gesture &&
      prev.twoHandBothPinched === state.twoHandBothPinched
        ? prev
        : {
            detected: state.detected,
            handCount: state.handCount,
            gesture: state.gesture,
            twoHandBothPinched: state.twoHandBothPinched,
          }
    );
  }, []);

  const handleStatusChange = useCallback(
    (status: 'idle' | 'loading' | 'ready' | 'error') => {
      setCamStatus(status);
    },
    []
  );

  const handleQualityChange = useCallback((q: CameraQuality) => {
    setCamQuality(q);
  }, []);

  const handleReset = () => {
    setExplodeAmount(0);
    setBpm(72);
    setMathAmp(1.0);
    setAtomSpeed(1.4);
    setSolarSpeed(1.0);
    setResetSignal((n) => n + 1);
  };

  const handleSelectPart = (partId: string | null) => {
    setSelectedPartId(partId);
    if (!partId) {
      if (activeOrgan !== 'heart') stopSpeech();
    } else if (activeOrgan !== 'heart' && voiceEnabled && !examActive) {
      const part = getAnatomyPart(partId);
      if (part) {
        const spoken =
          language === 'en'
            ? `${part.nameEn}. ${part.summaryEn}`
            : language === 'ru'
              ? `${part.nameRu}. ${part.summaryRu}`
              : `${part.nameUz}. ${part.summaryUz}`;
        speakText(spoken, language, partId);
      }
    }
    if (partId && !learnedParts.includes(partId)) {
      const next = [...learnedParts, partId];
      setLearnedParts(next);
      localStorage.setItem('visolab_learned', JSON.stringify(next));
    }
    if (examActive && partId && !examLockRef.current) {
      const targetId = EXAM_TARGETS[examStep];
      if (partId === targetId) {
        examLockRef.current = true;
        setExamFeedback('correct');
        const nextScore = examScore + 1;
        setExamScore(nextScore);
        if (nextScore > bestExamScore) {
          setBestExamScore(nextScore);
          localStorage.setItem('visolab_best_exam', String(nextScore));
        }
        setTimeout(() => {
          examLockRef.current = false;
          setExamFeedback(null);
          if (examStep + 1 < EXAM_TARGETS.length) {
            setExamStep((st) => st + 1);
          } else {
            setExamActive(false);
          }
        }, 1200);
      } else {
        examLockRef.current = true;
        setExamFeedback('wrong');
        setTimeout(() => {
          examLockRef.current = false;
          setExamFeedback(null);
        }, 900);
      }
    }
  };

  const handleSnapshot = () => {
    const canvases = Array.from(document.querySelectorAll('main canvas')) as HTMLCanvasElement[];
    const webglCanvas = canvases[canvases.length - 1];
    if (!webglCanvas) return;
    const link = document.createElement('a');
    link.download = `visolab-${activeLab}-${Date.now()}.png`;
    link.href = webglCanvas.toDataURL('image/png');
    link.click();
  };

  const formulaError =
    mathPreset === 'custom' ? compileMathFormula(customFormula).error : null;

  if (!inLab) {
    return (
      <LandingPage
        existingUser={user}
        onEnterLab={(u) => {
          setUser(u);
          setInLab(true);
          setHelpOpen(true);
        }}
      />
    );
  }

  const isDark = theme === 'dark';
  const showQualityWarning =
    cameraEnabled &&
    !dismissedQualityWarn &&
    camQuality.checked &&
    (camQuality.status === 'poor' || camQuality.status === 'error');

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Full-Screen AR Camera + 21-Point Hand Skeleton Layer */}
      <HandTracker
        enabled={cameraEnabled}
        arBackground={arBackground}
        controlMode={controlMode}
        boardMode={boardMode}
        selectedDeviceId={selectedCameraId || undefined}
        onHandUpdate={handleHandUpdate}
        onStatusChange={handleStatusChange}
        onQualityChange={handleQualityChange}
        onCamerasDetected={setCameras}
      />

      {/* AR Medical Scanner Corner Reticles */}
      <div className="pointer-events-none fixed inset-3 z-20">
        <div className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-cyan-400/50 rounded-tl-lg" />
        <div className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-cyan-400/50 rounded-tr-lg" />
        <div className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-cyan-400/50 rounded-bl-lg" />
        <div className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-cyan-400/50 rounded-br-lg" />
      </div>

      {/* Fullscreen 3D Lab Viewport (No Top Header Bar!) */}
      <main className="relative z-10 h-full w-full">
        {activeLab === 'heart' && activeOrgan === 'heart' && (
          <HeartScene
            handStateRef={handStateRef}
            bpm={bpm}
            clinicalMode={clinicalMode}
            xrayMode={xrayMode}
            heartSoundEnabled={heartSoundEnabled}
            explodeAmount={explodeAmount}
            onExplodeChange={setExplodeAmount}
            showBloodFlow={showBloodFlow}
            showEcg={showEcg}
            voiceEnabled={voiceEnabled}
            onToggleVoice={() => setVoiceEnabled((v) => !v)}
            selectedPartId={selectedPartId}
            onSelectPart={handleSelectPart}
            resetSignal={resetSignal}
            language={language}
            theme={theme}
          />
        )}
        {activeLab === 'heart' && activeOrgan !== 'heart' && (
          <AnatomyScene
            organId={activeOrgan}
            handStateRef={handStateRef}
            xrayMode={xrayMode}
            explodeAmount={explodeAmount}
            selectedPartId={selectedPartId}
            onSelectPart={handleSelectPart}
            resetSignal={resetSignal}
            language={language}
            theme={theme}
            examActive={examActive}
            examTargetId={examActive ? EXAM_TARGETS[examStep] : null}
          />
        )}
        {activeLab === 'math' && (
          <MathLabScene
            handStateRef={handStateRef}
            preset={mathPreset}
            customFormula={customFormula}
            amplitude={mathAmp}
            onAmplitudeChange={setMathAmp}
            wireframe={mathWireframe}
            animateWave={mathAnimate}
            resetSignal={resetSignal}
          />
        )}
        {activeLab === 'atom' && (
          <AtomLabScene
            handStateRef={handStateRef}
            element={atomElement}
            orbitSpeed={atomSpeed}
            onOrbitSpeedChange={setAtomSpeed}
            resetSignal={resetSignal}
          />
        )}
        {activeLab === 'solar' && (
          <SolarLabScene
            handStateRef={handStateRef}
            timeScale={solarSpeed}
            onTimeScaleChange={setSolarSpeed}
            resetSignal={resetSignal}
          />
        )}
      </main>

      {/* Anti-Camera / Smart Quality Guard Banner */}
      {showQualityWarning && (
        <div className="fixed left-1/2 top-4 z-40 flex max-w-md -translate-x-1/2 items-start gap-3 rounded-2xl border border-amber-500/40 bg-slate-950/90 p-3.5 text-xs text-amber-100 shadow-2xl backdrop-blur-xl">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <div className="flex-1 space-y-2">
            <p className="font-semibold text-amber-300">Kamera sifati ogohlantirishi</p>
            <p className="text-slate-300">{camQuality.reason}</p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setCameraEnabled(false);
                  setDismissedQualityWarn(true);
                }}
                className="rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-slate-950 hover:bg-amber-300"
              >
                Sichqoncha rejimiga o‘tish
              </button>
              <button
                onClick={() => setDismissedQualityWarn(true)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
              >
                Davom etish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Gesture Status Pill (Bottom-Left) */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-30 flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-950/75 px-3.5 py-1.5 text-[11px] text-slate-200 backdrop-blur-xl">
        <span
          className={`h-2 w-2 rounded-full ${
            !cameraEnabled
              ? 'bg-slate-500'
              : camStatus === 'loading'
                ? 'bg-amber-400 animate-ping'
                : handBadge.detected
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-cyan-400'
          }`}
        />
        <span>
          {!cameraEnabled
            ? 'Sichqoncha rejimi'
            : camStatus === 'loading'
              ? 'AI yuklanmoqda...'
              : handBadge.detected
                ? handBadge.handCount === 2
                  ? handBadge.twoHandBothPinched
                    ? '🤏🤏 2 Qo‘l: Zoom & Aylantirish'
                    : '🙌 Chimchilab torting (Zoom)'
                  : handBadge.gesture === 'PINCH'
                    ? '🤏 Ushlab aylantirish'
                    : handBadge.gesture === 'ZOOM'
                      ? '✌️ Yaqinlashtirish (Zoom)'
                      : handBadge.gesture === 'EXPLODE'
                        ? '🤟 3 Barmoq: Ajratish / Yig‘ish'
                        : handBadge.gesture === 'POINT'
                          ? '☝️ Qismni tanlash'
                          : '🖐️ Erkin (chimchilab ushlang)'
                : controlMode === 'dual'
                  ? '2 qo‘lni ko‘rsating'
                  : 'Qo‘lni ko‘rsating'}
        </span>
      </div>

      {/* 3D Practical Exam Floating Challenge */}
      {examActive && activeLab === 'heart' && (
        <div className="fixed left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-cyan-400/40 bg-slate-950/90 px-4 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-xl">
          <Award className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
              <span>3D Amaliy Imtihon</span>
              <span>•</span>
              <span>
                {examStep + 1} / {EXAM_TARGETS.length}
              </span>
              <span>•</span>
              <span className="text-emerald-400">Ball: {examScore}</span>
            </div>
            <p className="mt-0.5 font-semibold">
              Toping:{' '}
              <span className="text-amber-300">
                {(() => {
                  const targetPart = getAnatomyPart(EXAM_TARGETS[examStep]);
                  return language === 'en'
                    ? targetPart?.nameEn
                    : language === 'ru'
                      ? targetPart?.nameRu
                      : targetPart?.nameUz;
                })()}
              </span>
            </p>
          </div>
          {examFeedback === 'correct' && (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 animate-bounce" />
          )}
          {examFeedback === 'wrong' && (
            <XCircle className="h-5 w-5 text-rose-400 animate-pulse" />
          )}
          <button
            onClick={() => setExamActive(false)}
            className="ml-1 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Anatomy Organ Switcher Bar */}
      {activeLab === 'heart' && !examActive && (
        <div
          className={`fixed left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-1 rounded-2xl border p-1 shadow-xl backdrop-blur-xl ${
            isDark
              ? 'border-slate-700/70 bg-slate-900/80 text-slate-200'
              : 'border-slate-300 bg-white/85 text-slate-800'
          }`}
        >
          {ORGAN_LIST.map((org) => {
            const active = activeOrgan === org.id;
            const label =
              language === 'en' ? org.labelEn : language === 'ru' ? org.labelRu : org.labelUz;
            return (
              <button
                key={org.id}
                onClick={() => {
                  stopSpeech();
                  setSelectedPartId(null);
                  setExplodeAmount(0);
                  setActiveOrgan(org.id);
                }}
                className={`flex items-center gap-1.5 rounded-xl ${
                  boardMode ? 'px-3.5 py-2 text-xs' : 'px-2.5 py-1.5 text-[11px]'
                } font-bold transition ${
                  active
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30'
                    : 'hover:bg-slate-800/40'
                }`}
              >
                <span>{org.emoji}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom-Right Floating Action Buttons: Snapshot, Reset, Tools & Unified Menu */}
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Oddiy ekran' : 'To‘liq ekran (Doska)'}
          className={`flex ${boardMode ? 'h-12 w-12' : 'h-11 w-11'} items-center justify-center rounded-2xl border shadow-xl backdrop-blur-xl transition ${
            isFullscreen
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
              : isDark
                ? 'border-slate-700/70 bg-slate-900/80 text-slate-200 hover:border-cyan-400/60'
                : 'border-slate-300 bg-white/85 text-slate-800 hover:border-cyan-500'
          }`}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <button
          onClick={handleSnapshot}
          title="Rasmga olish (PNG)"
          className={`flex ${boardMode ? 'h-12 w-12' : 'h-11 w-11'} items-center justify-center rounded-2xl border shadow-xl backdrop-blur-xl transition ${
            isDark
              ? 'border-slate-700/70 bg-slate-900/80 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300'
              : 'border-slate-300 bg-white/85 text-slate-800 hover:border-emerald-500'
          }`}
        >
          <Download className="h-4 w-4" />
        </button>

        <button
          onClick={handleReset}
          title="Tiklash"
          className={`flex ${boardMode ? 'h-12 w-12' : 'h-11 w-11'} items-center justify-center rounded-2xl border shadow-xl backdrop-blur-xl transition ${
            isDark
              ? 'border-slate-700/70 bg-slate-900/80 text-slate-200 hover:border-cyan-400/60'
              : 'border-slate-300 bg-white/85 text-slate-800 hover:border-cyan-500'
          }`}
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          onClick={() => {
            setToolsOpen((v) => !v);
            setMenuOpen(false);
          }}
          className={`flex ${boardMode ? 'h-12 px-5 text-sm' : 'h-11 px-4 text-xs'} items-center gap-2 rounded-2xl border font-bold shadow-xl backdrop-blur-xl transition ${
            toolsOpen
              ? 'border-cyan-400 bg-cyan-500 text-slate-950'
              : isDark
                ? 'border-slate-700/70 bg-slate-900/80 text-slate-100 hover:border-cyan-400/60'
                : 'border-slate-300 bg-white/85 text-slate-900 hover:border-cyan-500'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Tools</span>
        </button>

        <button
          onClick={() => {
            setMenuOpen((v) => !v);
            setToolsOpen(false);
          }}
          className={`flex ${boardMode ? 'h-12 px-5 text-sm' : 'h-11 px-4 text-xs'} items-center gap-2 rounded-2xl border font-bold shadow-xl backdrop-blur-xl transition ${
            menuOpen
              ? 'border-cyan-400 bg-cyan-500 text-slate-950'
              : isDark
                ? 'border-slate-700/70 bg-slate-900/80 text-slate-100 hover:border-cyan-400/60'
                : 'border-slate-300 bg-white/85 text-slate-900 hover:border-cyan-500'
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>Menyu</span>
        </button>
      </div>

      {/* Contextual Tools Popover (Only for Active Lab!) */}
      {toolsOpen && (
        <div
          className={`fixed bottom-18 right-4 z-40 w-80 rounded-2xl border p-4 shadow-2xl backdrop-blur-xl ${
            isDark
              ? 'border-slate-700/80 bg-slate-900/90 text-slate-100'
              : 'border-slate-300 bg-white/95 text-slate-900'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-400">
              Jism Sozlamalari (Tools)
            </span>
            <button onClick={() => setToolsOpen(false)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          {activeLab === 'heart' && (
            <div className="space-y-3 text-xs">
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Klinik Holat
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'normal', label: 'Normal (72)', bpm: 72 },
                    { id: 'sport', label: 'Sport (135)', bpm: 135 },
                    { id: 'sleep', label: 'Uyqu (52)', bpm: 52 },
                    { id: 'arrhythmia', label: 'Aritmiya', bpm: 88 },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setClinicalMode(m.id as HeartClinicalMode);
                        setBpm(m.bpm);
                      }}
                      className={`rounded-lg border py-1.5 font-semibold transition ${
                        clinicalMode === m.id
                          ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                          : 'border-slate-700 text-slate-400'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-rose-400">
                    <Activity className="h-3.5 w-3.5" /> Yurak urishi
                  </span>
                  <span className="font-mono font-bold">{bpm} BPM</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={160}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="w-full accent-rose-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span className="font-semibold text-amber-400">Qismlarga ajratish</span>
                  <span className="font-mono font-bold">{Math.round(explodeAmount * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explodeAmount * 100)}
                  onChange={(e) => setExplodeAmount(Number(e.target.value) / 100)}
                  className="w-full accent-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => setXrayMode((v) => !v)}
                  className={`rounded-xl border py-2 font-semibold transition ${
                    xrayMode
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  🩻 Rentgen (X-Ray)
                </button>
                <button
                  onClick={() => setHeartSoundEnabled((v) => !v)}
                  className={`rounded-xl border py-2 font-semibold transition ${
                    heartSoundEnabled
                      ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  💓 Yurak Tovushi
                </button>
                <button
                  onClick={() => setShowBloodFlow((v) => !v)}
                  className={`rounded-xl border py-2 font-semibold transition ${
                    showBloodFlow
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  Qon oqimi
                </button>
                <button
                  onClick={() => setShowEcg((v) => !v)}
                  className={`rounded-xl border py-2 font-semibold transition ${
                    showEcg
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  EKG Monitor
                </button>
              </div>
            </div>
          )}

          {activeLab === 'math' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'wave', label: 'sin(x)·cos(y)' },
                  { id: 'ripple', label: 'sin(√(x²+y²))' },
                  { id: 'saddle', label: 'x² − y² (Egar)' },
                  { id: 'paraboloid', label: 'x² + y²' },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setMathPreset(p.id as MathPresetId)}
                    className={`rounded-lg border px-2 py-1.5 font-mono text-[11px] transition ${
                      mathPreset === p.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                        : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold text-amber-400">O‘z formulangiz z = f(x,y,t)</span>
                  <button
                    onClick={() => setMathPreset('custom')}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      mathPreset === 'custom'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Qo‘llash
                  </button>
                </div>
                <input
                  type="text"
                  value={customFormula}
                  onFocus={() => setMathPreset('custom')}
                  onChange={(e) => {
                    setCustomFormula(e.target.value);
                    setMathPreset('custom');
                  }}
                  placeholder="sin(x)*cos(y)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-cyan-200 outline-none focus:border-amber-400"
                />
                {formulaError && <p className="mt-1 text-[10px] text-rose-400">{formulaError}</p>}
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="font-semibold text-cyan-400">Amplituda</span>
                  <span className="font-mono">{mathAmp.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={250}
                  value={Math.round(mathAmp * 100)}
                  onChange={(e) => setMathAmp(Number(e.target.value) / 100)}
                  className="w-full accent-cyan-400"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setMathWireframe((v) => !v)}
                  className={`flex-1 rounded-xl border py-2 font-semibold ${
                    mathWireframe
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  To‘r (Wireframe)
                </button>
                <button
                  onClick={() => setMathAnimate((v) => !v)}
                  className={`flex-1 rounded-xl border py-2 font-semibold ${
                    mathAnimate
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  Animatsiya
                </button>
              </div>
            </div>
          )}

          {activeLab === 'atom' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-4 gap-1.5">
                {(['H', 'He', 'C', 'O'] as AtomElementId[]).map((el) => (
                  <button
                    key={el}
                    onClick={() => setAtomElement(el)}
                    className={`rounded-lg border py-2 font-bold ${
                      atomElement === el
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    {el}
                  </button>
                ))}
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="font-semibold text-cyan-400">Elektron tezligi</span>
                  <span className="font-mono">{atomSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={50}
                  value={Math.round(atomSpeed * 10)}
                  onChange={(e) => setAtomSpeed(Number(e.target.value) / 10)}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          )}

          {activeLab === 'solar' && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="font-semibold text-indigo-400">Orbita tezligi</span>
                  <span className="font-mono">{solarSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50}
                  value={Math.round(solarSpeed * 10)}
                  onChange={(e) => setSolarSpeed(Number(e.target.value) / 10)}
                  className="w-full accent-indigo-400"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Unified Control Hub Menu (Labs, Hand Mode, Language, Theme, Settings, Profile, Help) */}
      {menuOpen && (
        <div
          className={`fixed bottom-18 right-4 z-40 w-80 max-h-[82vh] overflow-y-auto rounded-2xl border p-4 shadow-2xl backdrop-blur-xl space-y-4 ${
            isDark
              ? 'border-slate-700/80 bg-slate-900/92 text-slate-100'
              : 'border-slate-300 bg-white/95 text-slate-900'
          }`}
        >
          {/* Profile Summary + Progress */}
          <div className="border-b border-slate-700/50 pb-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">{user?.name}</p>
                  <p className="text-[10px] text-slate-400">{user?.email}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setInLab(false);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                title="Bosh sahifaga qaytish"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                <span className="text-slate-400">O‘rganildi: </span>
                <span className="font-bold text-cyan-300">{learnedParts.length} / 11</span>
              </div>
              <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                <span className="text-slate-400">Imtihon: </span>
                <span className="font-bold text-amber-300">{bestExamScore} / 5</span>
              </div>
            </div>
          </div>

          {/* 4 Labs Selector */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Laboratoriyalar
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {[
                { id: 'heart', label: 'Yurak', icon: Heart },
                { id: 'math', label: 'Matematika 3D', icon: LineChart },
                { id: 'atom', label: 'Atom', icon: Atom },
                { id: 'solar', label: 'Quyosh tizimi', icon: Orbit },
              ].map((lab) => {
                const Icon = lab.icon;
                const active = activeLab === lab.id;
                return (
                  <button
                    key={lab.id}
                    onClick={() => {
                      setActiveLab(lab.id as LabType);
                      setMenuOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 font-semibold transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                        : 'border-slate-700/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{lab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hand Control Mode */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Qo‘l Boshqaruvi
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button
                onClick={() => setControlMode('single')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                  controlMode === 'single'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                    : 'border-slate-700/60 text-slate-400'
                }`}
              >
                <Hand className="h-3.5 w-3.5" /> 1 Qo‘l
              </button>
              <button
                onClick={() => setControlMode('dual')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                  controlMode === 'dual'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700/60 text-slate-400'
                }`}
              >
                🙌 2 Qo‘l
              </button>
            </div>
          </div>

          {/* Smartboard (Doska) Mode & Camera Selector */}
          <div className="space-y-2">
            <button
              onClick={() => setBoardMode((v) => !v)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                boardMode
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                  : 'border-slate-700/60 text-slate-300 hover:border-cyan-400/50'
              }`}
            >
              <span className="flex items-center gap-2">
                <Monitor className="h-3.5 w-3.5 text-cyan-400" />
                Doska Rejimi (1.5–3m masofa)
              </span>
              <span className="text-[10px] font-bold uppercase">
                {boardMode ? 'ON' : 'OFF'}
              </span>
            </button>

            {cameras.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Kamera manbasi
                </p>
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/70 bg-slate-950/90 px-2.5 py-2 text-xs text-slate-200 outline-none focus:border-cyan-400"
                >
                  <option value="">Avto (Asosiy kamera)</option>
                  {cameras.map((cam) => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Camera & AR Settings */}
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button
              onClick={() => setCameraEnabled((v) => !v)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                cameraEnabled
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700/60 text-slate-400'
              }`}
            >
              {cameraEnabled ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}
              {cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}
            </button>
            <button
              onClick={() => setArBackground((v) => !v)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                arBackground
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-700/60 text-slate-400'
              }`}
            >
              {arBackground ? 'AR Fon: ON' : 'Studiya Foni'}
            </button>
          </div>

          {/* Language & Theme */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 rounded-xl border border-slate-700/60 p-1 text-[11px]">
              <Globe className="mx-1 h-3.5 w-3.5 text-slate-400" />
              {(['uz', 'en', 'ru'] as AppLanguage[]).map((lng) => (
                <button
                  key={lng}
                  onClick={() => setLanguage(lng)}
                  className={`rounded-lg px-2 py-1 font-bold uppercase ${
                    language === lng ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {lng}
                </button>
              ))}
            </div>

            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700/60 px-3 py-1.5 text-xs font-semibold"
            >
              {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              {isDark ? 'Light' : 'Dark'}
            </button>
          </div>

          {/* Voice & 3D Practical Exam */}
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                voiceEnabled
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-700/60 text-slate-400'
              }`}
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              Ovoz: {voiceEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => {
                setActiveLab('heart');
                setExamStep(0);
                setExamScore(0);
                setExamFeedback(null);
                setExamActive((v) => !v);
                setMenuOpen(false);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                examActive
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700/60 text-slate-300 hover:border-amber-400/50'
              }`}
            >
              <Award className="h-3.5 w-3.5 text-amber-400" />
              3D Imtihon
            </button>
          </div>

          <button
            onClick={() => {
              setHelpOpen(true);
              setMenuOpen(false);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/60 py-2 text-xs font-semibold text-slate-300 hover:border-cyan-400/50"
          >
            <HelpCircle className="h-3.5 w-3.5 text-cyan-400" />
            Qanday foydalanish? (?)
          </button>
        </div>
      )}

      {/* How-To-Use (?) Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl">
            <button
              onClick={() => setHelpOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-4 text-lg font-bold text-cyan-300">VisoLab Boshqaruv Qo‘llanmasi</h3>
            <div className="space-y-3 text-xs leading-relaxed text-slate-300">
              <div className="rounded-xl bg-slate-950 p-3">
                <p className="font-bold text-white mb-1">☝️ 1 Qo‘l Rejimi (Vision Pro uslubi):</p>
                <p>• 🤏 Chimchilab ushlab surish: 3D jismni silliq aylantirish</p>
                <p>• ✌️ Ikki barmoqni tepaga/pastga surish: Yaqinlashtirish (Zoom)</p>
                <p>• 🤟 3 ta barmoq: Yurakni qismlarga ajratish / yig‘ish</p>
                <p>• 🖐️ Barmoqni ochish: Qo‘yib yuborish (jism joyida qoladi)</p>
                <p>• ☝️ Faqat ko‘rsatkich barmoq: Qismni nishonga olib izoh chiqarish</p>
              </div>
              <div className="rounded-xl bg-slate-950 p-3">
                <p className="font-bold text-white mb-1">🙌 2 Qo‘l Rejimi:</p>
                <p>• 🤏🤏 Ikkala qo‘l bilan chimchilab uzoqlashtirish/yaqinlashtirish: Zoom + Aylantirish</p>
              </div>
            </div>
            <button
              onClick={() => setHelpOpen(false)}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:to-blue-500 active:scale-[0.99]"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
