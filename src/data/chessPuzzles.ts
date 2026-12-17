export interface ChessPuzzle {
  id: string;
  title: string;
  category: 'mat' | 'catal' | 'acmaz' | 'sis' | 'oyun_sonu';
  difficulty: 'Kolay' | 'Orta' | 'Usta';
  fen: string;
  solutionUci: string; // e.g. "f3f7" or "e7e8q"
  hint: string;
  explanation: string;
  xpReward: number;
}

export const CHESS_PUZZLES: ChessPuzzle[] = [
  {
    id: 'cp-1',
    title: 'Çoban Matı Bitirişi',
    category: 'mat',
    difficulty: 'Kolay',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solutionUci: 'h5f7',
    hint: 'Rakip şahın en zayıf karesi f7! Fil C4 karesinden o noktayı zaten koruyor.',
    explanation: 'Vezir f7 karesine giderek (Vxf7#) Filin desteğiyle Çoban Matı yapar!',
    xpReward: 25,
  },
  {
    id: 'cp-2',
    title: '8. Yatay Koridor Matı',
    category: 'mat',
    difficulty: 'Kolay',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solutionUci: 'e1e8',
    hint: 'Siyah şah kendi piyonlarının arkasında sıkışmış! Son yataya in.',
    explanation: 'Kale e8 karesine indiğinde (Ke8#) siyah şahın kaçacak karesi kalmaz — klasik Koridor Matı!',
    xpReward: 25,
  },
  {
    id: 'cp-3',
    title: 'Kraliyet At Çatalı',
    category: 'catal',
    difficulty: 'Kolay',
    fen: '4k3/8/8/8/4N1q1/8/8/4K3 w - - 0 1',
    solutionUci: 'e4f6',
    hint: 'Atını f6 karesine sıçratırsan aynı anda hem e8 Şahına hem g4 Vezirine saldırırsın!',
    explanation: 'Af6+! Kraliyet çatalıyla hem Şahı hem Veziri aynı anda tehdit edip Veziri kazanırsın!',
    xpReward: 30,
  },
  {
    id: 'cp-4',
    title: 'At Çatalı (Şah + Kale)',
    category: 'catal',
    difficulty: 'Kolay',
    fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
    solutionUci: 'd5c7',
    hint: 'Atını öyle bir kareye sıçrat ki hem a8 Kalesine hem e8 Şahına aynı anda şah çeksin!',
    explanation: 'Ac7+ hem siyah Şaha hem a8 Kalesine çatal atar; Şah kaçınca Kale bedava düşer!',
    xpReward: 30,
  },
  {
    id: 'cp-5',
    title: 'Boğmaca Matı (Smothered)',
    category: 'mat',
    difficulty: 'Orta',
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    solutionUci: 'g5f7',
    hint: 'Siyah şah h8 köşesinde kendi taşlarıyla çevrili! Atı f7 karesine sıçrat.',
    explanation: 'Af7#! Şah kendi Kale ve piyonları arasında sıkıştığı için At tek başına Boğmaca Matı yapar!',
    xpReward: 35,
  },
  {
    id: 'cp-6',
    title: 'Arap Matı (Kale + At)',
    category: 'mat',
    difficulty: 'Orta',
    fen: '7k/8/5N2/8/8/8/6R1/6K1 w - - 0 1',
    solutionUci: 'g2g8',
    hint: 'At h7 ve e8 kaçış karelerini tutuyor. Kaleyi g8 karesine indirerek matı tamamla!',
    explanation: 'Kg8#! At Kaleyi korur ve h7 karesini kapatır; Kale son yatayda Arap Matı yapar!',
    xpReward: 35,
  },
  {
    id: 'cp-7',
    title: 'Ölümcül Fil Açmazı',
    category: 'acmaz',
    difficulty: 'Orta',
    fen: '4k3/4q3/8/8/8/8/1B6/4R1K1 w - - 0 1',
    solutionUci: 'b2f6',
    hint: 'Siyah Vezir Şahının önünde e-dikeyinde zaten kale tarafından açmazda! Vezire saldır.',
    explanation: 'Ff6! hamlesiyle siyah Vezir Şahının önünden çekilemez ve Kale/Fil baskısıyla düşer!',
    xpReward: 35,
  },
  {
    id: 'cp-8',
    title: 'Kale Şişi (Skewer)',
    category: 'sis',
    difficulty: 'Orta',
    fen: '8/4k2q/8/8/8/8/8/R5K1 w - - 0 1',
    solutionUci: 'a1a7',
    hint: 'Siyah Şah ve Vezir aynı yatayda! Kale ile 7. yataya çıkıp Şaha saldır.',
    explanation: 'Ka7+! Şah çekerek Şahı kaçmaya zorlar ve arkasındaki h7 Vezirini şişle kazanırsın!',
    xpReward: 35,
  },
  {
    id: 'cp-9',
    title: 'Piyon Terfisi & Mat',
    category: 'oyun_sonu',
    difficulty: 'Orta',
    fen: '6k1/4P3/5K2/8/8/8/8/8 w - - 0 1',
    solutionUci: 'e7e8q',
    hint: 'e7 piyonunu 8. yataya sürüp Vezire çevir!',
    explanation: 'e8=V+! Vezir terfisiyle Şah çekip oyun sonunu kesin galibiyete dönüştürürsün!',
    xpReward: 30,
  },
  {
    id: 'cp-10',
    title: 'Vezir + Kale Merdiven Matı',
    category: 'mat',
    difficulty: 'Kolay',
    fen: '3k4/R7/8/1Q6/8/8/8/4K3 w - - 0 1',
    solutionUci: 'b5b8',
    hint: '7. yatayı Kale kesiyor; Vezir ile 8. yataya çıkarak merdiveni tamamla!',
    explanation: 'Vb8#! Kale 7. yatayı tuttuğu için Şah aşağı inemez, 8. yatayda Vezir matı tamamlar!',
    xpReward: 25,
  },
];
