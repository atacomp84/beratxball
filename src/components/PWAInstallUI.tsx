import React from 'react';
import {
  Download,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface PWAInstallUIProps {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  autoShowAndroid: boolean;
  autoShowIOS: boolean;
  manualIOSGuideOpen: boolean;
  onInstall: () => Promise<boolean>;
  onDismissAndroid: () => void;
  onDismissIOS: (rememberForever: boolean) => void;
  onCloseManualIOSGuide: () => void;
}

interface PWAHeaderButtonProps {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
  onOpenIOSGuide: () => void;
}

export const PWAHeaderButton: React.FC<PWAHeaderButtonProps> = ({
  isInstallable,
  isInstalled,
  isIOS,
  onInstall,
  onOpenIOSGuide,
}) => {
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void onInstall();
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Uygulamayı Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <button
        type="button"
        onClick={onOpenIOSGuide}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-300 border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span>iPhone&apos;a Yükle</span>
      </button>
    );
  }

  return null;
};

export const PWAAutoPrompt: React.FC<PWAInstallUIProps> = ({
  isInstallable,
  isInstalled,
  isIOS,
  isAndroid,
  autoShowAndroid,
  autoShowIOS,
  manualIOSGuideOpen,
  onInstall,
  onDismissAndroid,
  onDismissIOS,
  onCloseManualIOSGuide,
}) => {
  if (isInstalled) {
    return null;
  }

  const showIOSModal = (isIOS && autoShowIOS) || manualIOSGuideOpen;

  return (
    <>
      {/* Automatic Android / Chromium Install Banner */}
      {isInstallable && autoShowAndroid && !showIOSModal && (
        <div
          role="dialog"
          aria-label="Uygulamayı Cihaza Yükle"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md rounded-xl border border-emerald-500/35 bg-[#111829]/95 backdrop-blur-md px-3 py-2 shadow-2xl shadow-black/70 flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Tuğla Kırma DX simgesi"
              className="w-9 h-9 rounded-lg border border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-50 truncate">
                Tuğla Kırma DX&apos;i Yükle
              </div>
              <div className="text-xs text-slate-400 truncate">
                {isAndroid
                  ? 'Ana ekrana ekle, tam ekran çevrimdışı oyna'
                  : 'Uygulama olarak yükle, internet olmadan oyna'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void onInstall();
              }}
              className="px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              Yükle
            </button>
            <button
              type="button"
              onClick={onDismissAndroid}
              aria-label="Yükleme önerisini kapat"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Automatic & On-Demand iPhone / iPad Safari Install Guide */}
      {showIOSModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="iPhone ve iPad Yükleme Talimatı"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#080C17]/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111829] p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/apple-touch-icon.png"
                  alt="Tuğla Kırma DX uygulama ikonu"
                  className="w-11 h-11 rounded-xl border border-slate-700 shrink-0"
                />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-50">
                    iPhone&apos;a Uygulama Olarak Yükle
                  </h2>
                  <p className="text-xs text-slate-400">
                    Safari üzerinden tek dokunuşla ana ekrana ekleyin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCloseManualIOSGuide();
                  onDismissIOS(false);
                }}
                aria-label="Talimat penceresini kapat"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="flex flex-col gap-3 text-sm text-slate-200 border-y border-slate-800 py-4">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-amber-400/15 text-amber-300 font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span className="leading-relaxed">
                  Safari tarayıcısının alt (veya üst) çubuğundaki{' '}
                  <strong className="inline-flex items-center gap-1 text-slate-50">
                    Paylaş <Share className="w-3.5 h-3.5 text-sky-400 inline" />
                  </strong>{' '}
                  simgesine dokunun.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-amber-400/15 text-amber-300 font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span className="leading-relaxed">
                  Açılan menüyü aşağı kaydırıp{' '}
                  <strong className="inline-flex items-center gap-1 text-slate-50">
                    Ana Ekrana Ekle{' '}
                    <PlusSquare className="w-3.5 h-3.5 text-emerald-400 inline" />
                  </strong>{' '}
                  seçeneğine dokunun.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-amber-400/15 text-amber-300 font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span className="leading-relaxed">
                  Sağ üst köşedeki <strong className="text-slate-50">Ekle</strong>{' '}
                  butonuna dokunun. Oyun tam ekran ve çevrimdışı oynanabilir hale
                  gelecektir.
                </span>
              </li>
            </ol>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onCloseManualIOSGuide();
                  onDismissIOS(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                Anladım
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseManualIOSGuide();
                  onDismissIOS(true);
                }}
                className="py-2.5 px-4 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors whitespace-nowrap cursor-pointer"
              >
                Bir Daha Gösterme
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#111829] px-3 py-1.5 text-xs font-medium text-amber-300 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Çevrimdışı Mod — Oyun önbellekten çalışıyor</span>
    </div>
  );
};
