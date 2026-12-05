import { X } from 'lucide-react';
import React from 'react';
import type { UiStrings } from '../../i18n/translations';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  t: UiStrings;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose, t }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
        <h3 className="mb-4 text-lg font-bold text-cyan-300">{t.helpTitle}</h3>
        <div className="space-y-3 text-xs leading-relaxed text-slate-300">
          <div className="rounded-xl bg-slate-950 p-3">
            <p className="mb-1 font-bold text-white">☝️ 1 Qo‘l Rejimi (Vision Pro uslubi):</p>
            <p>• 🤏 Chimchilab ushlab surish: 3D jismni silliq aylantirish</p>
            <p>• 👍 4 barmoqni bukib, bosh barmoqni chiqarish: Tepaga/pastga siljitish (Pan)</p>
            <p>• ✌️ Ikki barmoqni tepaga/pastga surish: Yaqinlashtirish (Zoom)</p>
            <p>• 🤟 3 ta barmoq: Organlarni qismlarga ajratish / yig‘ish</p>
            <p>• 🖐️ Barmoqni ochish: Qo‘yib yuborish (jism inersiya bilan to‘xtaydi)</p>
            <p>• ☝️ Faqat ko‘rsatkich barmoq: Qismni nishonga olib izoh chiqarish</p>
          </div>
          <div className="rounded-xl bg-slate-950 p-3">
            <p className="mb-1 font-bold text-white">🙌 2 Qo‘l Rejimi:</p>
            <p>• 🤏🤏 Ikkala qo‘l bilan chimchilab uzoqlashtirish/yaqinlashtirish: Zoom + Aylantirish</p>
          </div>
          <div className="rounded-xl bg-slate-950 p-3">
            <p className="mb-1 font-bold text-white">🖥️ Elektron Doska / Sichqoncha:</p>
            <p>• 1 barmoq bilan surish: Aylantirish • 2 barmoq: Zoom • R: Tiklash • Esc: Yopish</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:to-blue-500 active:scale-[0.99]"
        >
          {t.gotIt}
        </button>
      </div>
    </div>
  );
};
