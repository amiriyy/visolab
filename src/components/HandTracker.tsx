import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import React, { useEffect, useRef } from 'react';
import type { CameraQuality, GestureType, HandControlMode, HandState } from '../types/lab';

interface HandTrackerProps {
  enabled: boolean;
  arBackground: boolean;
  controlMode: HandControlMode;
  onHandUpdate: (state: HandState) => void;
  onStatusChange: (status: 'idle' | 'loading' | 'ready' | 'error', errorMsg?: string) => void;
  onQualityChange: (quality: CameraQuality) => void;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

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

function analyzeFrameQuality(
  vid: HTMLVideoElement,
  probeCanvas: HTMLCanvasElement
): CameraQuality {
  const ctx = probeCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { checked: true, brightness: 120, sharpness: 20, status: 'good' };

  const w = probeCanvas.width;
  const h = probeCanvas.height;
  ctx.drawImage(vid, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  let sumLum = 0;
  let edgeSum = 0;
  const count = w * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      sumLum += lum;
      if (x > 0) {
        const prevIdx = (y * w + (x - 1)) * 4;
        const prevLum =
          0.299 * data[prevIdx] + 0.587 * data[prevIdx + 1] + 0.114 * data[prevIdx + 2];
        edgeSum += Math.abs(lum - prevLum);
      }
    }
  }

  const brightness = sumLum / count;
  const sharpness = edgeSum / count;

  if (brightness < 35) {
    return {
      checked: true,
      brightness,
      sharpness,
      status: 'poor',
      reason: 'Xona juda qorong‘i — yorug‘likni yoqing yoki sichqoncha rejimiga o‘ting.',
    };
  }
  if (sharpness < 2.2) {
    return {
      checked: true,
      brightness,
      sharpness,
      status: 'poor',
      reason: 'Kamera tasviri juda xira yoki linza yopilgan.',
    };
  }

  return { checked: true, brightness, sharpness, status: 'good' };
}

export const HandTracker: React.FC<HandTrackerProps> = ({
  enabled,
  arBackground,
  controlMode,
  onHandUpdate,
  onStatusChange,
  onQualityChange,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const probeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const arBgRef = useRef(arBackground);
  arBgRef.current = arBackground;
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
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  const onQualityChangeRef = useRef(onQualityChange);
  onQualityChangeRef.current = onQualityChange;

  useEffect(() => {
    if (!enabled) {
      onStatusChangeRef.current('idle');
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
        onStatusChangeRef.current('loading');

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
          video: { width: 1280, height: 720, facingMode: 'user' },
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
        onStatusChangeRef.current('ready');

        let lastVideoTime = -1;
        let lastQualityCheck = 0;

        const drawHandSkeleton = (
          ctx: CanvasRenderingContext2D,
          lm: { x: number; y: number }[],
          strokeColor: string,
          w: number,
          h: number
        ) => {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2.5;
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
            ctx.arc((1 - p.x) * w, p.y * h, i === 8 ? 5 : 3, 0, Math.PI * 2);
            ctx.fill();
          }
        };

        const renderLoop = () => {
          if (cancelled) return;
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (vid && canvas && vid.readyState >= 2 && handLandmarker) {
            if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
              canvas.width = window.innerWidth;
              canvas.height = window.innerHeight;
            }

            const now = performance.now();
            if (now - lastQualityCheck > 2000 && probeCanvasRef.current) {
              lastQualityCheck = now;
              const q = analyzeFrameQuality(vid, probeCanvasRef.current);
              onQualityChangeRef.current(q);
            }

            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);

              if (arBgRef.current) {
                // Draw full-screen mirrored AR camera preserving aspect ratio (cover)
                const vidRatio = vid.videoWidth / (vid.videoHeight || 1);
                const canRatio = canvas.width / (canvas.height || 1);
                let drawW = canvas.width;
                let drawH = canvas.height;
                let offsetX = 0;
                let offsetY = 0;
                if (canRatio > vidRatio) {
                  drawH = canvas.width / vidRatio;
                  offsetY = (canvas.height - drawH) / 2;
                } else {
                  drawW = canvas.height * vidRatio;
                  offsetX = (canvas.width - drawW) / 2;
                }

                ctx.save();
                ctx.scale(-1, 1);
                ctx.globalAlpha = 0.42;
                ctx.drawImage(vid, -offsetX - drawW, offsetY, drawW, drawH);
                ctx.restore();
              }

              if (vid.currentTime !== lastVideoTime) {
                lastVideoTime = vid.currentTime;
                const result = handLandmarker.detectForVideo(vid, now);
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

                    ctx.strokeStyle = bothPinched ? '#fbbf24' : '#38bdf8';
                    ctx.lineWidth = 2.5;
                    ctx.setLineDash([6, 6]);
                    ctx.beginPath();
                    ctx.moveTo(p1x * canvas.width, p1y * canvas.height);
                    ctx.lineTo(p2x * canvas.width, p2y * canvas.height);
                    ctx.stroke();
                    ctx.setLineDash([]);
                  } else {
                    const rawX = 1 - lm1[9].x;
                    const rawY = lm1[9].y;
                    const rawPX = 1 - lm1[8].x;
                    const rawPY = lm1[8].y;

                    s.x += (rawX - s.x) * alpha;
                    s.y += (rawY - s.y) * alpha;
                    s.px += (rawPX - s.px) * alpha;
                    s.py += (rawPY - s.py) * alpha;
                    s.pinch += (g1.pinchDistance - s.pinch) * 0.3;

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
          onStatusChangeRef.current(
            'error',
            err instanceof Error ? err.message : 'Kameraga ulanib bo‘lmadi'
          );
          onQualityChangeRef.current({
            checked: true,
            brightness: 0,
            sharpness: 0,
            status: 'error',
            reason: 'Kamera topilmadi yoki ruxsat berilmadi.',
          });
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

  return (
    <>
      <video ref={videoRef} className="hidden" playsInline muted />
      <canvas ref={probeCanvasRef} width={64} height={48} className="hidden" />
      {enabled && (
        <canvas
          ref={canvasRef}
          className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        />
      )}
    </>
  );
};
