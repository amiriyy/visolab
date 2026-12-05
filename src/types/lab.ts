export type GestureType = 'NONE' | 'ROTATE' | 'PINCH' | 'POINT' | 'ZOOM' | 'EXPLODE' | 'FIST';

export type HandControlMode = 'single' | 'dual';

export type LabType = 'heart' | 'math' | 'atom' | 'solar';

export type AnatomyOrganId = 'heart' | 'brain' | 'lungs' | 'eye' | 'skeleton';

export type HeartClinicalMode = 'normal' | 'sport' | 'sleep' | 'arrhythmia';

export type AppLanguage = 'uz' | 'en' | 'ru';

export type ThemeMode = 'dark' | 'light';

export interface UserProfile {
  name: string;
  email: string;
  role: 'student' | 'teacher';
}

export interface CameraQuality {
  checked: boolean;
  brightness: number; // 0..255
  sharpness: number; // edge variance
  status: 'good' | 'poor' | 'error';
  reason?: string;
}

export interface HandState {
  detected: boolean;
  handCount: number;
  gesture: GestureType;
  x: number;
  y: number;
  pinchDistance: number;
  pointerX: number;
  pointerY: number;
  twoHandDistance: number;
  twoHandBothPinched: boolean;
  confidence: number;
}

export interface PartInfo {
  id: string;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameLatin: string;
  category: 'chamber' | 'vessel' | 'coronary' | 'brain' | 'lungs' | 'eye' | 'skeleton';
  colorHex: string;
  summaryUz: string;
  summaryEn: string;
  summaryRu: string;
  functionUz: string;
  functionEn: string;
  functionRu: string;
  factUz: string;
  factEn: string;
  factRu: string;
}

export interface ProjectedCallout {
  partId: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}
