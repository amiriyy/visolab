import type { AppLanguage } from '../types/lab';

let currentAudio: HTMLAudioElement | null = null;

export function stopSpeech(): void {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function speakText(text: string, language: AppLanguage, partId?: string): void {
  if (typeof window === 'undefined') return;
  stopSpeech();

  // Use pre-generated native Uzbek neural audio (uz-UZ-MadinaNeural)
  if (language === 'uz' && partId) {
    try {
      const base = import.meta.env.BASE_URL || '/';
      const audio = new Audio(`${base}audio/uz/${partId}.mp3`);
      currentAudio = audio;
      audio.play().catch(() => {});
      return;
    } catch {
      // Fallback below
    }
  }

  if (!('speechSynthesis' in window)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang =
      language === 'en' ? 'en-US' : language === 'ru' ? 'ru-RU' : 'uz-UZ';
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = language === 'en' ? 'en' : language === 'ru' ? 'ru' : 'uz';
    const match =
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('tr')) ??
      null;
    if (match) utterance.voice = match;

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}
