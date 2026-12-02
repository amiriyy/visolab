import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { Camera, CameraOff, Hand, Loader2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { GestureType, HandControlMode, HandState } from '../types/lab';

interface HandTrackerProps {
  enabled: boolean;
  onToggle: () => void;
  controlMode: HandControlMode;
  onControlModeChange: (mode: HandControlMode) => void;
  onHandUpdate: (state: HandState) => void;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const GESTURE_LABELS: Record<GestureType, { text: string; color: string }> = {
  NONE: { text: 'Qo‘l kutilmoqda', color: 'text-slate-400' },
  ROTATE: { text: '🖐️ Aylantirish', color: 'text-cyan-400' },
  PINCH: { text: '🤏 Qismlarga ajratish', color: 'text-amber-400' },
  POINT: { text: '☝️ Qismni tanlash', color: 'text-emerald-400' },
  FIST: { text: '✊ Qulflangan', color: 'text-rose-400' },
};

function dist2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function classifyGesture(landmarks: { x: number; y: number; z: number }[]): {
  gesture: GestureType;
  pinchDistance: number;
} {
  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const pinchDistance = dist2D(thumbTip, indexTip);

  const isExtended = (tipIdx: number, pipIdx: number) =>
    dist2D(landmarks[tipIdx], wrist) > dist2D(landmarks[pipIdx], wrist) * 1.12;

  const indexUp = isExtended(8, 6);
  const middleUp = isExtended(12, 10);
  const ringUp = isExtended(16, 14);
  const pinkyUp = isExtended(20, 18);
  const extendedCount = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

  if (pinchDistance < 0.065) {
    return { gesture: 'PINCH', pinchDistance };
  }
  if (extendedCount === 0) {
    return { gesture: 'FIST', pinchDistance };
  }
  if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    return { gesture: 'POINT', pinchDistance };
  }
  return { gesture: 'ROTATE', pinchDistance };
}

export const HandTracker: React.FC<HandTrackerProps> = ({
  enabled,
  onToggle,
  controlMode,
  onControlModeChange,
  onHandUpdate,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [currentGesture, setCurrentGesture] = useState<GestureType>('NONE');
  const [dualLabel, setDualLabel] = useState<string>('');

  const controlModeRef = useRef(controlMode);
  controlModeRef.current = controlMode;

  const smoothRef = useRef({
    x: 0.5,
    y: 0.5,
    px: 0.5,
    py: 0.5,
    pinch: 0.15,
    twoDist: 0.35,
  });
  const onHandUpdateRef = useRef(onHandUpdate);
  onHandUpdateRef.current = onHandUpdate;

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      setCurrentGesture('NONE');
      setDualLabel('');
      onHandUpdateRef.current({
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
      });
      return;
    }

    let cancelled = false;
    let animationId = 0;
    let stream: MediaStream | null = null;
    let handLandmarker: HandLandmarker | null = null;

    async function setup() {
      try {
        setStatus('loading');
        setErrorMsg('');

        const vision = await FilesetResolver.forVisionTasks('/wasm');
        if (cancelled) return;

        handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/models/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });

        if (cancelled) {
          handLandmarker.close();
          return;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          handLandmarker.close();
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setStatus('ready');

        let lastVideoTime = -1;

        const drawHandSkeleton = (
          ctx: CanvasRenderingContext2D,
          lm: { x: number; y: number }[],
          strokeColor: string,
          w: number,
          h: number
        ) => {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2;
          for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
            const a = lm[startIdx];
            const b = lm[endIdx];
            ctx.beginPath();
            ctx.moveTo((1 - a.x) * w, a.y * h);
            ctx.lineTo((1 - b.x) * w, b.y * h);
            ctx.stroke();
          }
          for (let i = 0; i < lm.length; i++) {
            const p = lm[i];
            ctx.fillStyle = i === 8 || i === 4 ? '#ffffff' : strokeColor;
            ctx.beginPath();
            ctx.arc((1 - p.x) * w, p.y * h, i === 8 ? 3.5 : 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        };

        const renderLoop = () => {
          if (cancelled) return;
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (vid && canvas && vid.readyState >= 2 && handLandmarker) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.save();
              ctx.scale(-1, 1);
              ctx.drawImage(vid, -canvas.width, 0, canvas.width, canvas.height);
              ctx.restore();

              if (vid.currentTime !== lastVideoTime) {
                lastVideoTime = vid.currentTime;
                const result = handLandmarker.detectForVideo(vid, performance.now());
                const hands = result.landmarks ?? [];
                const isDualMode = controlModeRef.current === 'dual';
                const activeHands = isDualMode ? hands.slice(0, 2) : hands.slice(0, 1);

                if (activeHands.length > 0) {
                  const lm1 = activeHands[0];
                  const g1 = classifyGesture(lm1);
                  const alpha = 0.28;
                  const s = smoothRef.current;

                  if (isDualMode && activeHands.length === 2) {
                    const lm2 = activeHands[1];
                    const g2 = classifyGesture(lm2);

                    const p1x = 1 - lm1[9].x;
                    const p1y = lm1[9].y;
                    const p2x = 1 - lm2[9].x;
                    const p2y = lm2[9].y;

                    const midX = (p1x + p2x) / 2;
                    const midY = (p1y + p2y) / 2;
                    const rawTwoDist = Math.hypot(p1x - p2x, p1y - p2y);
                    const bothPinched = g1.gesture === 'PINCH' && g2.gesture === 'PINCH';

                    s.x += (midX - s.x) * alpha;
                    s.y += (midY - s.y) * alpha;
                    s.twoDist += (rawTwoDist - s.twoDist) * 0.3;

                    setCurrentGesture(bothPinched ? 'PINCH' : 'ROTATE');
                    setDualLabel(
                      bothPinched ? '🤏🤏 Ikki qo‘l: Ajratish' : '🙌 Ikki qo‘l: Zoom & Aylantirish'
                    );

                    onHandUpdateRef.current({
                      detected: true,
                      handCount: 2,
                      gesture: bothPinched ? 'PINCH' : 'ROTATE',
                      x: s.x,
                      y: s.y,
                      pinchDistance: Math.min(g1.pinchDistance, g2.pinchDistance),
                      pointerX: s.px,
                      pointerY: s.py,
                      twoHandDistance: s.twoDist,
                      twoHandBothPinched: bothPinched,
                      confidence: 0.95,
                    });

                    drawHandSkeleton(
                      ctx,
                      lm1,
                      bothPinched ? '#fbbf24' : '#22d3ee',
                      canvas.width,
                      canvas.height
                    );
                    drawHandSkeleton(
                      ctx,
                      lm2,
                      bothPinched ? '#fbbf24' : '#34d399',
                      canvas.width,
                      canvas.height
                    );

                    // Draw energy bridge between two palms
                    ctx.strokeStyle = bothPinched ? '#fbbf24' : '#38bdf8';
                    ctx.lineWidth = 2;
                    ctx.setLineDash([4, 4]);
                    ctx.beginPath();
                    ctx.moveTo(p1x * canvas.width, p1y * canvas.height);
                    ctx.lineTo(p2x * canvas.width, p2y * canvas.height);
                    ctx.stroke();
                    ctx.setLineDash([]);
                  } else {
                    // Single hand tracking
                    const rawX = 1 - lm1[9].x;
                    const rawY = lm1[9].y;
                    const rawPX = 1 - lm1[8].x;
                    const rawPY = lm1[8].y;

                    s.x += (rawX - s.x) * alpha;
                    s.y += (rawY - s.y) * alpha;
                    s.px += (rawPX - s.px) * alpha;
                    s.py += (rawPY - s.py) * alpha;
                    s.pinch += (g1.pinchDistance - s.pinch) * 0.3;

                    setCurrentGesture(g1.gesture);
                    setDualLabel(isDualMode ? '2-qo‘lni ko‘rsating (yoki 1 qo‘l)' : '');

                    onHandUpdateRef.current({
                      detected: true,
                      handCount: 1,
                      gesture: g1.gesture,
                      x: s.x,
                      y: s.y,
                      pinchDistance: s.pinch,
                      pointerX: s.px,
                      pointerY: s.py,
                      twoHandDistance: s.twoDist,
                      twoHandBothPinched: false,
                      confidence: result.handedness?.[0]?.[0]?.score ?? 0.9,
                    });

                    const color =
                      g1.gesture === 'PINCH'
                        ? '#fbbf24'
                        : g1.gesture === 'POINT'
                          ? '#34d399'
                          : g1.gesture === 'FIST'
                            ? '#fb7185'
                            : '#22d3ee';
                    drawHandSkeleton(ctx, lm1, color, canvas.width, canvas.height);
                  }
                } else {
                  setCurrentGesture('NONE');
                  setDualLabel('');
                  onHandUpdateRef.current({
                    detected: false,
                    handCount: 0,
                    gesture: 'NONE',
                    x: smoothRef.current.x,
                    y: smoothRef.current.y,
                    pinchDistance: smoothRef.current.pinch,
                    pointerX: smoothRef.current.px,
                    pointerY: smoothRef.current.py,
                    twoHandDistance: smoothRef.current.twoDist,
                    twoHandBothPinched: false,
                    confidence: 0,
                  });
                }
              }
            }
          }
          animationId = requestAnimationFrame(renderLoop);
        };

        animationId = requestAnimationFrame(renderLoop);
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Kameraga ulanib bo‘lmadi. Sichqoncha rejimi faol.'
          );
        }
      }
    }

    setup();

    return () => {
      cancelled = true;
      if (animationId) cancelAnimationFrame(animationId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (handLandmarker) handLandmarker.close();
    };
  }, [enabled]);

  const badge = GESTURE_LABELS[currentGesture];

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/85 p-2.5 shadow-2xl backdrop-blur-xl w-68">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
          <Hand className="h-3.5 w-3.5 text-cyan-400" />
          <span>AI Qo‘l Kuzatuvi</span>
        </div>
        <button
          onClick={onToggle}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
            enabled
              ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              : 'bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30'
          }`}
        >
          {enabled ? (
            <>
              <CameraOff className="h-3 w-3" /> O‘chirish
            </>
          ) : (
            <>
              <Camera className="h-3 w-3" /> Yoqish
            </>
          )}
        </button>
      </div>

      {/* 1-Hand vs 2-Hand Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1">
        <button
          onClick={() => onControlModeChange('single')}
          className={`rounded-lg py-1 text-[11px] font-semibold transition ${
            controlMode === 'single'
              ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          ☝️ 1 Qo‘l Rejimi
        </button>
        <button
          onClick={() => onControlModeChange('dual')}
          className={`rounded-lg py-1 text-[11px] font-semibold transition ${
            controlMode === 'dual'
              ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          🙌 2 Qo‘l Rejimi
        </button>
      </div>

      {enabled ? (
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 aspect-[4/3]">
          <video ref={videoRef} className="hidden" playsInline muted />
          <canvas ref={canvasRef} width={256} height={192} className="h-full w-full object-cover" />

          {status === 'loading' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 text-xs text-cyan-300">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>AI model yuklanmoqda...</span>
            </div>
          )}

          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-950/95 p-3 text-center text-[11px] text-rose-300">
              <span>Kamera topilmadi yoki ruxsat berilmadi</span>
              <span className="text-slate-400 text-[10px]">{errorMsg}</span>
            </div>
          )}

          {status === 'ready' && (
            <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between rounded-lg bg-slate-950/80 px-2 py-1 text-[11px] backdrop-blur">
              <span className={`font-medium truncate ${dualLabel ? 'text-amber-300' : badge.color}`}>
                {dualLabel || badge.text}
              </span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 py-5 px-3 text-center">
          <p className="text-xs text-slate-400">Kamera o‘chirilgan</p>
          <p className="text-[11px] text-slate-500">Sichqoncha bilan boshqarishingiz mumkin</p>
        </div>
      )}
    </div>
  );
};
