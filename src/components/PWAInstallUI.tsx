import React, {useState} from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  MoreVertical,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import {useOnlineStatus} from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[86px] left-1/2 z-[1100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300 bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span className="whitespace-nowrap">Офлайн горим — хадгалагдсан өгөгдөл</span>
    </div>
  );
};

interface AppUpdateBannerProps {
  visible: boolean;
  isUpdating?: boolean;
  onUpdateClick: () => void;
}

export const AppUpdateBanner: React.FC<AppUpdateBannerProps> = ({
  visible,
  isUpdating = false,
  onUpdateClick,
}) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-[102px] z-[890] mx-3.5 mt-2.5 flex items-center gap-3 rounded-2xl border-2 border-[#0a192f] bg-[#ffd600] p-3 text-[#0a192f] shadow-lg"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0a192f] text-[#ffd600]">
        <RefreshCw className={`h-5 w-5 ${isUpdating ? 'animate-spin' : ''}`} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-extrabold">
          {isUpdating ? 'Шинэчилж байна...' : 'Шинэ хувилбар бэлэн боллоо!'}
        </div>
        <div className="text-[11px] font-semibold leading-tight text-[#0a192f]/80">
          {isUpdating
            ? 'Түр хүлээнэ үү, автоматаар дахин ачаална'
            : '1 дараад хамгийн сүүлийн хувилбар руу шинэчилнэ үү'}
        </div>
      </div>
      <button
        type="button"
        disabled={isUpdating}
        onClick={onUpdateClick}
        className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0a192f] px-3 py-2 text-xs font-extrabold text-[#ffd600] transition active:scale-95 disabled:opacity-65"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
        <span>{isUpdating ? 'Түр...' : 'Шинэчлэх'}</span>
      </button>
    </div>
  );
};

