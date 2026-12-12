import React, { useState } from 'react';
import { X, Share2, Download, ChevronLeft, ChevronRight, Sparkles, Flame, Swords, Trophy, Brain } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { KnowzaAvatar } from './KnowzaAvatar';
import { getDisplayIdentity } from '../utils/accountStorage';
import { COURSES } from '../data/coursesData';
import { sound } from '../utils/audio';

interface KnowzaWrappedModalProps {
  onClose: () => void;
}

export const KnowzaWrappedModal: React.FC<KnowzaWrappedModalProps> = ({ onClose }) => {
  const { stats, selectedCourseId } = useGame();
  const [slide, setSlide] = useState(0);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const identity = getDisplayIdentity(stats);
  const course = COURSES.find((c) => c.id === selectedCourseId) || COURSES[0];
  const level = Math.max(1, Math.floor((stats.xp || 0) / 100) + 1);
  const totalSolved = (stats.totalQuestionsAnswered || 0) + (stats.reelsStats?.solved || 0);
  const studyMinutes = Math.max(5, stats.totalStudyMinutes || (stats.completedLessons?.length || 0) * 8);
  const bestCombo = stats.reelsStats?.bestCombo || 0;

  // Dynamic Spotify-Wrapped Study Persona
  const persona =
    (stats.duelWins || 0) >= 3
      ? {
          badge: 'ARENA EFSANESİ',
          title: 'Düello Gladyatörü ⚔️',
          desc: 'Süre baskısı altında bile soğukkanlılığını koruyor, rakiplerini hızınla geçiyorsun!',
          topPct: '%3',
        }
      : (stats.streak || 0) >= 5
      ? {
          badge: 'İSTİKRAR ABİDESİ',
          title: 'Seri Şövalyesi 🔥',
          desc: 'Motivasyon bekleyenlerden değil, her gün masaya oturan gerçek şampiyonlardansın!',
          topPct: '%4',
        }
      : totalSolved >= 25
      ? {
          badge: 'HIZ VE ODAK',
          title: 'Soru Fırtınası ⚡',
          desc: 'Soruları üst üste eritiyor, yanlışlarından anında ders çıkarıp güçleniyorsun!',
          topPct: '%7',
        }
      : {
          badge: '2026 VİZYONERİ',
          title: 'Yükselen Alim 🌟',
          desc: 'Hedefini seçtin ve temellerini sağlam atıyorsun. En büyük seriler tek bir testle başlar!',
          topPct: '%12',
        };

  const totalSlides = 4;

  const nextSlide = () => {
    sound.playClick();
    setSlide((s) => (s + 1) % totalSlides);
  };

  const prevSlide = () => {
    sound.playClick();
    setSlide((s) => (s - 1 + totalSlides) % totalSlides);
  };

  const generatePosterBlob = async (): Promise<Blob | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Spotify-Wrapped Bold Diagonal Gradient Background
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    if (slide === 0) {
      grad.addColorStop(0, '#0D0B1E');
      grad.addColorStop(0.5, '#3B0764');
      grad.addColorStop(1, '#BE185D');
    } else if (slide === 1) {
      grad.addColorStop(0, '#052E16');
      grad.addColorStop(0.55, '#065F46');
      grad.addColorStop(1, '#10B981');
    } else {
      grad.addColorStop(0, '#1C1200');
      grad.addColorStop(0.55, '#78350F');
      grad.addColorStop(1, '#D97706');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Decorative Geometric Rings (Spotify Wrapped kinetic circles)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(960, 240, 320, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(120, 1680, 380, 0, Math.PI * 2);
    ctx.stroke();

    // Top Pill
    ctx.fillStyle = '#FFB800';
    ctx.beginPath();
    ctx.roundRect(90, 110, 440, 68, 34);
    ctx.fill();
    ctx.fillStyle = '#120D00';
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.fillText('✨ KNOWZA 2026 ÖZETİM', 128, 155);

    // Big Persona Headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 84px system-ui, -apple-system, sans-serif';
    ctx.fillText(identity.handle.toUpperCase(), 90, 310);

    ctx.fillStyle = '#FDE047';
    ctx.font = '900 62px system-ui, -apple-system, sans-serif';
    ctx.fillText(persona.title, 90, 405);

    // Stats Cards Grid
    const cards = [
      { label: 'GÜNLÜK SERİ', val: `🔥 ${stats.streak || 0} Gün`, color: '#FFEDD5' },
      { label: 'ÇÖZÜLEN SORU', val: `🎯 ${totalSolved}`, color: '#DCFCE7' },
      { label: 'SEVİYE & XP', val: `⚡ Sv.${level} (${stats.xp || 0} XP)`, color: '#FEF9C3' },
      { label: 'DÜELLO REYTİNGİ', val: `⚔️ ${stats.eloRating || 1000} ELO`, color: '#E0E7FF' },
    ];

    cards.forEach((c, i) => {
      const y = 520 + i * 240;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
      ctx.beginPath();
      ctx.roundRect(90, y, 900, 195, 42);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 214, 52, 0.55)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.font = '800 30px system-ui, -apple-system, sans-serif';
      ctx.fillText(c.label, 140, y + 68);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 66px system-ui, -apple-system, sans-serif';
      ctx.fillText(c.val, 140, y + 150);
    });

    // Bottom Callout Footer
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Hedef: ${course.name} • Türkiye İlk ${persona.topPct}`, 90, 1620);

    ctx.fillStyle = '#FDE047';
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.fillText('Knowza • Beni geçebilir misin? 🐻🎓', 90, 1710);

    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
  };

  const handleShareOrDownload = async (downloadOnly = false) => {
    sound.playVictory();
    const shareText = `🐻 Knowza 2026 Özetim!\n🏆 Karakterim: ${persona.title}\n🔥 Seri: ${stats.streak || 0} Gün | ⚡ ${stats.xp || 0} XP | ⚔️ ${stats.eloRating || 1000} ELO\nBeni geçebilir misin?`;

    try {
      const blob = await generatePosterBlob();
      if (blob && !downloadOnly && navigator.share) {
        const file = new File([blob], 'knowza-ozetim-2026.png', { type: 'image/png' });
        const canShareFiles = navigator.canShare && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: 'Knowza 2026 Çalışma Özetim',
            text: shareText,
            files: [file],
          });
          setShareFeedback('🎉 Story kartın paylaşıldı!');
          return;
        }
        await navigator.share({ title: 'Knowza 2026 Özetim', text: shareText });
        setShareFeedback('🎉 Özetin paylaşıldı!');
        return;
      }

      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'knowza-ozetim-2026.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setShareFeedback('📥 1080x1920 Story posteri indirildi!');
        return;
      }
    } catch {
      // Fallback to clipboard copy
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setShareFeedback('✅ Özet metni panoya kopyalandı!');
    } catch {
      setShareFeedback('✨ Özetin hazır!');
    }
  };

  const slideThemes = [
    'from-[#13072E] via-[#4C1D95] to-[#DB2777]', // Slide 0: Spotify Violet-Magenta
    'from-[#042F2E] via-[#065F46] to-[#10B981]', // Slide 1: Spotify Emerald-Lime
    'from-[#1E1B4B] via-[#312E81] to-[#F97316]', // Slide 2: Indigo-Sunset
    'from-[#1C1200] via-[#78350F] to-[#D97706]', // Slide 3: Royal Gold Poster
  ];

  return (
    <div className="fixed inset-0 z-[140] bg-black/90 flex items-center justify-center p-3 sm:p-4 select-none animate-fade">
      <div
        onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
          if (dx < -40) nextSlide();
          else if (dx > 40) prevSlide();
          setTouchStartX(null);
        }}
        className={`w-full max-w-sm min-h-[540px] rounded-[36px] bg-gradient-to-br ${slideThemes[slide]} text-white p-5 shadow-2xl border-2 border-white/20 flex flex-col justify-between relative overflow-hidden`}
      >
        {/* Decorative Kinetic Circles (Zero blur for 60fps on old devices!) */}
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full border-[14px] border-white/10 pointer-events-none" />
        <div className="absolute -bottom-20 -left-16 w-56 h-56 rounded-full border-[14px] border-amber-300/10 pointer-events-none" />

        {/* Top Story Progress Bars + Header */}
        <div className="relative z-10 space-y-3">
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                onClick={() => setSlide(idx)}
                className="h-1.5 rounded-full bg-white/25 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    idx <= slide ? 'w-full bg-[#FFB800]' : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 bg-black/35 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-300 border border-amber-300/30">
              <Sparkles className="w-3 h-3" />
              <span>KNOWZA ÖZETİM • {slide + 1}/4</span>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 flex items-center justify-center text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Dynamic Spotify-Wrapped Story Slide */}
        <div className="relative z-10 my-auto py-4">
          {slide === 0 && (
            <div className="text-center space-y-4 animate-pop">
              <div className="mx-auto w-28 h-28 flex items-center justify-center relative">
                <div className="absolute inset-0 rounded-full bg-amber-400/25 border-2 border-amber-300/50" />
                <KnowzaAvatar
                  size="2xl"
                  animate="dance"
                  costume={stats.selectedCostume}
                  frameId={stats.equippedAvatarFrame ?? 'none'}
                  customBear={stats.customBear}
                  reaction="happy"
                />
              </div>
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-[#1ED760] text-slate-950 text-[10px] font-black tracking-widest uppercase">
                  {persona.badge}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-2 leading-tight">
                  {persona.title}
                </h2>
                <p className="text-xs font-semibold text-white/85 mt-2 leading-relaxed px-2">
                  {persona.desc}
                </p>
              </div>
              <div className="bg-black/30 rounded-2xl p-3 border border-white/15 inline-block">
                <span className="text-[11px] font-black text-amber-300">
                  🏆 Türkiye Çalışma Dilimin: İlk {persona.topPct}
                </span>
              </div>
            </div>
          )}

          {slide === 1 && (
            <div className="space-y-3.5 animate-pop">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200">
                  RAKAMLARLA PERFORMANSIN
                </span>
                <h2 className="text-2xl font-black leading-tight mt-0.5">
                  Bu Dönem Neler Başardın? 🔥
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-black/35 rounded-2xl p-3.5 border border-white/15">
                  <Flame className="w-5 h-5 text-amber-400 mb-1" />
                  <div className="text-2xl font-black text-white">{stats.streak || 0} Gün</div>
                  <div className="text-[10px] font-bold text-emerald-200 uppercase">Aktif Seri</div>
                </div>
                <div className="bg-black/35 rounded-2xl p-3.5 border border-white/15">
                  <Brain className="w-5 h-5 text-cyan-300 mb-1" />
                  <div className="text-2xl font-black text-white">{totalSolved}</div>
                  <div className="text-[10px] font-bold text-emerald-200 uppercase">Çözülen Soru</div>
                </div>
                <div className="bg-black/35 rounded-2xl p-3.5 border border-white/15">
                  <Trophy className="w-5 h-5 text-yellow-300 mb-1" />
                  <div className="text-2xl font-black text-white">{stats.xp || 0}</div>
                  <div className="text-[10px] font-bold text-emerald-200 uppercase">Toplam XP (Sv.{level})</div>
                </div>
                <div className="bg-black/35 rounded-2xl p-3.5 border border-white/15">
                  <Sparkles className="w-5 h-5 text-pink-300 mb-1" />
                  <div className="text-2xl font-black text-white">{studyMinutes} dk</div>
                  <div className="text-[10px] font-bold text-emerald-200 uppercase">Odaklı Çalışma</div>
                </div>
              </div>
            </div>
          )}

          {slide === 2 && (
            <div className="space-y-4 animate-pop">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  FAVORİ ALANIN & HAFIZA GÜCÜN
                </span>
                <h2 className="text-2xl font-black leading-tight mt-0.5">
                  {course.icon} {course.name}
                </h2>
              </div>

              <div className="bg-black/35 rounded-3xl p-4 border border-white/15 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white/80">Tamamlanan Dersler</span>
                  <span className="text-sm font-black text-amber-300">
                    {(stats.completedLessons || []).length} Ders ✓
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white/80">Soru Kaydır En İyi Kombo</span>
                  <span className="text-sm font-black text-orange-300">🔥 {bestCombo}x Seri</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white/80">1v1 Düello Reytingi</span>
                  <span className="text-sm font-black text-cyan-300">⚔️ {stats.eloRating || 1000} ELO</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white/80">Tekrar Bekleyen Hata</span>
                  <span className="text-sm font-black text-emerald-300">
                    {(stats.errorList || []).length === 0 ? 'Tertemiz! 🎯' : `${stats.errorList.length} Soru`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {slide === 3 && (
            <div className="text-center space-y-3.5 animate-pop">
              <div className="bg-black/45 rounded-3xl p-4 border-2 border-amber-300/60 space-y-3 shadow-xl">
                <div className="flex items-center justify-center gap-3">
                  <KnowzaAvatar
                    size="lg"
                    costume={stats.selectedCostume}
                    frameId={stats.equippedAvatarFrame ?? 'none'}
                    customBear={stats.customBear}
                    reaction="happy"
                  />
                  <div className="text-left min-w-0">
                    <span className="text-[10px] font-black text-amber-300 uppercase block">
                      KNOWZA 2026 ŞAMPİYON KARTI
                    </span>
                    <h3 className="text-lg font-black truncate">{identity.primary}</h3>
                    <span className="text-[11px] font-bold text-amber-200">{persona.title}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-center">
                  <div>
                    <div className="text-base font-black text-amber-300">🔥 {stats.streak || 0}</div>
                    <div className="text-[9px] font-bold text-white/75 uppercase">Gün Seri</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-emerald-300">⚡ {stats.xp || 0}</div>
                    <div className="text-[9px] font-bold text-white/75 uppercase">Toplam XP</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-cyan-300">⚔️ {stats.eloRating || 1000}</div>
                    <div className="text-[9px] font-bold text-white/75 uppercase">Arena ELO</div>
                  </div>
                </div>

                <div className="bg-amber-400/20 rounded-xl py-1.5 px-3 text-[11px] font-black text-amber-200 flex items-center justify-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  <span>Beni Knowza'da geçebilir misin?</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls: Prev / Share Story / Next */}
        <div className="relative z-10 space-y-2">
          {shareFeedback && (
            <div className="text-center text-[11px] font-black text-amber-200 bg-black/40 py-1.5 px-3 rounded-full">
              {shareFeedback}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={prevSlide}
              className="w-10 h-10 rounded-2xl bg-black/35 hover:bg-black/55 flex items-center justify-center text-white flex-shrink-0 active:scale-95 transition"
              title="Önceki Kart"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              onClick={() => handleShareOrDownload(false)}
              className="flex-1 min-w-0 py-3 px-3 rounded-2xl bg-[#FFB800] hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg border-b-4 border-[#B45309] active:border-b-0 active:translate-y-0.5 transition flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>STORY PAYLAŞ</span>
            </button>

            <button
              onClick={() => handleShareOrDownload(true)}
              className="w-10 h-10 rounded-2xl bg-black/35 hover:bg-black/55 flex items-center justify-center text-amber-300 flex-shrink-0 active:scale-95 transition"
              title="PNG Olarak İndir"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={nextSlide}
              className="w-10 h-10 rounded-2xl bg-black/35 hover:bg-black/55 flex items-center justify-center text-white flex-shrink-0 active:scale-95 transition"
              title="Sonraki Kart"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KnowzaWrappedModal;
