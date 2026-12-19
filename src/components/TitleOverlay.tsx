import { Film, Music, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import type { Gender } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  playerName: string;
  gender: Gender;
  muted: boolean;
  musicMuted: boolean;
  highScore: number;
  highestLevel: number;
  onlineCount: number;
  onNameChange: (name: string) => void;
  onGenderChange: (gender: Gender) => void;
  onStart: () => void;
  onOpenLeaderboard: () => void;
  onOpenFriends: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onReplayIntro: () => void;
}

export function TitleOverlay({
  playerName,
  gender,
  muted,
  musicMuted,
  highScore,
  highestLevel,
  onlineCount,
  onNameChange,
  onGenderChange,
  onStart,
  onOpenLeaderboard,
  onOpenFriends,
  onToggleMute,
  onToggleMusic,
  onReplayIntro,
}: TitleOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between gap-2 p-3 sm:p-6 full-viewport overflow-y-auto pointer-events-none"
    >
      {/* Minimal top strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-safe shrink-0">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-white/90 font-medium bg-[rgba(10,22,36,0.58)] px-3 py-1.5 rounded-lg border border-white/15">
          <span className="tabular-nums">أعلى نقاط: {highScore}</span>
          <span aria-hidden="true" className="text-white/40">·</span>
          <span className="tabular-nums">م{highestLevel}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenFriends}
            className="min-h-[42px] px-3 rounded-lg bg-[rgba(10,28,46,0.78)] hover:bg-[rgba(16,44,72,0.92)] border border-sky-400/45 text-sky-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-sky-400" />
            <span>أصدقاء ({onlineCount})</span>
          </button>
          <button
            type="button"
            onClick={onReplayIntro}
            aria-label="عرض المقدمة"
            title="عرض المقدمة"
            className="min-h-[42px] min-w-[42px] rounded-lg bg-[rgba(10,22,36,0.68)] hover:bg-[rgba(18,36,58,0.85)] border border-sky-400/35 text-sky-200 flex items-center justify-center transition-colors"
          >
            <Film className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="min-h-[42px] px-3 rounded-lg bg-[rgba(10,22,36,0.68)] hover:bg-[rgba(18,36,58,0.85)] border border-white/20 text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">المتنافسون</span>
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicMuted ? 'تشغيل الموسيقى' : 'إيقاف الموسيقى'}
            className={`min-h-[42px] min-w-[42px] rounded-lg border flex items-center justify-center transition-colors ${
              musicMuted
                ? 'bg-[rgba(10,22,36,0.68)] border-white/15 text-white/45'
                : 'bg-[rgba(10,22,36,0.68)] border-amber-400/45 text-amber-300'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="min-h-[42px] min-w-[42px] rounded-lg bg-[rgba(10,22,36,0.68)] hover:bg-[rgba(18,36,58,0.85)] border border-white/20 text-white flex items-center justify-center transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Bottom-docked Entry Panel leaving the live 3D arctic scene wide open */}
      <div className="flex flex-col items-center gap-3.5 pb-safe">
        <div className="flex flex-col items-center text-center drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
          <svg
            width="280"
            height="68"
            viewBox="0 0 280 68"
            fill="none"
            className="max-w-[82vw] h-auto"
            aria-label="صراع الحياة"
          >
            <defs>
              <linearGradient id="iceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#bae6fd" />
              </linearGradient>
              <linearGradient id="fireGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#fb923c" />
              </linearGradient>
            </defs>
            <path
              d="M94 22 L116 6 L132 18 L146 2 L168 18 L184 9 L194 22"
              stroke="url(#fireGrad)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="140"
              y="55"
              textAnchor="middle"
              fill="url(#iceGrad)"
              fontFamily="Cairo, sans-serif"
              fontWeight="800"
              fontSize="40"
              letterSpacing="0"
            >
              صراع الحياة
            </text>
          </svg>
          <p className="text-sm sm:text-base text-sky-100/95 font-medium -mt-1">
            أسلحة آلية · دفاعات وجنود · لعب جماعي أونلاين
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onStart();
          }}
          className="w-full max-w-md rounded-2xl border border-white/20 bg-[rgba(11,22,36,0.82)] p-4 shadow-2xl pointer-events-auto flex flex-col gap-3"
        >
          <div>
            <label htmlFor="player-name" className="block text-xs font-medium text-sky-200/90 mb-1.5">
              اسم اللاعب (يظهر للأصدقاء عند دعوتك)
            </label>
            <input
              id="player-name"
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="اكتب اسمك هنا..."
              className="w-full h-11 px-3.5 rounded-xl bg-[rgba(255,255,255,0.08)] border border-white/20 text-white placeholder-white/40 text-base font-medium focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onGenderChange('male')}
              className={`min-h-[44px] rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                gender === 'male'
                  ? 'bg-sky-700/85 border-amber-400 text-white'
                  : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
              }`}
            >
              <span>رجل</span>
            </button>
            <button
              type="button"
              onClick={() => onGenderChange('female')}
              className={`min-h-[44px] rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                gender === 'female'
                  ? 'bg-teal-700/85 border-amber-400 text-white'
                  : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
              }`}
            >
              <span>امرأة</span>
            </button>
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display font-extrabold text-lg transition-all shadow-lg"
          >
            ابدأ المغامرة
          </button>
        </form>

        <p className="text-xs text-white/70 font-medium text-center">
          الجوال: عصا الحركة يساراً وأزرار الإطلاق والبناء يميناً · الحاسوب: WASD حركة · Space إطلاق/جمع · E بناء
        </p>
      </div>
    </div>
  );
}
