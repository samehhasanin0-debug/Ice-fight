import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register PWA Service Worker ONLY on real web browsers (never inside Capacitor native APK)
const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
const isNative = Boolean(cap?.isNativePlatform?.());
if (!isNative && 'serviceWorker' in navigator && window.location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="fixed inset-0 flex flex-col items-center justify-center bg-[#0d1929] text-white p-6 text-center"
        >
          <h1 className="text-2xl font-extrabold text-amber-400 mb-3">صراع الحياة</h1>
          <p className="text-sm text-sky-100 max-w-sm mb-4 leading-relaxed">
            تعذر تشغيل العرض ثلاثي الأبعاد على هذا الجهاز حالياً. جرب إعادة فتح التطبيق أو تحديث مكون Android System WebView.
          </p>
          <p className="text-xs text-white/50 mb-5 font-mono break-all max-w-md">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
          >
            إعادة المحاولة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
