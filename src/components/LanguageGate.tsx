import { Globe } from 'lucide-react';
import type { Language } from '../game/types';

interface LanguageGateProps {
  onSelect: (lang: Language) => void;
}

/**
 * Opening fullscreen language chooser shown before the intro film.
 * Selecting a language acts as the user gesture that unlocks audio & voice narration on Android/iOS WebView.
 */
export function LanguageGate({ onSelect }: LanguageGateProps) {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[70] full-viewport flex flex-col items-center justify-center p-5 bg-[#040c18]"
    >
      <div className="w-full max-w-md rounded-3xl border border-sky-400/35 bg-[#09182b] p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-sky-500/15 border border-sky-300/40 flex items-center justify-center text-sky-300 shadow-inner">
          <Globe className="w-8 h-8" />
        </div>

        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            اختر اللغة · Choose Language
          </h1>
          <p className="text-xs sm:text-sm text-sky-200/80">
            صراع الحياة — Struggle for Survival
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
          <button
            type="button"
            onClick={() => onSelect('ar')}
            className="min-h-[68px] rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-extrabold text-lg transition-all shadow-lg flex flex-col items-center justify-center gap-0.5"
          >
            <span>العربية</span>
            <span className="text-[11px] font-bold opacity-80">العربية الفصحى</span>
          </button>

          <button
            type="button"
            onClick={() => onSelect('en')}
            dir="ltr"
            className="min-h-[68px] rounded-2xl bg-sky-600 hover:bg-sky-500 active:scale-[0.98] text-white font-display font-extrabold text-lg transition-all shadow-lg flex flex-col items-center justify-center gap-0.5 border border-sky-300/50"
          >
            <span>English</span>
            <span className="text-[11px] font-bold text-sky-100/90">English Audio &amp; UI</span>
          </button>
        </div>

        <p className="text-[11px] text-white/55">
          منصة آدم للألعاب · Adam Games Platform
        </p>
      </div>
    </div>
  );
}
