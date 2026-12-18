import type { Gender, LeaderboardEntry, PersistedProgress, ToolId } from './types';

const STORAGE_KEY = 'siraa_alhayah_progress_v2';

const DEFAULT_TOOLS: ToolId[] = ['axe', 'pickaxe', 'spear', 'hammer'];
const DEFAULT_OUTFITS: string[] = ['default'];

const SEED_LEADERBOARD: LeaderboardEntry[] = [
  { name: 'عمر الشمالي', gender: 'male', score: 2450, coins: 680, level: 4, capturedBases: 6 },
  { name: 'سارة الجليدية', gender: 'female', score: 1980, coins: 510, level: 3, capturedBases: 4 },
  { name: 'خالد الصياد', gender: 'male', score: 1420, coins: 390, level: 3, capturedBases: 3 },
  { name: 'نورة القطب', gender: 'female', score: 960, coins: 240, level: 2, capturedBases: 2 },
  { name: 'فهد الثلج', gender: 'male', score: 540, coins: 120, level: 1, capturedBases: 1 },
];

export function loadProgress(): PersistedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('siraa_alhayah_progress_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
      const ownedTools = Array.isArray(parsed.ownedTools)
        ? Array.from(new Set([...DEFAULT_TOOLS, ...parsed.ownedTools]))
        : [...DEFAULT_TOOLS];
      const ownedOutfits = Array.isArray(parsed.ownedOutfits)
        ? Array.from(new Set([...DEFAULT_OUTFITS, ...parsed.ownedOutfits]))
        : [...DEFAULT_OUTFITS];
      return {
        playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim() ? parsed.playerName : 'طارق',
        gender: parsed.gender === 'female' ? 'female' : 'male',
        highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
        highestLevel: typeof parsed.highestLevel === 'number' ? parsed.highestLevel : 1,
        totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : 0,
        totalCaptured: typeof parsed.totalCaptured === 'number' ? parsed.totalCaptured : 0,
        ownedTools,
        ownedOutfits,
        activeOutfit: typeof parsed.activeOutfit === 'string' ? parsed.activeOutfit : 'default',
        leaderboard:
          Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0
            ? parsed.leaderboard
            : SEED_LEADERBOARD,
      };
    }
  } catch {
    // Ignore storage access errors
  }
  return {
    playerName: 'طارق',
    gender: 'male',
    highScore: 0,
    highestLevel: 1,
    totalCoins: 0,
    totalCaptured: 0,
    ownedTools: [...DEFAULT_TOOLS],
    ownedOutfits: [...DEFAULT_OUTFITS],
    activeOutfit: 'default',
    leaderboard: SEED_LEADERBOARD,
  };
}

export function saveProgress(progress: PersistedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors
  }
}

export function updateLeaderboard(
  current: PersistedProgress,
  playerName: string,
  gender: Gender,
  score: number,
  coins: number,
  level: number,
  capturedBases: number,
  ownedTools?: ToolId[],
  ownedOutfits?: string[],
  activeOutfit?: string
): PersistedProgress {
  const others = current.leaderboard.filter((e) => !e.isPlayer && e.name !== playerName);
  const entry: LeaderboardEntry = {
    name: playerName,
    gender,
    score: Math.max(score, current.highScore),
    coins: Math.max(coins, current.totalCoins),
    level: Math.max(level, current.highestLevel),
    capturedBases: Math.max(capturedBases, current.totalCaptured),
    isPlayer: true,
  };

  const merged = [...others, entry].sort((a, b) => b.score - a.score).slice(0, 8);

  const next: PersistedProgress = {
    playerName,
    gender,
    highScore: entry.score,
    highestLevel: entry.level,
    totalCoins: entry.coins,
    totalCaptured: entry.capturedBases,
    ownedTools: ownedTools ?? current.ownedTools,
    ownedOutfits: ownedOutfits ?? current.ownedOutfits,
    activeOutfit: activeOutfit ?? current.activeOutfit,
    leaderboard: merged,
  };
  saveProgress(next);
  return next;
}
