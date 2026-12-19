import type { Language } from './types';

interface AndroidTTSBridge {
  isAvailable?: () => boolean;
  speak: (text: string, langTag: string, pitch: number, rate: number, utteranceId: string) => void;
  stop: () => void;
  isSpeaking?: () => boolean;
  getStatus?: () => string;
}

declare global {
  interface Window {
    AndroidTTS?: AndroidTTSBridge;
    __onAndroidTTSEnd?: (utteranceId: string) => void;
    __onAndroidTTSMissing?: (langTag: string) => void;
    __onAndroidResume?: () => void;
  }
}

export interface SpeakOptions {
  id: string;
  text: string;
  language: Language;
  pitch: number;
  rate: number;
  onStart?: () => void;
  onEnd?: () => void;
  onMissingVoice?: (langTag: string) => void;
}

let activeId = '';
let safetyTimer: number | null = null;
let activeEndCb: (() => void) | null = null;
let activeMissingCb: ((langTag: string) => void) | null = null;

function clearActive(): void {
  if (safetyTimer !== null) {
    window.clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  const cb = activeEndCb;
  activeEndCb = null;
  activeId = '';
  if (cb) cb();
}

// Register global callbacks invoked by Capacitor Android MainActivity.java
if (typeof window !== 'undefined') {
  window.__onAndroidTTSEnd = (utteranceId: string) => {
    if (!utteranceId || utteranceId === activeId) {
      clearActive();
    }
  };
  window.__onAndroidTTSMissing = (langTag: string) => {
    if (activeMissingCb) activeMissingCb(langTag);
  };
}

export function isAndroidNativeTTS(): boolean {
  if (typeof window === 'undefined' || !window.AndroidTTS) return false;
  try {
    return typeof window.AndroidTTS.isAvailable === 'function'
      ? Boolean(window.AndroidTTS.isAvailable())
      : typeof window.AndroidTTS.speak === 'function';
  } catch {
    return false;
  }
}

export function warmUpTTS(): void {
  if (typeof window === 'undefined') return;
  if (isAndroidNativeTTS()) {
    // Native Android TTS warms up automatically in MainActivity.onCreate
    return;
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore
    }
  }
}

export function stopTTS(): void {
  if (typeof window === 'undefined') return;
  if (safetyTimer !== null) {
    window.clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  activeId = '';
  activeEndCb = null;
  if (isAndroidNativeTTS()) {
    try {
      window.AndroidTTS?.stop();
    } catch {
      // Ignore
    }
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function speakText(opts: SpeakOptions): void {
  if (typeof window === 'undefined') return;
  const { id, text, language, pitch, rate, onStart, onEnd, onMissingVoice } = opts;
  const langTag = language === 'ar' ? 'ar-SA' : 'en-US';

  if (safetyTimer !== null) {
    window.clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  activeId = id;
  activeEndCb = onEnd ?? null;
  activeMissingCb = onMissingVoice ?? null;

  // Estimate duration generously so safety timer never cuts off real speech
  const maxDurationMs = Math.max(3800, Math.min(8500, text.length * 145));
  safetyTimer = window.setTimeout(() => {
    clearActive();
  }, maxDurationMs);

  // 1) Preferred inside Capacitor APK: Native Android TextToSpeech JavascriptInterface
  if (isAndroidNativeTTS()) {
    try {
      onStart?.();
      window.AndroidTTS?.speak(text, langTag, pitch, rate, id);
      return;
    } catch {
      // Fall through to Web Speech API
    }
  }

  // 2) Web browser fallback: Web Speech API
  if (!('speechSynthesis' in window)) {
    clearActive();
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langTag;
    utter.pitch = pitch;
    utter.rate = rate;
    utter.volume = 1;

    const voices = synth.getVoices ? synth.getVoices() : [];
    const chosenVoice =
      language === 'ar'
        ? voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ar-001')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ar'))
        : voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (chosenVoice) {
      utter.voice = chosenVoice;
      utter.lang = chosenVoice.lang;
    }

    utter.onstart = () => {
      onStart?.();
    };
    utter.onend = () => {
      if (activeId === id) clearActive();
    };
    utter.onerror = () => {
      if (activeId === id) clearActive();
    };

    onStart?.();
    synth.speak(utter);
  } catch {
    clearActive();
  }
}
