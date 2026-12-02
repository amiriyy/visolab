export type GestureType = 'NONE' | 'ROTATE' | 'PINCH' | 'POINT' | 'FIST';

export type HandControlMode = 'single' | 'dual';

export interface HandState {
  detected: boolean;
  handCount: number;
  gesture: GestureType;
  /** Normalized 0..1 coordinates (mirrored for natural interaction) */
  x: number;
  y: number;
  /** Pinch distance 0..1 (smaller = tighter pinch) */
  pinchDistance: number;
  /** Index fingertip normalized 0..1 */
  pointerX: number;
  pointerY: number;
  /** Normalized distance between two palms in dual mode */
  twoHandDistance: number;
  /** True when both hands are pinching in dual mode */
  twoHandBothPinched: boolean;
  confidence: number;
}

export interface PartInfo {
  id: string;
  nameUz: string;
  nameLatin: string;
  category: 'chamber' | 'vessel' | 'coronary';
  colorHex: string;
  summary: string;
  functionDetails: string;
  fact: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}
