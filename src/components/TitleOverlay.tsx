import { Film, Globe, Music, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { COLOR_LABELS_EN, FACE_SHAPE_LABELS, UI_TEXT } from '../game/i18n';
import {
  BOOT_COLOR_OPTIONS,
  FACE_SHAPE_OPTIONS,
  HAIR_COLOR_OPTIONS,
  JACKET_COLOR_OPTIONS,
  type CharacterAppearance,
  type Gender,
  type Language,
} from '../game/types';
import { CharacterPreviewCard } from './CharacterPreviewCard';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  language: Language;
  playerName: string;
  gender: Gender;
  appearance: CharacterAppearance;
  muted: boolean;
  musicMuted: boolean;
  highScore: number;
  highestLevel: number;
  onlineCount: number;
  onLanguageChange: (lang: Language) => void;
  onNameChange: (name: string) => void;
  onGenderChange: (gender: Gender) => void;
  onAppearanceChange: (next: CharacterAppearance) => void;
  onStart: () => void;
  onOpenLeaderboard: () => void;
  onOpenFriends: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onReplayIntro: () => void;
}

export function TitleOverlay({
  language,
  playerName,
  gender,
  appearance,
  muted,
  musicMuted,
  highScore,
  highestLevel,
  onlineCount,
  onLanguageChange,
  onNameChange,
  onGenderChange,
  onAppearanceChange,
  onStart,
  onOpenLeaderboard,
  onOpenFriends,
  onToggleMute,
  onToggleMusic,
  onReplayIntro,
}: TitleOverlayProps) {
  const t = UI_TEXT[language];
  const isAr = language === 'ar';
  const swatchLabel = (opt: { id: string; label: string }) =>
    isAr ? opt.label : COLOR_LABELS_EN[opt.id] ?? opt.label;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between gap-2 p-2.5 sm:p-5 full-viewport overflow-y-auto pointer-events-none">
      {/* Minimal top strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-safe shrink-0">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-white/90 font-medium bg-[rgba(10,22,36,0.58)] px-3 py-1.5 rounded-lg border border-white/15">
          <span className="tabular-nums">
            {t.highScore}: {highScore}
          </span>
          <span aria-hidden="true" className="text-white/40">
            ·
          </span>
          <span className="tabular-nums">
            {t.levelPrefix}
            {highestLevel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => onLanguageChange(isAr ? 'en' : 'ar')}
            className="min-h-[40px] px-2.5 rounded-lg bg-[rgba(10,22,36,0.78)] hover:bg-[rgba(18,36,58,0.92)] border border-sky-400/45 text-sky-100 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-sky-300" />
            <span>{t.langSwitchBtn}</span>
          </button>
          <PWAInstallButton language={language} />
          <button
            type="button"
            onClick={onOpenFriends}
            className="min-h-[40px] px-3 rounded-lg bg-[rgba(10,28,46,0.78)] hover:bg-[rgba(16,44,72,0.92)] border border-sky-400/45 text-sky-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-sky-400" />
            <span>
              {t.friends} ({onlineCount})
            </span>
          </button>
          <button
            type="button"
            onClick={onReplayIntro}
            aria-label={t.replayIntro}
            title={t.replayIntro}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[rgba(10,22,36,0.68)] hover:bg-[rgba(18,36,58,0.85)] border border-sky-400/35 text-sky-200 flex items-center justify-center transition-colors"
          >
            <Film className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="min-h-[40px] px-3 rounded-lg bg-[rgba(10,22,36,0.68)] hover:bg-[rgba(18,36,58,0.85)] border border-white/20 text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">{t.leaderboard}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicMuted ? t.musicOn : t.musicOff}
            className={`min-h-[40px] min-w-[40px] rounded-lg border flex items-center justify-center transition-colors ${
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
            aria-label={muted ? t.unmute : t.mute}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[rgba(10,22,36,0.68)] hover:bg-[rgba(18,36,58,0.85)] border border-white/20 text-white flex items-center justify-center transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Title + Side-by-Side Live Character Customization Panel */}
      <div className="flex flex-col items-center gap-2 pb-safe my-auto">
        <div className="flex flex-col items-center text-center drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
          <svg
            width={isAr ? '256' : '340'}
            height="60"
            viewBox={isAr ? '0 0 280 68' : '0 0 380 68'}
            fill="none"
            className="max-w-[84vw] h-auto"
            aria-label={t.gameTitle}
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
              d={
                isAr
                  ? 'M94 22 L116 6 L132 18 L146 2 L168 18 L184 9 L194 22'
                  : 'M144 22 L166 6 L182 18 L196 2 L218 18 L234 9 L244 22'
              }
              stroke="url(#fireGrad)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x={isAr ? '140' : '190'}
              y="55"
              textAnchor="middle"
              fill="url(#iceGrad)"
              fontFamily="Cairo, sans-serif"
              fontWeight="800"
              fontSize={isAr ? '40' : '33'}
              letterSpacing="0"
            >
              {t.gameTitle}
            </text>
          </svg>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onStart();
          }}
          className="w-full max-w-[680px] rounded-2xl border border-white/20 bg-[rgba(11,22,36,0.88)] p-3 sm:p-4 shadow-2xl pointer-events-auto flex flex-col sm:flex-row items-center sm:items-stretch gap-3 sm:gap-4"
        >
          {/* Side A: Live Character Preview directly beside the options */}
          <div
            className={`flex flex-col items-center justify-center ${
              isAr ? 'sm:border-l sm:pl-4' : 'sm:border-r sm:pr-4'
            } sm:border-white/15`}
          >
            <CharacterPreviewCard
              language={language}
              playerName={playerName}
              gender={gender}
              appearance={appearance}
            />
          </div>

          {/* Side B: Name, Gender & Customization Controls */}
          <div className="flex-1 w-full flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <label
                  htmlFor="player-name"
                  className="block text-[11px] font-bold text-sky-200/90 mb-1"
                >
                  {t.playerNameLabel}
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder={t.playerNamePlaceholder}
                  className="w-full h-10 px-3 rounded-xl bg-[rgba(255,255,255,0.08)] border border-white/20 text-white placeholder-white/40 text-sm font-medium focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="sm:w-[152px]">
                <span className="block text-[11px] font-bold text-sky-200/90 mb-1">
                  {t.characterLabel}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onGenderChange('male')}
                    className={`h-10 rounded-xl border text-xs font-extrabold transition-colors ${
                      gender === 'male'
                        ? 'bg-sky-700 border-amber-400 text-white'
                        : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {t.male}
                  </button>
                  <button
                    type="button"
                    onClick={() => onGenderChange('female')}
                    className={`h-10 rounded-xl border text-xs font-extrabold transition-colors ${
                      gender === 'female'
                        ? 'bg-teal-700 border-amber-400 text-white'
                        : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {t.female}
                  </button>
                </div>
              </div>
            </div>

            {/* Hair Color */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-100 whitespace-nowrap w-[66px]">
                {t.hairColor}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap flex-1">
                {HAIR_COLOR_OPTIONS.map((opt) => {
                  const selected = appearance.hairColor.toLowerCase() === opt.hex.toLowerCase();
                  const lbl = swatchLabel(opt);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={lbl}
                      aria-label={`${t.hairColor} ${lbl}`}
                      onClick={() => onAppearanceChange({ ...appearance, hairColor: opt.hex })}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        selected
                          ? 'border-amber-400 scale-110 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                          : 'border-white/30 hover:scale-105'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Face Shape */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-100 whitespace-nowrap w-[66px]">
                {t.faceShape}
              </span>
              <div className="grid grid-cols-4 gap-1.5 flex-1">
                {FACE_SHAPE_OPTIONS.map((opt) => {
                  const selected = appearance.faceShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onAppearanceChange({ ...appearance, faceShape: opt.id })}
                      className={`min-h-[32px] rounded-lg border text-[11px] font-bold transition-colors ${
                        selected
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {FACE_SHAPE_LABELS[language][opt.id]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outfit / Jacket Color */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-100 whitespace-nowrap w-[66px]">
                {t.outfit}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap flex-1">
                {JACKET_COLOR_OPTIONS.map((opt) => {
                  const selected = appearance.jacketColor.toLowerCase() === opt.hex.toLowerCase();
                  const lbl = swatchLabel(opt);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={lbl}
                      aria-label={`${t.outfit} ${lbl}`}
                      onClick={() => onAppearanceChange({ ...appearance, jacketColor: opt.hex })}
                      className={`w-7 h-7 rounded-lg border-2 transition-transform ${
                        selected
                          ? 'border-amber-400 scale-110 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                          : 'border-white/30 hover:scale-105'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Boots / Shoes Color */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-100 whitespace-nowrap w-[66px]">
                {t.shoes}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap flex-1">
                {BOOT_COLOR_OPTIONS.map((opt) => {
                  const selected = appearance.bootColor.toLowerCase() === opt.hex.toLowerCase();
                  const lbl = swatchLabel(opt);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={lbl}
                      aria-label={`${t.shoes} ${lbl}`}
                      onClick={() => onAppearanceChange({ ...appearance, bootColor: opt.hex })}
                      className={`w-7 h-7 rounded-lg border-2 transition-transform ${
                        selected
                          ? 'border-amber-400 scale-110 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                          : 'border-white/30 hover:scale-105'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="mt-1 w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display font-extrabold text-base sm:text-lg transition-all shadow-lg"
            >
              {t.startAdventure}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
