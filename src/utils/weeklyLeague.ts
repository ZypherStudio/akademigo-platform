export interface LeagueDivisionInfo {
  index: number;
  nameTr: string;
  nameEn: string;
  emoji: string;
  gradient: string;
  top1Gems: number;
  top2Gems: number;
  top3Gems: number;
}

export const LEAGUE_DIVISIONS: LeagueDivisionInfo[] = [
  {
    index: 0,
    nameTr: 'Bronz Kümesi',
    nameEn: 'Bronze Division',
    emoji: '🥉',
    gradient: 'from-amber-700 via-orange-600 to-amber-800',
    top1Gems: 300,
    top2Gems: 200,
    top3Gems: 150,
  },
  {
    index: 1,
    nameTr: 'Gümüş Kümesi',
    nameEn: 'Silver Division',
    emoji: '🥈',
    gradient: 'from-slate-500 via-slate-600 to-indigo-700',
    top1Gems: 400,
    top2Gems: 260,
    top3Gems: 180,
  },
  {
    index: 2,
    nameTr: 'Altın Kümesi',
    nameEn: 'Gold Division',
    emoji: '🥇',
    gradient: 'from-amber-500 via-yellow-500 to-orange-600',
    top1Gems: 550,
    top2Gems: 350,
    top3Gems: 250,
  },
  {
    index: 3,
    nameTr: 'Elmas Ligi',
    nameEn: 'Diamond League',
    emoji: '💎',
    gradient: 'from-cyan-600 via-blue-600 to-indigo-700',
    top1Gems: 750,
    top2Gems: 500,
    top3Gems: 350,
  },
  {
    index: 4,
    nameTr: 'Şampiyonlar Arenası',
    nameEn: 'Champions Arena',
    emoji: '👑',
    gradient: 'from-purple-700 via-fuchsia-600 to-amber-500',
    top1Gems: 1000,
    top2Gems: 650,
    top3Gems: 450,
  },
];

export function getDivisionInfo(divisionIndex?: number): LeagueDivisionInfo {
  const safe = Math.max(0, Math.min(LEAGUE_DIVISIONS.length - 1, divisionIndex ?? 0));
  return LEAGUE_DIVISIONS[safe];
}

export function getIsoWeekKey(date: Date = new Date()): string {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getLeagueWeekCountdown(now: Date = new Date()): { days: number; hours: number; labelTr: string } {
  const day = now.getDay(); // 0 Sun .. 6 Sat
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() + daysUntilMonday);
  endOfWeek.setHours(0, 0, 0, 0);
  const diffMs = Math.max(0, endOfWeek.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return {
    days,
    hours,
    labelTr: days > 0 ? `${days} Gün ${hours} Saat` : `${Math.max(1, hours)} Saat`,
  };
}

export function evaluateWeeklyLeagueOutcome(
  divisionIndex: number,
  weeklyXp: number
): {
  estimatedRank: number;
  rewardGems: number;
  rewardXp: number;
  outcome: 'promoted' | 'safe' | 'demoted';
  nextDivisionIndex: number;
  newDivisionName: string;
} {
  const div = getDivisionInfo(divisionIndex);
  // Cohort benchmark scaled reasonably by division so consistent learners promote while 0 XP demotes
  const baseThreshold = 150 + divisionIndex * 100;
  let rank = 6;
  if (weeklyXp >= baseThreshold * 2.2) rank = 1;
  else if (weeklyXp >= baseThreshold * 1.6) rank = 2;
  else if (weeklyXp >= baseThreshold * 1.1) rank = 3;
  else if (weeklyXp >= baseThreshold * 0.6) rank = 4;
  else if (weeklyXp >= 40) rank = 5;
  else rank = 7;

  const outcome: 'promoted' | 'safe' | 'demoted' =
    rank <= 3 ? 'promoted' : rank >= 7 && divisionIndex > 0 ? 'demoted' : 'safe';

  const nextDivisionIndex =
    outcome === 'promoted'
      ? Math.min(LEAGUE_DIVISIONS.length - 1, divisionIndex + 1)
      : outcome === 'demoted'
      ? Math.max(0, divisionIndex - 1)
      : divisionIndex;

  const rewardGems =
    rank === 1
      ? div.top1Gems
      : rank === 2
      ? div.top2Gems
      : rank === 3
      ? div.top3Gems
      : outcome === 'safe'
      ? 50
      : 20;

  const rewardXp = rank === 1 ? 100 : rank === 2 ? 60 : rank === 3 ? 40 : 15;

  return {
    estimatedRank: rank,
    rewardGems,
    rewardXp,
    outcome,
    nextDivisionIndex,
    newDivisionName: getDivisionInfo(nextDivisionIndex).nameTr,
  };
}
