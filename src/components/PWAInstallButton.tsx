import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { UI_TEXT } from '../game/i18n';
import type { Language } from '../game/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function PWAInstallButton({ language = 'ar' }: { language?: Language }) {
  const t = UI_TEXT[language];
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  if (!deferredPrompt && !isIOS) return null;

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className="min-h-[40px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/60 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-md"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t.install}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 pointer-events-auto"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
        >
          <div
            className={`w-full max-w-sm rounded-2xl border border-sky-400/40 bg-[#0d1b2c] p-5 shadow-2xl ${
              language === 'ar' ? 'text-right' : 'text-left'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-white">{t.iosTitle}</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label={t.close}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-sky-100/90 leading-relaxed mb-4">
              {t.iosStep1Prefix}
              <strong className="text-amber-300 inline-flex items-center gap-1">
                {t.iosShare} <Share className="w-3.5 h-3.5 inline" />
              </strong>
              {t.iosStep1Suffix}
              <br />
              {t.iosStep2Prefix}
              <strong className="text-amber-300">{t.iosAddHome}</strong>.
              <br />
              {t.iosStep3}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              {t.gotIt}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
