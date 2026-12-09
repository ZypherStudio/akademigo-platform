import React, { useState } from 'react';
import { X, ShieldCheck, ExternalLink, Lock, UserCheck, Trash2, Globe } from 'lucide-react';
import {
  getUnityAdPersonalization,
  setUnityAdPersonalization,
} from '../utils/unityAds';

export const KNOWZA_PRIVACY_URL =
  'https://zypherstudio.github.io/akademigo-platform/privacy.html';

interface KvkkPrivacyModalProps {
  onClose: () => void;
}

export const KvkkPrivacyModal: React.FC<KvkkPrivacyModalProps> = ({ onClose }) => {
  const [personalizedAds, setPersonalizedAds] = useState<boolean>(() =>
    getUnityAdPersonalization()
  );

  const handleTogglePersonalized = () => {
    const next = !personalizedAds;
    setPersonalizedAds(next);
    setUnityAdPersonalization(next);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[88vh] bg-[#FFFDF7] border-2 border-amber-300 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-amber-50 to-white border-b border-amber-200/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 leading-tight">
                KVKK Aydınlatma &amp; Gizlilik
              </h3>
              <p className="text-[10px] font-bold text-slate-500">
                6698 Sayılı Kanun &amp; Veri Güvenliği Özeti
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Legal Summary */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-white border border-amber-200/80 space-y-1.5">
            <div className="font-black text-slate-900 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-amber-600" />
              <span>1. Veri Sorumlusu &amp; İşlenen Veriler</span>
            </div>
            <p className="text-[11px] font-medium text-slate-600">
              <strong>ZypherStudio (destek@knowza.app)</strong> olarak; Google/e-posta ile giriş
              yapmanız hâlinde kullanıcı adınız, e-postanız ve UID bilginiz; uygulama içinde
              sınav hedefiniz, XP/seri/düello istatistikleriniz; satın alım yaparsanız Google Play
              doğrulama geçmişiniz (<strong>kart bilgisi kesinlikle tutulmaz</strong>); analiz ve
              reklam gösterimi için ise cihaz/reklam kimliği ve IP tabanlı yaklaşık konum HTTPS/TLS
              ile şifrelenerek işlenir.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-amber-200/80 space-y-1.5">
            <div className="font-black text-slate-900 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-sky-600" />
              <span>2. Yurt Dışı Aktarım (KVKK m. 9) &amp; Üçüncü Taraflar</span>
            </div>
            <p className="text-[11px] font-medium text-slate-600">
              Hesap doğrulama, bulut senkronizasyonu ve analiz için <strong>Google LLC (Firebase)</strong>;
              reklamsız/VIP paketi olmayan hesaplarda reklam gösterimi ve sahtecilik önleme için{' '}
              <strong>Unity Technologies (Unity Ads)</strong> altyapıları kullanılır. Aktarımlar
              şifreli bağlantılar ve standart veri işleme güvenceleri kapsamında yapılır.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
            <div className="font-black text-amber-950 text-[11px]">
              👨‍👩‍👧‍👦 18 Yaş Altı Öğrenciler &amp; Veli Onayı
            </div>
            <p className="text-[11px] font-medium text-amber-900">
              18 yaş altı kullanıcılarımızın hesap açma ve Google Play satın alma işlemlerini{' '}
              <strong>veli/vasi bilgisi ve onayı</strong> ile yapması gerekir. Rehber, SMS veya GPS
              konumu gibi gereksiz izinler alınmaz.
            </p>
          </div>

          {/* Separate Optional Opt-In Consent Toggle (KVKK requires consent separate from privacy notice!) */}
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-black text-slate-900 text-[11px] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Kişiselleştirilmiş Reklam Tercihi (İsteğe Bağlı)</span>
                </div>
                <p className="text-[10px] font-medium text-slate-500 mt-0.5">
                  Varsayılan kapalıdır (Güvenli / Kişiselleştirilmemiş mod). Hizmetten yararlanmak
                  için açmanız zorunlu değildir.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTogglePersonalized}
                className={`shrink-0 w-11 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                  personalizedAds ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
                aria-label="Kişiselleştirilmiş reklam açık rızası"
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    personalizedAds ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1">
            <div className="font-black text-slate-900 text-[11px] flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              <span>3. KVKK m. 11 Hakları &amp; Anında Silme</span>
            </div>
            <p className="text-[11px] font-medium text-slate-600">
              <strong>Profil &rarr; Hesabı ve Tüm Verileri Kalıcı Olarak Sil</strong> üzerinden
              verilerinizi anında silebilir veya <strong>destek@knowza.app</strong> adresine
              başvurabilirsiniz.
            </p>
          </div>

          <a
            href={KNOWZA_PRIVACY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-[11px] flex items-center justify-center gap-1.5 transition"
          >
            <span>Tam KVKK &amp; Gizlilik Politikasını Tarayıcıda Aç</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-white border-t border-amber-100">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-[#2A1E00] font-black text-xs shadow-sm active:scale-95 transition"
          >
            Okudum, Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
