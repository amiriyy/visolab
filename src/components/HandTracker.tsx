import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { Camera, CameraOff, Hand, Loader2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { GestureType, HandState } from '../types/lab';

interface HandTrackerProps {
  enabled: boolean;
  onToggle: () => void;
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

  // Pinch: thumb & index close together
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
  onHandUpdate,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [currentGesture, setCurrentGesture] = useState<GestureType>('NONE');

  const smoothRef = useRef({ x: 0.5, y: 0.5, px: 0.5, py: 0.5, pinch: 0.15 });
  const onHandUpdateRef = useRef(onHandUpdate);
  onHandUpdateRef.current = onHandUpdate;

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      setCurrentGesture('NONE');
      onHandUpdateRef.current({
        detected: false,
        gesture: 'NONE',
        x: 0.5,
        y: 0.5,
        pinchDistance: 0.15,
        pointerX: 0.5,
        pointerY: 0.5,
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
          numHands: 1,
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

                if (result.landmarks && result.landmarks.length > 0) {
                  const lm = result.landmarks[0];
                  const { gesture, pinchDistance } = classifyGesture(lm);

                  // Palm center (landmark 9) & index tip (landmark 8), mirrored X
                  const rawX = 1 - lm[9].x;
                  const rawY = lm[9].y;
                  const rawPX = 1 - lm[8].x;
                  const rawPY = lm[8].y;

                  const alpha = 0.28;
                  const s = smoothRef.current;
                  s.x += (rawX - s.x) * alpha;
                  s.y += (rawY - s.y) * alpha;
                  s.px += (rawPX - s.px) * alpha;
                  s.py += (rawPY - s.py) * alpha;
                  s.pinch += (pinchDistance - s.pinch) * 0.3;

                  setCurrentGesture(gesture);
                  onHandUpdateRef.current({
                    detected: true,
                    gesture,
                    x: s.x,
                    y: s.y,
                    pinchDistance: s.pinch,
                    pointerX: s.px,
                    pointerY: s.py,
                    confidence: result.handedness?.[0]?.[0]?.score ?? 0.9,
                  });

                  // Draw neon skeleton on mirrored canvas
                  ctx.strokeStyle =
                    gesture === 'PINCH'
                      ? '#fbbf24'
                      : gesture === 'POINT'
                        ? '#34d399'
                        : gesture === 'FIST'
                          ? '#fb7185'
                          : '#22d3ee';
                  ctx.lineWidth = 2;

                  for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
                    const a = lm[startIdx];
                    const b = lm[endIdx];
                    ctx.beginPath();
                    ctx.moveTo((1 - a.x) * canvas.width, a.y * canvas.height);
                    ctx.lineTo((1 - b.x) * canvas.width, b.y * canvas.height);
                    ctx.stroke();
                  }

                  for (let i = 0; i < lm.length; i++) {
                    const p = lm[i];
                    ctx.fillStyle = i === 8 || i === 4 ? '#ffffff' : '#06b6d4';
                    ctx.beginPath();
                    ctx.arc((1 - p.x) * canvas.width, p.y * canvas.height, i === 8 ? 4 : 2.5, 0, Math.PI * 2);
                    ctx.fill();
                  }
                } else {
                  setCurrentGesture('NONE');
                  onHandUpdateRef.current({
                    detected: false,
                    gesture: 'NONE',
                    x: smoothRef.current.x,
                    y: smoothRef.current.y,
                    pinchDistance: smoothRef.current.pinch,
                    pointerX: smoothRef.current.px,
                    pointerY: smoothRef.current.py,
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
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/85 p-2.5 shadow-2xl backdrop-blur-xl w-64">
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

      {enabled ? (
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 aspect-[4/3]">
          <video ref={videoRef} className="hidden" playsInline muted />
          <canvas ref={canvasRef} width={240} height={180} className="h-full w-full object-cover" />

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
              <span className={`font-medium ${badge.color}`}>{badge.text}</span>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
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
