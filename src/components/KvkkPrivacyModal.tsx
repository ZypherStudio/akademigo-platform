import React from 'react';
import { X, ShieldCheck, ExternalLink, Lock, Trash2 } from 'lucide-react';

interface KvkkPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PRIVACY_POLICY_URL = 'https://zypherstudio.github.io/akademigo-platform/privacy.html';

export const KvkkPrivacyModal: React.FC<KvkkPrivacyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[85dvh] overflow-y-auto bg-[#FFFDF7] rounded-3xl p-5 shadow-2xl border-2 border-amber-200 text-slate-800 space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 leading-tight">
                KVKK Aydınlatma &amp; Gizlilik Politikası
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                6698 Sayılı Kanun Uyarınca Bilgilendirme
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
          <div className="p-3 rounded-2xl bg-white border border-amber-100">
            <p className="font-black text-slate-900 mb-1">1. Veri Sorumlusu ve İletişim</p>
            <p>
              <strong>Knowza / ZypherStudio</strong> — Kişisel veri başvurularınız için iletişim:
              <span className="font-bold text-amber-800"> destek@knowza.app</span>
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-amber-100">
            <p className="font-black text-slate-900 mb-1">2. İşlenen Kişisel Veriler ve Amaçları</p>
            <p>
              Üyelik ve ilerleme kaydı için e-posta adresiniz, görünen adınız, kullanıcı kimliğiniz (UID),
              XP/seri/düello istatistikleriniz, AI Koç&apos;a gönderdiğiniz soru/görseller, Google Play satın alma
              doğrulama SKU&apos;ları ile Firebase ve Unity Ads altyapısı için gerekli cihaz/reklam kimlikleri (GAID)
              yalnızca hizmetin sunulması, güvenliğin sağlanması ve analiz amacıyla işlenir. Kart bilgileriniz Knowza&apos;da tutulmaz.
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-amber-100">
            <p className="font-black text-slate-900 mb-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              3. Yurt Dışı Aktarım (KVKK m.9) ve Şifreleme
            </p>
            <p>
              Tüm veriler taşıma sırasında HTTPS/TLS ile şifrelenir. Kimlik doğrulama, bulut kayıt, AI Koç ve reklam
              hizmetleri (Google Firebase, Google Gemini, Google Play Billing, Unity Ads) sunucularının yurt dışında bulunması
              nedeniyle aktarımlar KVKK m.9 kapsamındaki Standart Sözleşme / Veri İşleme Ekleri güvenceleri çerçevesinde yapılır.
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-amber-100">
            <p className="font-black text-slate-900 mb-1">4. 18 Yaş Altı ve KVKK m.11 Haklarınız</p>
            <p>
              18 yaşından küçük kullanıcılar uygulamayı veli/yasal temsilci bilgisi dahilinde kullanmalıdır. KVKK m.11
              kapsamında verilerinize erişme, düzeltme, silme ve itiraz haklarınızı <strong>destek@knowza.app</strong> üzerinden
              ücretsiz kullanabilirsiniz.
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200/80">
            <p className="font-black text-rose-900 mb-1 flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              Anında Hesap ve Veri Silme
            </p>
            <p className="text-rose-800">
              İstediğiniz an <strong>Profil &rarr; Hesabı ve Tüm Verileri Kalıcı Olarak Sil</strong> adımıyla tüm bulut ve cihaz
              kayıtlarınızı kalıcı olarak silebilirsiniz.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <a
            href={PRIVACY_POLICY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 rounded-2xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-800 transition"
          >
            <span>Tam KVKK &amp; Gizlilik Metnini Tarayıcıda Aç</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-2xl bg-[#FFB800] text-slate-900 font-extrabold text-xs shadow-sm active:scale-95 transition"
          >
            Anladım, Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
