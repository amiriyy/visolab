import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import React, { useEffect, useRef } from 'react';
import type { CameraQuality, GestureType, HandControlMode, HandState } from '../types/lab';

interface HandTrackerProps {
  enabled: boolean;
  arBackground: boolean;
  controlMode: HandControlMode;
  boardMode?: boolean;
  selectedDeviceId?: string;
  onHandUpdate: (state: HandState) => void;
  onStatusChange: (status: 'idle' | 'loading' | 'ready' | 'error', errorMsg?: string) => void;
  onQualityChange: (quality: CameraQuality) => void;
  onCamerasDetected?: (devices: { deviceId: string; label: string }[]) => void;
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

/**
 * Scale-invariant gesture classifier with pinch hysteresis.
 * - PINCH (Grab): thumb + index tip distance relative to palm size
 * - POINT: only index finger extended
 * - NONE: open palm / idle (clutch released)
 */
function classifyGesture(
  landmarks: { x: number; y: number; z: number }[],
  wasPinching: boolean
): { gesture: GestureType; pinchRatio: number } {
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];

  const palmSize = Math.max(dist2D(wrist, middleMcp), 0.05);
  const pinchRatio = dist2D(thumbTip, indexTip) / palmSize;

  // Hysteresis prevents flickering at the pinch boundary
  const pinchThreshold = wasPinching ? 0.56 : 0.42;
  if (pinchRatio < pinchThreshold) {
    return { gesture: 'PINCH', pinchRatio };
  }

  const indexDist = dist2D(landmarks[8], wrist);
  const indexPipDist = dist2D(landmarks[6], wrist);
  const middleDist = dist2D(landmarks[12], wrist);
  const middlePipDist = dist2D(landmarks[10], wrist);
  const ringDist = dist2D(landmarks[16], wrist);
  const ringPipDist = dist2D(landmarks[14], wrist);
  const pinkyDist = dist2D(landmarks[20], wrist);
  const pinkyPipDist = dist2D(landmarks[18], wrist);

  const pinkyCurled = pinkyDist < pinkyPipDist * 1.08;

  // 3 fingers (Index + Middle + Ring extended, Pinky explicitly curled) -> Explode / Split Heart!
  if (
    pinchRatio > 0.55 &&
    pinkyCurled &&
    indexDist > indexPipDist * 1.2 &&
    middleDist > middlePipDist * 1.2 &&
    ringDist > ringPipDist * 1.2 &&
    middleDist > pinkyDist * 1.25
  ) {
    return { gesture: 'EXPLODE', pinchRatio };
  }

  // Peace / V-sign (✌️): Index + Middle extended, Ring + Pinky curled -> 1-Hand Zoom!
  if (
    pinchRatio > 0.52 &&
    indexDist > indexPipDist * 1.12 &&
    middleDist > middlePipDist * 1.12 &&
    indexDist > ringDist * 1.18 &&
    middleDist > ringDist * 1.15 &&
    indexDist > pinkyDist * 1.15
  ) {
    return { gesture: 'ZOOM', pinchRatio };
  }

  // Point (☝️): Only Index extended
  if (
    pinchRatio > 0.52 &&
    indexDist > indexPipDist * 1.12 &&
    indexDist > middleDist * 1.16 &&
    indexDist > ringDist * 1.16 &&
    indexDist > pinkyDist * 1.12
  ) {
    return { gesture: 'POINT', pinchRatio };
  }

  return { gesture: 'NONE', pinchRatio };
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
  boardMode = false,
  selectedDeviceId,
  onHandUpdate,
  onStatusChange,
  onQualityChange,
  onCamerasDetected,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const probeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const arBgRef = useRef(arBackground);
  const controlModeRef = useRef(controlMode);
  const onHandUpdateRef = useRef(onHandUpdate);
  const onStatusChangeRef = useRef(onStatusChange);
  const onQualityChangeRef = useRef(onQualityChange);
  const onCamerasDetectedRef = useRef(onCamerasDetected);

  useEffect(() => {
    arBgRef.current = arBackground;
    controlModeRef.current = controlMode;
    onHandUpdateRef.current = onHandUpdate;
    onStatusChangeRef.current = onStatusChange;
    onQualityChangeRef.current = onQualityChange;
    onCamerasDetectedRef.current = onCamerasDetected;
  }, [arBackground, controlMode, onHandUpdate, onStatusChange, onQualityChange, onCamerasDetected]);

