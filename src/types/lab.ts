export type GestureType = 'NONE' | 'ROTATE' | 'PINCH' | 'POINT' | 'FIST';

export interface HandState {
  detected: boolean;
  gesture: GestureType;
  /** Normalized 0..1 coordinates (mirrored for natural interaction) */
  x: number;
  y: number;
  /** Pinch distance 0..1 (smaller = tighter pinch) */
  pinchDistance: number;
  /** Index fingertip normalized 0..1 */
  pointerX: number;
  pointerY: number;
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
