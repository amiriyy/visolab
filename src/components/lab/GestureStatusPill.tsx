import React from 'react';
import type { UiStrings } from '../../i18n/translations';
import type { HandControlMode, HandState } from '../../types/lab';

interface GestureStatusPillProps {
  cameraEnabled: boolean;
  camStatus: 'idle' | 'loading' | 'ready' | 'error';
  controlMode: HandControlMode;
  handBadge: {
    detected: boolean;
    handCount: number;
    gesture: HandState['gesture'];
    twoHandBothPinched: boolean;
  };
  t: UiStrings;
}

export const GestureStatusPill: React.FC<GestureStatusPillProps> = ({
  cameraEnabled,
  camStatus,
  controlMode,
  handBadge,
  t,
}) => {
  const label = !cameraEnabled
    ? t.mouseMode
    : camStatus === 'loading'
      ? t.aiLoading
      : handBadge.detected
        ? handBadge.handCount === 2
          ? handBadge.twoHandBothPinched
            ? t.twoHandActive
            : t.twoHandPrompt
          : handBadge.gesture === 'PINCH'
            ? t.pinchRotate
            : handBadge.gesture === 'ZOOM'
              ? t.zoomHint
              : handBadge.gesture === 'FIST'
                ? t.fistPanHint
                : handBadge.gesture === 'EXPLODE'
                ? t.explodeHint
                : handBadge.gesture === 'POINT'
                  ? t.pointHint
                  : t.freeHint
        : controlMode === 'dual'
          ? t.showTwoHands
          : t.showHand;

  return (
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
      <span>{label}</span>
    </div>
  );
};
