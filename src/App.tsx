import { Atom, Heart, Orbit, RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useState } from 'react';
import { HandTracker } from './components/HandTracker';
import { HeartScene } from './components/HeartScene';
import { InfoPanel } from './components/InfoPanel';
import type { HandControlMode, HandState } from './types/lab';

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
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [controlMode, setControlMode] = useState<HandControlMode>('single');
  const [handState, setHandState] = useState<HandState>(INITIAL_HAND);
  const [bpm, setBpm] = useState(72);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [showBloodFlow, setShowBloodFlow] = useState(true);
  const [selectedPartId, setSelectedPartId] = useState<string | null>('left-ventricle');
  const [resetSignal, setResetSignal] = useState(0);

  const handleHandUpdate = useCallback((state: HandState) => {
    setHandState(state);
  }, []);

  const handleReset = () => {
    setExplodeAmount(0);
    setBpm(72);
    setResetSignal((n) => n + 1);
  };

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Ambient Radial Glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_45%_45%,rgba(14,165,233,0.12),transparent_55%),radial-gradient(circle_at_70%_30%,rgba(244,63,94,0.08),transparent_45%)]" />

      {/* Top Navigation HUD */}
      <header className="relative z-20 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/75 px-5 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/20">
            <Sparkles className="h-5 w-5 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-tight text-white">VisoLab</h1>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                EdTech 3D Lab
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Havoda qo‘l harakati bilan boshqariladigan virtual laboratoriya
            </p>
          </div>
        </div>

        {/* Lab Module Switcher */}
        <nav className="hidden items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1 md:flex">
          <button className="flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 border border-rose-500/30">
            <Heart className="h-3.5 w-3.5" />
            Anatomiya: Yurak
          </button>
          <button
            disabled
            title="2-bosqichda qo‘shiladi"
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 cursor-not-allowed"
          >
            <Atom className="h-3.5 w-3.5" />
            Fizika: Atom
          </button>
          <button
            disabled
            title="3-bosqichda qo‘shiladi"
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 cursor-not-allowed"
          >
            <Orbit className="h-3.5 w-3.5" />
            Astronomiya: Quyosh tizimi
          </button>
        </nav>

        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Tiklash
        </button>
      </header>

      {/* Main 3D Workspace */}
      <main className="relative flex-1 overflow-hidden">
        <HeartScene
          handState={handState}
          bpm={bpm}
          explodeAmount={explodeAmount}
          onExplodeChange={setExplodeAmount}
          showBloodFlow={showBloodFlow}
          selectedPartId={selectedPartId}
          onSelectPart={setSelectedPartId}
          resetSignal={resetSignal}
        />

        {/* Overlay HUD: Left Bottom Camera & Gesture Guide */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex flex-col gap-2.5">
          <HandTracker
            enabled={cameraEnabled}
            onToggle={() => setCameraEnabled((v) => !v)}
            controlMode={controlMode}
            onControlModeChange={setControlMode}
            onHandUpdate={handleHandUpdate}
          />

          <div className="pointer-events-auto hidden sm:flex items-center gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/80 px-3 py-2 text-[11px] text-slate-300 backdrop-blur-xl">
            {controlMode === 'single' ? (
              <>
                <span>🖐️ Aylantirish</span>
                <span className="text-slate-600">•</span>
                <span>🤏 Ajratish</span>
                <span className="text-slate-600">•</span>
                <span>☝️ Tanlash</span>
                <span className="text-slate-600">•</span>
                <span>✊ Qulflash</span>
              </>
            ) : (
              <>
                <span>🙌 Ochish/Yopish: Zoom</span>
                <span className="text-slate-600">•</span>
                <span>🤏🤏 Tortish: Qismlarga ajratish</span>
              </>
            )}
          </div>
        </div>

        {/* Overlay HUD: Right Info & Controls Panel */}
        <div className="pointer-events-none absolute bottom-4 right-4 top-4 z-20 flex items-stretch">
          <InfoPanel
            selectedPartId={selectedPartId}
            onSelectPart={setSelectedPartId}
            bpm={bpm}
            onBpmChange={setBpm}
            explodeAmount={explodeAmount}
            onExplodeChange={setExplodeAmount}
            showBloodFlow={showBloodFlow}
            onToggleBloodFlow={() => setShowBloodFlow((v) => !v)}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
