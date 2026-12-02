import { Activity, BookOpen, CheckCircle2, Droplets, HelpCircle, Layers, XCircle } from 'lucide-react';
import React, { useState } from 'react';
import { HEART_PARTS, HEART_QUIZ } from '../data/heartData';

interface InfoPanelProps {
  selectedPartId: string | null;
  onSelectPart: (id: string) => void;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  explodeAmount: number;
  onExplodeChange: (val: number) => void;
  showBloodFlow: boolean;
  onToggleBloodFlow: () => void;
}

export const InfoPanel: React.FC<InfoPanelProps> = ({
  selectedPartId,
  onSelectPart,
  bpm,
  onBpmChange,
  explodeAmount,
  onExplodeChange,
  showBloodFlow,
  onToggleBloodFlow,
}) => {
  const [tab, setTab] = useState<'info' | 'quiz'>('info');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const selectedPart = selectedPartId
    ? (HEART_PARTS[selectedPartId] ?? HEART_PARTS['left-ventricle'])
    : HEART_PARTS['left-ventricle'];
  const question = HEART_QUIZ[quizIndex];

  const handleAnswer = (idx: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(idx);
    if (idx === question.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const nextQuestion = () => {
    setSelectedAnswer(null);
    setQuizIndex((i) => (i + 1) % HEART_QUIZ.length);
  };

  return (
    <aside className="pointer-events-auto flex h-full w-80 flex-col gap-3 overflow-y-auto rounded-2xl border border-slate-700/70 bg-slate-900/85 p-4 shadow-2xl backdrop-blur-xl sm:w-96">
      {/* Live Physiology Controls */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-400">
            <Activity className="h-4 w-4 animate-pulse" />
            Yurak urishi (BPM)
          </span>
          <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-xs font-bold text-rose-300">
            {bpm} BPM
          </span>
        </div>
        <input
          type="range"
          min={40}
          max={160}
          value={bpm}
          onChange={(e) => onBpmChange(Number(e.target.value))}
          className="w-full accent-rose-500 cursor-pointer"
        />

        <div className="flex items-center justify-between pt-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
            <Layers className="h-4 w-4" />
            Qismlarga ajratish
          </span>
          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
            {Math.round(explodeAmount * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(explodeAmount * 100)}
          onChange={(e) => onExplodeChange(Number(e.target.value) / 100)}
          className="w-full accent-amber-400 cursor-pointer"
        />

        <button
          onClick={onToggleBloodFlow}
          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition ${
            showBloodFlow
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-700 bg-slate-900 text-slate-400'
          }`}
        >
          <span className="flex items-center gap-2">
            <Droplets className="h-3.5 w-3.5 text-cyan-400" />
            Qon aylanish oqimi (Arterial / Venoz)
          </span>
          <span className="font-mono text-[11px]">{showBloodFlow ? 'YOQILGAN' : 'O‘CHIQ'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/70 p-1">
        <button
          onClick={() => setTab('info')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'info' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Anatomiya
        </button>
        <button
          onClick={() => setTab('quiz')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'quiz' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
          Mini-Test ({score})
        </button>
      </div>

      {tab === 'info' ? (
        <div className="flex flex-col gap-3">
          {/* Quick part selector */}
          <div className="flex flex-wrap gap-1.5">
            {Object.values(HEART_PARTS).map((part) => {
              const active = selectedPart.id === part.id;
              return (
                <button
                  key={part.id}
                  onClick={() => onSelectPart(part.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition border ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {part.nameUz}
                </button>
              );
            })}
          </div>

          {/* Selected Part Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">{selectedPart.nameUz}</h3>
                <p className="text-xs italic text-cyan-400">{selectedPart.nameLatin}</p>
              </div>
              <span
                className="mt-1 h-3 w-3 shrink-0 rounded-full ring-2 ring-white/20"
                style={{ backgroundColor: selectedPart.colorHex }}
              />
            </div>

            <p className="text-xs leading-relaxed text-slate-200">{selectedPart.summary}</p>

            <div className="rounded-lg bg-slate-900/90 p-2.5 text-xs leading-relaxed text-slate-300">
              <span className="font-semibold text-cyan-300">Vazifasi: </span>
              {selectedPart.functionDetails}
            </div>

            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5 text-xs leading-relaxed text-amber-200">
              <span className="font-semibold">💡 Qiziqarli fakt: </span>
              {selectedPart.fact}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Savol {quizIndex + 1} / {HEART_QUIZ.length}
            </span>
            <span className="text-emerald-400 font-semibold">Ball: {score}</span>
          </div>

          <p className="text-sm font-semibold leading-snug text-white">{question.question}</p>

          <div className="space-y-2">
            {question.options.map((opt, idx) => {
              const isCorrect = idx === question.correctIndex;
              const isPicked = selectedAnswer === idx;
              let btnClass =
                'border-slate-800 bg-slate-900/80 text-slate-200 hover:border-cyan-500/50';
              if (selectedAnswer !== null) {
                if (isCorrect) btnClass = 'border-emerald-500 bg-emerald-500/20 text-emerald-200';
                else if (isPicked) btnClass = 'border-rose-500 bg-rose-500/20 text-rose-200';
                else btnClass = 'border-slate-800 bg-slate-900/40 text-slate-500';
              }
              return (
                <button
                  key={opt}
                  onClick={() => handleAnswer(idx)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${btnClass}`}
                >
                  <span>{opt}</span>
                  {selectedAnswer !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  )}
                  {selectedAnswer !== null && isPicked && !isCorrect && (
                    <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedAnswer !== null && (
            <div className="space-y-2 pt-1">
              <p className="rounded-lg bg-slate-900 p-2.5 text-xs text-slate-300">
                {question.explanation}
              </p>
              <button
                onClick={nextQuestion}
                className="w-full rounded-lg bg-cyan-500 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
              >
                Keyingi savol →
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
