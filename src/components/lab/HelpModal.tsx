import { CheckCircle2, Circle, Hand, Keyboard, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { UiStrings } from '../../i18n/translations';
import type { HandState } from '../../types/lab';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  cameraEnabled: boolean;
  handBadge: {
    detected: boolean;
    gesture: HandState['gesture'];
  };
  t: UiStrings;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  open,
  onClose,
  cameraEnabled,
  handBadge,
  t,
}) => {
  const [verified, setVerified] = useState({
    pinch: false,
    fist: false,
    zoom: false,
    point: false,
  });

  useEffect(() => {
    if (!open || !handBadge.detected) return;
    if (handBadge.gesture === 'PINCH') {
      setVerified((v) => (v.pinch ? v : { ...v, pinch: true }));
    } else if (handBadge.gesture === 'FIST') {
      setVerified((v) => (v.fist ? v : { ...v, fist: true }));
    } else if (handBadge.gesture === 'ZOOM') {
      setVerified((v) => (v.zoom ? v : { ...v, zoom: true }));
    } else if (handBadge.gesture === 'POINT') {
      setVerified((v) => (v.point ? v : { ...v, point: true }));
    }
  }, [open, handBadge.detected, handBadge.gesture]);

  if (!open) return null;

  const steps = [
    {
      key: 'pinch',
      title: '🤏 Chimchilash (PINCH) — Aylantirish',
      desc: 'Bosh va ko‘rsatkich barmoqni birlashtirib suring',
      done: verified.pinch,
    },
    {
      key: 'fist',
      title: '👍 Bosh barmoq bilan musht — Surish (Pan)',
      desc: '4 ta barmoqni bukib, bosh barmoqni chiqargan holda siljiting',
      done: verified.fist,
    },
    {
      key: 'zoom',
      title: '✌️ 2 ta barmoq (ZOOM) — Yaqinlashtirish',
      desc: '2 barmoqni ko‘rsatib, tepaga yoki pastga harakatlantiring',
      done: verified.zoom,
    },
    {
      key: 'point',
      title: '☝️ Ko‘rsatkich (POINT) — Qismni tanlash',
      desc: 'Faqat ko‘rsatkich barmoq bilan organ qismiga ishora qiling',
      done: verified.point,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.helpTitle}
        className="relative w-full max-w-lg rounded-3xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 pr-8">
          <Hand className="h-5 w-5 text-cyan-400" />
          <h3 className="font-display text-lg font-bold text-cyan-300">{t.helpTitle}</h3>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {cameraEnabled
            ? 'Kameraga qarab quyidagi ishoralarni sinab ko‘ring — tizim jonli tasdiqlaydi:'
            : 'Kamera o‘chiq: sichqoncha yoki sensorli ekran (1 barmoq — aylantirish, 2 barmoq — zoom/surish) ishlaydi.'}
        </p>

        {/* Live Interactive Gesture Checklist */}
        <div className="mt-4 divide-y divide-slate-800 border-y border-slate-800">
          {steps.map((st) => (
            <div key={st.key} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="text-xs font-bold text-white">{st.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{st.desc}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold">
                {st.done ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-400">Bajarildi</span>
                  </>
                ) : (
                  <>
                    <Circle className="h-4 w-4 text-slate-600" />
                    <span className="text-slate-500">Kutilmoqda</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          • 🤟 <strong className="text-slate-200">3 ta barmoq:</strong> Organ qismlarini ajratish / yig‘ish &nbsp;•&nbsp; 🙌 <strong className="text-slate-200">2 Qo‘l:</strong> Ikkala qo‘lda chimchilab Zoom
        </p>

        {/* Keyboard & Board Shortcuts */}
        <div className="mt-3 rounded-xl bg-slate-950 p-3 text-[11px] text-slate-300">
          <div className="mb-1.5 flex items-center gap-1.5 font-bold text-white">
            <Keyboard className="h-3.5 w-3.5 text-cyan-400" />
            <span>Tezkor tugmalar</span>
          </div>
          <p className="font-mono text-[10px] text-slate-400">
            R — Tiklash &nbsp;|&nbsp; H — Panelni yashirish (Zen) &nbsp;|&nbsp; Esc — Yopish
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:to-blue-500 active:scale-[0.99]"
        >
          {t.gotIt}
        </button>
      </div>
    </div>
  );
};