  const smoothRef = useRef({
    x: 0.5,
    y: 0.5,
    px: 0.5,
    py: 0.5,
    pinch: 0.5,
    twoDist: 0.35,
  });

  // Gesture debounce state
  const debounceRef = useRef<{
    g1: GestureType;
    g1Pending: GestureType;
    g1Count: number;
    g2: GestureType;
    g2Pending: GestureType;
    g2Count: number;
  }>({
    g1: 'NONE',
    g1Pending: 'NONE',
    g1Count: 0,
    g2: 'NONE',
    g2Pending: 'NONE',
    g2Count: 0,
  });

  useEffect(() => {
    if (!enabled) {
      onStatusChangeRef.current('idle');
      onHandUpdateRef.current({
        detected: false,
        handCount: 0,
        gesture: 'NONE',
        x: 0.5,
        y: 0.5,
        pinchDistance: 0.5,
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

        const base = import.meta.env.BASE_URL;
        const vision = await FilesetResolver.forVisionTasks(`${base}wasm`);
        if (cancelled) return;

        const confidence = boardMode ? 0.42 : 0.6;
        const createLandmarker = async (delegate: 'GPU' | 'CPU') =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: `${base}models/hand_landmarker.task`,
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: confidence,
            minHandPresenceConfidence: confidence,
            minTrackingConfidence: confidence,
          });

        try {
          handLandmarker = await createLandmarker('GPU');
        } catch {
          handLandmarker = await createLandmarker('CPU');
        }

        if (cancelled) {
          handLandmarker.close();
          return;
        }

        const videoConstraints: MediaTrackConstraints = selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' };

        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        // Enumerate cameras for smartboards with multiple USB/built-in cameras
        if (navigator.mediaDevices.enumerateDevices) {
          navigator.mediaDevices
            .enumerateDevices()
            .then((devs) => {
              if (cancelled) return;
              const cams = devs
                .filter((d) => d.kind === 'videoinput')
                .map((d, idx) => ({
                  deviceId: d.deviceId,
                  label: d.label || `Kamera ${idx + 1}`,
                }));
              onCamerasDetectedRef.current?.(cams);
            })
            .catch(() => {});
        }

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
        let lastDetectTime = 0;

        const stabilize = (raw: GestureType, slot: 1 | 2): GestureType => {
          const d = debounceRef.current;
          const curKey = slot === 1 ? 'g1' : 'g2';
          const pendKey = slot === 1 ? 'g1Pending' : 'g2Pending';
          const cntKey = slot === 1 ? 'g1Count' : 'g2Count';

          if (raw === d[curKey]) {
            d[pendKey] = raw;
            d[cntKey] = 0;
            return d[curKey];
          }
          if (raw === d[pendKey]) {
            d[cntKey] += 1;
            const needed =
              raw === 'EXPLODE'
                ? 6
                : raw === 'PINCH' || raw === 'POINT' || raw === 'ZOOM'
                  ? 2
                  : 4;
            if (d[cntKey] >= needed) {
              d[curKey] = raw;
              d[cntKey] = 0;
            }
          } else {
            d[pendKey] = raw;
            d[cntKey] = 1;
          }
          return d[curKey];
        };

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
            ctx.arc((1 - p.x) * w, p.y * h, i === 8 || i === 4 ? 5 : 2.8, 0, Math.PI * 2);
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
            if (ctx && vid.currentTime !== lastVideoTime && now - lastDetectTime >= 50) {
              lastVideoTime = vid.currentTime;
              lastDetectTime = now;
              ctx.clearRect(0, 0, canvas.width, canvas.height);

              {
                const result = handLandmarker.detectForVideo(vid, now);
                const hands = result.landmarks ?? [];
                const isDualMode = controlModeRef.current === 'dual';
                const activeHands = isDualMode ? hands.slice(0, 2) : hands.slice(0, 1);

                if (activeHands.length > 0) {
                  const lm1 = activeHands[0];
                  const raw1 = classifyGesture(lm1, debounceRef.current.g1 === 'PINCH');
                  const g1 = stabilize(raw1.gesture, 1);

                  const alpha = 0.22;
                  const s = smoothRef.current;

                  if (isDualMode && activeHands.length === 2) {
                    const lm2 = activeHands[1];
                    const raw2 = classifyGesture(lm2, debounceRef.current.g2 === 'PINCH');
                    const g2 = stabilize(raw2.gesture, 2);

                    // Use pinch center (midpoint of thumb & index) for precise control
                    const p1x = 1 - (lm1[4].x + lm1[8].x) * 0.5;
                    const p1y = (lm1[4].y + lm1[8].y) * 0.5;
                    const p2x = 1 - (lm2[4].x + lm2[8].x) * 0.5;
                    const p2y = (lm2[4].y + lm2[8].y) * 0.5;

                    const midX = (p1x + p2x) * 0.5;
                    const midY = (p1y + p2y) * 0.5;
                    const rawTwoDist = Math.hypot(p1x - p2x, p1y - p2y);
                    const bothPinched = g1 === 'PINCH' && g2 === 'PINCH';

                    s.x += (midX - s.x) * alpha;
                    s.y += (midY - s.y) * alpha;
                    s.twoDist += (rawTwoDist - s.twoDist) * 0.24;

                    onHandUpdateRef.current({
                      detected: true,
                      handCount: 2,
                      gesture: bothPinched ? 'PINCH' : 'NONE',
                      x: s.x,
                      y: s.y,
                      pinchDistance: Math.min(raw1.pinchRatio, raw2.pinchRatio),
                      pointerX: s.px,
                      pointerY: s.py,
                      twoHandDistance: s.twoDist,
                      twoHandBothPinched: bothPinched,
                      confidence: 0.95,
                    });

                    drawHandSkeleton(
                      ctx,
                      lm1,
                      bothPinched ? '#fbbf24' : 'rgba(148,163,184,0.6)',
                      canvas.width,
                      canvas.height
                    );
                    drawHandSkeleton(
                      ctx,
                      lm2,
                      bothPinched ? '#fbbf24' : 'rgba(148,163,184,0.6)',
                      canvas.width,
                      canvas.height
                    );

                    if (bothPinched) {
                      ctx.strokeStyle = '#fbbf24';
                      ctx.lineWidth = 3;
                      ctx.setLineDash([6, 6]);
                      ctx.beginPath();
                      ctx.moveTo(p1x * canvas.width, p1y * canvas.height);
                      ctx.lineTo(p2x * canvas.width, p2y * canvas.height);
                      ctx.stroke();
                      ctx.setLineDash([]);
                    }
                  } else {
                    // Single hand: use pinch center for Grab, index tip for Point
                    const rawX = 1 - (lm1[4].x + lm1[8].x) * 0.5;
                    const rawY = (lm1[4].y + lm1[8].y) * 0.5;
                    const rawPX = 1 - lm1[8].x;
                    const rawPY = lm1[8].y;

                    s.x += (rawX - s.x) * alpha;
                    s.y += (rawY - s.y) * alpha;
                    s.px += (rawPX - s.px) * 0.28;
                    s.py += (rawPY - s.py) * 0.28;
                    s.pinch += (raw1.pinchRatio - s.pinch) * 0.25;

                    onHandUpdateRef.current({
                      detected: true,
                      handCount: 1,
                      gesture: g1,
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
                      g1 === 'PINCH'
                        ? '#22d3ee'
                        : g1 === 'POINT'
                          ? '#34d399'
                          : g1 === 'ZOOM'
                            ? '#fbbf24'
                            : g1 === 'EXPLODE'
                              ? '#f43f5e'
                              : 'rgba(148,163,184,0.55)';
                    drawHandSkeleton(ctx, lm1, color, canvas.width, canvas.height);
                  }
                } else {
                  debounceRef.current.g1 = 'NONE';
                  debounceRef.current.g2 = 'NONE';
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
  }, [enabled, boardMode, selectedDeviceId]);

  return (
    <>
      <video
        ref={videoRef}
        playsInline
        muted
        className={
          enabled && arBackground
            ? 'pointer-events-none fixed inset-0 z-0 h-full w-full -scale-x-100 object-cover opacity-40'
            : 'hidden'
        }
      />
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
