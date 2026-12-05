import { Award, CheckCircle2, X, XCircle } from 'lucide-react';
import React from 'react';
import type { UiStrings } from '../../i18n/translations';

interface ExamBannerProps {
  step: number;
  total: number;
  score: number;
  targetName: string;
  feedback: 'correct' | 'wrong' | null;
  onClose: () => void;
  t: UiStrings;
}

export const ExamBanner: React.FC<ExamBannerProps> = ({
  step,
  total,
  score,
  targetName,
  feedback,
  onClose,
  t,
}) => (
  <div className="fixed left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-cyan-400/40 bg-slate-950/90 px-4 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-xl">
    <Award className="h-5 w-5 shrink-0 text-amber-400" />
    <div>
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
        <span>{t.examTitle}</span>
        <span>•</span>
        <span>
          {step + 1} / {total}
        </span>
        <span>•</span>
        <span className="text-emerald-400">
          {t.scoreLabel}: {score}
        </span>
      </div>
      <p className="mt-0.5 font-semibold">
        {t.findLabel}: <span className="text-amber-300">{targetName}</span>
      </p>
    </div>
    {feedback === 'correct' && <CheckCircle2 className="h-5 w-5 animate-bounce text-emerald-400" />}
    {feedback === 'wrong' && <XCircle className="h-5 w-5 animate-pulse text-rose-400" />}
    <button onClick={onClose} className="ml-1 rounded-lg p-1 text-slate-400 hover:text-white">
      <X className="h-4 w-4" />
    </button>
  </div>
);
