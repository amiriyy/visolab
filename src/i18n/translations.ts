import type { AppLanguage } from '../types/lab';

export interface UiStrings {
  mouseMode: string;
  aiLoading: string;
  twoHandActive: string;
  twoHandPrompt: string;
  pinchRotate: string;
  zoomHint: string;
  fistPanHint: string;
  explodeHint: string;
  pointHint: string;
  freeHint: string;
  showTwoHands: string;
  showHand: string;
  labsTitle: string;
  handControlTitle: string;
  oneHand: string;
  twoHands: string;
  boardMode: string;
  cameraSource: string;
  autoCamera: string;
  cameraOn: string;
  cameraOff: string;
  arOn: string;
  arOff: string;
  voiceOn: string;
  voiceOff: string;
  examBtn: string;
  howToUse: string;
  gotIt: string;
  helpTitle: string;
  examTitle: string;
  scoreLabel: string;
  findLabel: string;
  toolsTitle: string;
  menuLabel: string;
}

export const UI_TRANSLATIONS: Record<AppLanguage, UiStrings> = {
  uz: {
    mouseMode: 'Sichqoncha rejimi',
    aiLoading: 'AI yuklanmoqda...',
    twoHandActive: '🤏🤏 2 Qo‘l: Zoom & Aylantirish',
    twoHandPrompt: '🙌 Chimchilab torting (Zoom)',
    pinchRotate: '🤏 Ushlab aylantirish',
    zoomHint: '✌️ Yaqinlashtirish (Zoom)',
    fistPanHint: '👍 Bosh barmoq bilan musht: Surish (Pan)',
    explodeHint: '🤟 3 Barmoq: Ajratish / Yig‘ish',
    pointHint: '☝️ Qismni tanlash',
    freeHint: '🖐️ Erkin (chimchilab ushlang)',
    showTwoHands: '2 qo‘lni ko‘rsating',
    showHand: 'Qo‘lni ko‘rsating',
    labsTitle: 'Laboratoriyalar',
    handControlTitle: 'Qo‘l Boshqaruvi',
    oneHand: '1 Qo‘l',
    twoHands: '🙌 2 Qo‘l',
    boardMode: 'Doska Rejimi (1.5–3m masofa)',
    cameraSource: 'Kamera manbasi',
    autoCamera: 'Avto (Asosiy kamera)',
    cameraOn: 'Kamera ON',
    cameraOff: 'Kamera OFF',
    arOn: 'AR Fon ON',
    arOff: 'AR Fon OFF',
    voiceOn: 'Ovoz ON',
    voiceOff: 'Ovoz OFF',
    examBtn: '3D Imtihon',
    howToUse: 'Qanday foydalanish? (?)',
    gotIt: 'Tushunarli',
    helpTitle: 'VisoLab Boshqaruv Qo‘llanmasi',
    examTitle: '3D Amaliy Imtihon',
    scoreLabel: 'Ball',
    findLabel: 'Toping',
    toolsTitle: 'Jism Sozlamalari (Tools)',
    menuLabel: 'Menyu',
  },
  en: {
    mouseMode: 'Mouse / Touch mode',
    aiLoading: 'Loading AI...',
    twoHandActive: '🤏🤏 2 Hands: Zoom & Rotate',
    twoHandPrompt: '🙌 Pinch both hands to Zoom',
    pinchRotate: '🤏 Pinch & Drag to Rotate',
    zoomHint: '✌️ Two fingers: Zoom',
    fistPanHint: '👍 Thumb-out Fist: Pan up/down/side',
    explodeHint: '🤟 3 Fingers: Dissect / Assemble',
    pointHint: '☝️ Point to Inspect',
    freeHint: '🖐️ Free (pinch to grab)',
    showTwoHands: 'Show 2 hands',
    showHand: 'Show your hand',
    labsTitle: 'Laboratories',
    handControlTitle: 'Hand Control',
    oneHand: '1 Hand',
    twoHands: '🙌 2 Hands',
    boardMode: 'Smartboard Mode (1.5–3m)',
    cameraSource: 'Camera source',
    autoCamera: 'Auto (Default camera)',
    cameraOn: 'Camera ON',
    cameraOff: 'Camera OFF',
    arOn: 'AR BG ON',
    arOff: 'AR BG OFF',
    voiceOn: 'Voice ON',
    voiceOff: 'Voice OFF',
    examBtn: '3D Exam',
    howToUse: 'How to use? (?)',
    gotIt: 'Got it',
    helpTitle: 'VisoLab Gesture Guide',
    examTitle: '3D Practical Exam',
    scoreLabel: 'Score',
    findLabel: 'Find',
    toolsTitle: 'Lab Controls (Tools)',
    menuLabel: 'Menu',
  },
  ru: {
    mouseMode: 'Режим мыши / касания',
    aiLoading: 'Загрузка ИИ...',
    twoHandActive: '🤏🤏 2 Руки: Зум и Вращение',
    twoHandPrompt: '🙌 Сведите пальцы обеих рук',
    pinchRotate: '🤏 Щипок и вращение',
    zoomHint: '✌️ Два пальца: Масштаб',
    fistPanHint: '👍 Кулак с большим пальцем: Сдвиг',
    explodeHint: '🤟 3 Пальца: Разборка / Сборка',
    pointHint: '☝️ Укажите на часть',
    freeHint: '🖐️ Свободно (сделайте щипок)',
    showTwoHands: 'Покажите 2 руки',
    showHand: 'Покажите руку',
    labsTitle: 'Лаборатории',
    handControlTitle: 'Управление рукой',
    oneHand: '1 Рука',
    twoHands: '🙌 2 Руки',
    boardMode: 'Режим доски (1.5–3м)',
    cameraSource: 'Источник камеры',
    autoCamera: 'Авто (Основная камера)',
    cameraOn: 'Камера ВКЛ',
    cameraOff: 'Камера ВЫКЛ',
    arOn: 'AR Фон ВКЛ',
    arOff: 'AR Фон ВЫКЛ',
    voiceOn: 'Голос ВКЛ',
    voiceOff: 'Голос ВЫКЛ',
    examBtn: '3D Экзамен',
    howToUse: 'Как пользоваться? (?)',
    gotIt: 'Понятно',
    helpTitle: 'Руководство VisoLab',
    examTitle: '3D Практический экзамен',
    scoreLabel: 'Баллы',
    findLabel: 'Найдите',
    toolsTitle: 'Настройки (Tools)',
    menuLabel: 'Меню',
  },
};