interface PWAInstallBannerProps {
  isInstalled: boolean;
  isInstallable: boolean;
  onInstallClick: () => void;
  onDismiss: () => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  isInstalled,
  isInstallable,
  onInstallClick,
  onDismiss,
}) => {
  if (isInstalled) return null;

  return (
    <div className="mx-3.5 mt-3 flex items-center gap-3 rounded-2xl border border-[#ffd600]/60 bg-[#0a192f] p-3 text-white shadow-md">
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#ffd600]/70 bg-[#071b33]">
        <img
          src="/pwa-192x192.png"
          alt="Цахилгаан Залуус"
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-extrabold text-white">
          Цахилгаан Залуус
        </div>
        <div className="text-[11px] leading-tight text-slate-300">
          {isInstallable
            ? 'Утсандаа шууд зурагтай нь суулгаарай'
            : 'Нүүр дэлгэцэндээ апп болгон нэмэх'}
        </div>
      </div>
      <button
        type="button"
        onClick={onInstallClick}
        className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#ffd600] px-3 py-2 text-xs font-extrabold text-[#0a192f] transition active:scale-95"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Суулгах</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Хаах"
        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

interface PWAInstallGuideModalProps {
  open: boolean;
  isInstalled: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser?: boolean;
  onDirectInstall: () => void;
  onClose: () => void;
}

export const PWAInstallGuideModal: React.FC<PWAInstallGuideModalProps> = ({
  open,
  isInstalled,
  isInstallable,
  isIOS,
  isAndroid,
  isInAppBrowser = false,
  onDirectInstall,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isInsideIframeOrDev =
    typeof window !== 'undefined' &&
    (window.self !== window.top || /ais-dev-/i.test(window.location.hostname));

  const PUBLIC_APP_URL = 'https://direct-image-installer.ai.studio';

  const handleCopyUrl = () => {
    const isPrivateHost =
      typeof window !== 'undefined' &&
      (window.self !== window.top ||
        /ais-dev-|ais-pre-|aistudio\.google\.com/i.test(window.location.hostname));
    const url = isPrivateHost
      ? PUBLIC_APP_URL
      : typeof window !== 'undefined'
        ? window.location.origin
        : PUBLIC_APP_URL;
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-end justify-center bg-[#06101f]/75 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 text-base font-extrabold text-[#0a192f]">
            <Smartphone className="h-5 w-5 text-[#0a192f]" />
            <span>Апп утсанд шууд суулгах</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Хаах"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-lg font-bold text-slate-700"
          >
            ×
          </button>
        </div>

        {/* App Icon Preview */}
        <div className="mb-4 flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-[#0a192f] p-3.5 text-white">
          <img
            src="/pwa-512x512.png"
            alt="Цахилгаан Залуус апп зураг"
            className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#ffd600]/80 object-cover shadow-md"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0 flex-1">
            <div className="text-base font-extrabold text-white">
              Цахилгаан Залуус
            </div>
            <div className="text-xs font-semibold text-[#ffd600]">
              Шуурхай дуудлага &amp; Бригад
            </div>
            <div className="mt-1 text-[11px] text-slate-300">
              Нүүр дэлгэц дээр энэ зурагтайгаар шууд сууна
            </div>
          </div>
        </div>

        {isInstalled ? (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-bold text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>Апп таны төхөөрөмжид аль хэдийн суусан байна.</span>
          </div>
        ) : (
          <>
            {isInstallable && (
              <button
                type="button"
                onClick={onDirectInstall}
                className="mb-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#ffd600] px-4 py-3.5 text-sm font-extrabold text-[#0a192f] shadow-md transition active:scale-[0.98]"
              >
                <Download className="h-4.5 w-4.5" />
                <span>Шууд татаж суулгах</span>
              </button>
            )}

            {isInAppBrowser && (
              <div className="mb-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-900">
                <strong className="font-extrabold">Анхаар:</strong> Та Facebook /
                Messenger / Telegram доторх хөтчийг ашиглаж байна. Доорх{' '}
                <strong>«Линк хуулах»</strong> товчоор линкийг аваад{' '}
                <strong>Chrome / Safari</strong> дээр нээвэл шууд сууна.
              </div>
            )}

            <div className="space-y-2.5 text-xs text-slate-700">
              {isIOS || !isAndroid ? (
                <div
                  className={`rounded-2xl border p-3 ${
                    isIOS
                      ? 'border-[#0a192f] bg-amber-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="mb-1.5 font-extrabold text-[#0a192f]">
                    iPhone / iPad (Safari)
                  </div>
                  <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed">
                    <li>
                      Доод хэсгийн{' '}
                      <strong className="inline-flex items-center gap-0.5 text-[#0a192f]">
                        Share <Share className="inline h-3.5 w-3.5" />
                      </strong>{' '}
                      товч дээр дарна.
                    </li>
                    <li>
                      Доош гүйлгээд{' '}
                      <strong className="text-[#0a192f]">
                        &ldquo;Add to Home Screen&rdquo;
                      </strong>{' '}
                      (Нүүр дэлгэцэнд нэмэх) сонгоно.
                    </li>
                    <li>
                      Баруун дээд буланд{' '}
                      <strong className="text-[#0a192f]">&ldquo;Add&rdquo;</strong>{' '}
                      дарснаар апп зурагтайгаа сууна.
                    </li>
                  </ol>
                </div>
              ) : null}

              <div
                className={`rounded-2xl border p-3 ${
                  isAndroid
                    ? 'border-[#0a192f] bg-amber-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="mb-1.5 font-extrabold text-[#0a192f]">
                  Android (Chrome / Samsung)
                </div>
                <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed">
                  <li>
                    Баруун дээд булангийн{' '}
                    <strong className="inline-flex items-center gap-0.5 text-[#0a192f]">
                      Цэс <MoreVertical className="inline h-3.5 w-3.5" />
                    </strong>{' '}
                    товч дээр дарна.
                  </li>
                  <li>
                    <strong className="text-[#0a192f]">
                      &ldquo;Add to Home screen&rdquo;
                    </strong>{' '}
                    эсвэл{' '}
                    <strong className="text-[#0a192f]">
                      &ldquo;Install app&rdquo;
                    </strong>{' '}
                    дарна.
                  </li>
                  <li>
                    Хэрэв &ldquo;Create shortcut&rdquo; эсвэл &ldquo;Install&rdquo;
                    гарвал баталгаажуулснаар дэлгэц дээр зурагтай нь сууна.
                  </li>
                </ol>
                {!isInstallable && isInsideIframeOrDev && (
                  <p className="mt-2 rounded-xl bg-white/90 p-2 text-[11px] font-semibold text-amber-900">
                    Та одоо AI Studio дотор харж байна. Доорх{' '}
                    <strong>«Линк хуулах»</strong> товчоор линкийг аваад{' '}
                    <strong>Chrome шинэ таб</strong> дээр нээвэл шууд суулгах
                    товч гарч ирнэ.
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-[#0a192f]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{copied ? 'Хуулагдлаа!' : 'Линк хуулах'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 cursor-pointer rounded-xl bg-[#0a192f] px-3 py-2.5 text-xs font-bold text-white"
          >
            Ойлголоо
          </button>
        </div>
      </div>
    </div>
  );
};
