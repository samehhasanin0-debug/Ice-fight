import { useEffect, useRef, useState } from 'react';
import {
  Axe,
  BrickWall,
  Coins,
  Crosshair,
  Eye,
  Flame,
  Hammer,
  Heart,
  Home,
  Music,
  Pause,
  Pickaxe,
  Shield,
  ShoppingBag,
  SkipForward,
  Snowflake,
  Sword,
  Swords,
  Trophy,
  Users,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { IntroCinematic } from './components/IntroCinematic';
import { LanguageGate } from './components/LanguageGate';
import { Minimap } from './components/Minimap';
import { MobileJoystick } from './components/MobileJoystick';
import {
  FriendsModal,
  GameOverModal,
  LeaderboardModal,
  LevelCompleteModal,
  PauseModal,
  ShopModal,
} from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { audio } from './game/audio';
import { ArcticSurvivalEngine } from './game/engine';
import {
  applyDocumentLanguage,
  MUSIC_TRACK_LABELS_BY_LANG,
  TOOL_LABELS_BY_LANG,
  UI_TEXT,
} from './game/i18n';
import { MultiplayerClient } from './game/multiplayer';
import { loadProgress, saveProgress, updateLeaderboard } from './game/storage';
import { warmUpTTS } from './game/tts';
import {
  SHELTER_STAGES,
  TOOL_SPECS,
  type CharacterAppearance,
  type FriendInvite,
  type Gender,
  type HudSnapshot,
  type Language,
  type OnlinePlayerInfo,
  type PersistedProgress,
  type ToolId,
} from './game/types';

const TOOL_ICONS: { id: ToolId; icon: typeof Axe }[] = [
  { id: 'axe', icon: Axe },
  { id: 'pickaxe', icon: Pickaxe },
  { id: 'spear', icon: Sword },
  { id: 'hammer', icon: Hammer },
  { id: 'smg', icon: Crosshair },
  { id: 'rifle', icon: Crosshair },
  { id: 'lmg', icon: Crosshair },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ArcticSurvivalEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);

  const [progress, setProgress] = useState<PersistedProgress>(() => loadProgress());
  const [language, setLanguage] = useState<Language>(() => loadProgress().language ?? 'ar');
  const [showLangGate, setShowLangGate] = useState(true);
  const [draftName, setDraftName] = useState<string>(() => loadProgress().playerName);
  const [draftGender, setDraftGender] = useState<Gender>(() => loadProgress().gender);
  const [draftAppearance, setDraftAppearance] = useState<CharacterAppearance>(
    () => loadProgress().appearance
  );
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showIntro, setShowIntro] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showFriends, setShowFriends] = useState(false);

  const t = UI_TEXT[language];
  const isAr = language === 'ar';

  useEffect(() => {
    applyDocumentLanguage(language);
  }, [language]);

  // Multiplayer state
  const [mpConnected, setMpConnected] = useState(false);
  const [mpSelfId, setMpSelfId] = useState('');
  const [mpRoomId, setMpRoomId] = useState('');
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerInfo[]>([]);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<FriendInvite | null>(null);

  const draftNameRef = useRef(draftName);
  const draftGenderRef = useRef(draftGender);
  const draftAppearanceRef = useRef(draftAppearance);
  useEffect(() => {
    draftNameRef.current = draftName;
    draftGenderRef.current = draftGender;
    draftAppearanceRef.current = draftAppearance;
  }, [draftName, draftGender, draftAppearance]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = loadProgress();

    const mp = new MultiplayerClient({
      onStatus: (connected, selfId, roomId) => {
        setMpConnected(connected);
        setMpSelfId(selfId);
        setMpRoomId(roomId);
      },
      onOnlineList: (players) => {
        setOnlinePlayers(players);
      },
      onInviteReceived: (invite) => {
        setIncomingInvite(invite);
        audio.playInvitePing();
      },
      onInviteResult: (_ok, message) => {
        setInviteStatus(message);
        window.setTimeout(() => setInviteStatus(null), 4000);
      },
      onRoomPeers: (peers) => {
        engineRef.current?.setRemotePeers(peers);
      },
      onPeerState: (peer) => {
        engineRef.current?.updateRemotePeer(peer);
      },
      onPeerShot: (shot) => {
        engineRef.current?.spawnRemoteShot(shot);
      },
    });
    mp.register(initial.playerName, initial.gender, initial.activeOutfit);
    mpRef.current = mp;

    const engine = new ArcticSurvivalEngine(
      container,
      {
        name: initial.playerName,
        gender: initial.gender,
        appearance: initial.appearance,
        ownedTools: initial.ownedTools,
        ownedOutfits: initial.ownedOutfits,
        activeOutfit: initial.activeOutfit,
      },
      {
        onHud: (snapshot) => {
          setHud(snapshot);
        },
        onPersist: (score, coins, level, totalCaptured, ownedTools, ownedOutfits, activeOutfit) => {
          setProgress((prev) =>
            updateLeaderboard(
              prev,
              draftNameRef.current || prev.playerName,
              draftGenderRef.current,
              score,
              coins,
              level,
              totalCaptured,
              ownedTools,
              ownedOutfits,
              activeOutfit,
              draftAppearanceRef.current
            )
          );
          mpRef.current?.register(draftNameRef.current || initial.playerName, draftGenderRef.current, activeOutfit);
        },
        onLocalSync: (state) => {
          mpRef.current?.sendState(state);
        },
        onLocalShot: (shot) => {
          mpRef.current?.sendShot(shot);
        },
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      mp.dispose();
      engineRef.current = null;
      mpRef.current = null;
    };
  }, []);

  const applyLanguageChoice = (nextLang: Language, launchIntro = false) => {
    audio.unlock();
    warmUpTTS();
    setLanguage(nextLang);
    applyDocumentLanguage(nextLang);
    // Keep custom name, swap only default Arabic/English placeholder name
    if (nextLang === 'en' && (draftName === 'طارق' || !draftName.trim())) {
      setDraftName('Tarek');
    } else if (nextLang === 'ar' && (draftName === 'Tarek' || !draftName.trim())) {
      setDraftName('طارق');
    }
    setProgress((prev) => {
      const updated: PersistedProgress = { ...prev, language: nextLang };
      saveProgress(updated);
      return updated;
    });
    if (launchIntro) {
      setShowLangGate(false);
      setShowIntro(true);
    }
  };

  const handleNameChange = (name: string) => {
    setDraftName(name);
    engineRef.current?.setCharacterPreview(name, draftGender, draftAppearance);
    mpRef.current?.register(
      name.trim() || t.defaultName,
      draftGender,
      hud?.activeOutfit || progress.activeOutfit
    );
  };

  const handleGenderChange = (gender: Gender) => {
    setDraftGender(gender);
    engineRef.current?.setCharacterPreview(draftName, gender, draftAppearance);
    mpRef.current?.register(
      draftName.trim() || t.defaultName,
      gender,
      hud?.activeOutfit || progress.activeOutfit
    );
  };

  const handleAppearanceChange = (next: CharacterAppearance) => {
    setDraftAppearance(next);
    engineRef.current?.setCharacterPreview(draftName, draftGender, next);
    setProgress((prev) => {
      const updated: PersistedProgress = {
        ...prev,
        language,
        playerName: draftName.trim() || prev.playerName,
        gender: draftGender,
        appearance: next,
      };
      saveProgress(updated);
      return updated;
    });
  };

  const handleStart = () => {
    const finalName = draftName.trim() || t.defaultName;
    setDraftName(finalName);
    setShowShop(false);
    setShowLeaderboard(false);
    setProgress((prev) => {
      const updated: PersistedProgress = {
        ...prev,
        language,
        playerName: finalName,
        gender: draftGender,
        appearance: draftAppearance,
      };
      saveProgress(updated);
      return updated;
    });
    mpRef.current?.register(finalName, draftGender, hud?.activeOutfit || progress.activeOutfit);
    engineRef.current?.startNewGame(finalName, draftGender, draftAppearance);
  };

  const handleAcceptInvite = () => {
    if (!incomingInvite) return;
    mpRef.current?.acceptInvite(incomingInvite.roomId);
    setIncomingInvite(null);
    if (hud?.phase === 'title') {
      engineRef.current?.startNewGame(draftName.trim() || t.defaultName, draftGender, draftAppearance);
    }
  };

  const nextStageSpec =
    hud && hud.shelterStage < SHELTER_STAGES.length - 1
      ? SHELTER_STAGES[hud.shelterStage + 1]
      : null;

  const canBuildNow = Boolean(
    hud &&
      nextStageSpec &&
      hud.resources.wood >= nextStageSpec.wood &&
      hud.resources.stone >= nextStageSpec.stone &&
      hud.resources.fur >= nextStageSpec.fur
  );

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const warmPct = hud ? Math.max(0, Math.min(100, (hud.warmth / hud.maxWarmth) * 100)) : 100;
  const frostOpacity = hud && hud.phase === 'playing' ? Math.max(0, (48 - hud.warmth) / 48) * 0.9 : 0;
  const activeIsGun = hud ? Boolean(TOOL_SPECS[hud.activeTool]?.isGun) : false;

  const visibleToolButtons = TOOL_ICONS.filter(
    (tb) => !TOOL_SPECS[tb.id].isGun || (hud?.ownedTools.includes(tb.id) ?? false)
  );

  return (
    <div
      className="fixed inset-0 w-full full-viewport overflow-hidden bg-[#0d1929]"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Atmospheric weather & damage vignettes */}
      {hud && hud.phase === 'playing' && (
        <>
          <div
            className="blizzard-overlay fixed inset-0 z-10 pointer-events-none transition-opacity duration-500"
            style={{ opacity: hud.blizzardIntensity * 0.85 }}
          />
          <div
            className="frost-vignette fixed inset-0 z-10 pointer-events-none transition-opacity duration-300"
            style={{ opacity: frostOpacity }}
          />
          <div
            className="damage-vignette fixed inset-0 z-10 pointer-events-none"
            style={{ opacity: hud.damageFlash }}
          />
        </>
      )}

      {/* Live Incoming Friend Invite Banner */}
      {incomingInvite && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-sm rounded-2xl border border-sky-400 bg-[rgba(10,28,46,0.96)] p-3.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-sky-300">{t.onlineInviteTitle}</div>
            <div className="text-sm font-extrabold text-white truncate">
              {incomingInvite.fromName} {t.invitingYou}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleAcceptInvite}
              className="min-h-[38px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              {t.accept}
            </button>
            <button
              type="button"
              onClick={() => setIncomingInvite(null)}
              className="min-h-[38px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
            >
              {t.decline}
            </button>
          </div>
        </div>
      )}

      {/* Opening Language Chooser (Arabic Fusha / English) before Intro Film */}
      {showLangGate && <LanguageGate onSelect={(lang) => applyLanguageChoice(lang, true)} />}

      {/* Opening Studio Logo + Short Cinematic Film */}
      {!showLangGate && showIntro && (
        <IntroCinematic language={language} onComplete={() => setShowIntro(false)} />
      )}

      {/* Title Screen */}
      {!showLangGate && !showIntro && hud && hud.phase === 'title' && (
        <TitleOverlay
          language={language}
          playerName={draftName}
          gender={draftGender}
          appearance={draftAppearance}
          muted={hud.muted}
          musicMuted={hud.musicMuted}
          highScore={progress.highScore}
          highestLevel={progress.highestLevel}
          onlineCount={Math.max(0, onlinePlayers.filter((p) => p.id !== mpSelfId).length)}
          onLanguageChange={(lang) => applyLanguageChoice(lang, false)}
          onNameChange={handleNameChange}
          onGenderChange={handleGenderChange}
          onAppearanceChange={handleAppearanceChange}
          onStart={handleStart}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenFriends={() => setShowFriends(true)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMusic={() => engineRef.current?.toggleMusicMute()}
          onReplayIntro={() => setShowIntro(true)}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.phase === 'playing' && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          {/* First-Person Center Crosshair / Reticle */}
          {hud.cameraMode === 'first' && (
            <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20">
              <div className="relative w-7 h-7 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
                <div className="absolute top-0 w-0.5 h-2 bg-white/85 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                <div className="absolute bottom-0 w-0.5 h-2 bg-white/85 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                <div className="absolute left-0 h-0.5 w-2 bg-white/85 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                <div className="absolute right-0 h-0.5 w-2 bg-white/85 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
              </div>
            </div>
          )}

          {/* Projected Online Friend Overhead Labels */}
          {hud.remotePlayerMarkers.map((fp) =>
            fp.visible ? (
              <div
                key={fp.id}
                className="fixed -translate-x-1/2 -translate-y-full pointer-events-none px-2 py-0.5 rounded-md bg-sky-900/90 border border-sky-300/70 text-[11px] font-bold text-white shadow whitespace-nowrap"
                style={{ left: `${fp.screenX}%`, top: `${fp.screenY}%` }}
              >
                {fp.name} · {fp.distance}
                {t.mUnit}
              </div>
            ) : null
          )}

          {/* Projected Rival Shelter Labels */}
          {hud.rivalMarkers.map((rm) =>
            rm.visible ? (
              <div
                key={rm.id}
                className="fixed -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center gap-0.5"
                style={{ left: `${rm.screenX}%`, top: `${rm.screenY}%` }}
              >
                <div
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap shadow border ${
                    rm.captured
                      ? 'bg-emerald-900/90 border-emerald-400/70 text-emerald-100'
                      : 'bg-[rgba(22,16,24,0.86)] border-rose-400/70 text-rose-100'
                  }`}
                >
                  {rm.captured
                    ? `${t.yourShelter} · ${rm.name}`
                    : `${rm.name} · ${rm.distance}${t.mUnit}`}
                </div>
                {!rm.captured && (
                  <div className="w-16 h-1.5 rounded-full bg-slate-950/85 overflow-hidden border border-white/25">
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${Math.max(0, (rm.hp / rm.maxHp) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ) : null
          )}

          {/* Projected Floating Callouts */}
          {hud.callouts.map((c) => (
            <div
              key={c.id}
              className="fixed -translate-x-1/2 -translate-y-1/2 font-display text-sm font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] whitespace-nowrap pointer-events-none"
              style={{ left: `${c.x}%`, top: `${c.y}%`, color: c.color }}
            >
              {c.text}
            </div>
          ))}

          {/* Top Perimeter HUD */}
          <div className="flex items-start justify-between gap-2 p-2.5 sm:p-4 pt-safe px-safe">
            {/* Right cluster (RTL start): Vitals + Points/Coins + Wall HP */}
            <div className="flex flex-col gap-1.5 min-w-[162px] sm:min-w-[215px]">
              <div className="rounded-xl border border-white/20 bg-[rgba(10,22,36,0.82)] p-2 shadow-lg">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-white truncate max-w-[100px]">{hud.playerName}</span>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {t.levelPrefix}
                    {hud.level}
                  </span>
                </div>

                {/* Health Bar */}
                <div className="flex items-center gap-1.5 mb-1">
                  <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <div className="flex-1 h-2.5 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div className="h-full bg-rose-500 transition-all duration-150" style={{ width: `${hpPct}%` }} />
                  </div>
                  <span className="text-[11px] font-bold tabular-nums text-white w-7 text-left">{hud.hp}</span>
                </div>

                {/* Warmth Bar */}
                <div className="flex items-center gap-1.5">
                  {hud.inWarmZone ? (
                    <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <Snowflake className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  )}
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div
                      className={`h-full transition-all duration-150 ${hud.inWarmZone ? 'bg-amber-400' : 'bg-sky-400'}`}
                      style={{ width: `${warmPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold tabular-nums text-sky-100 w-7 text-left">{hud.warmth}</span>
                </div>

                {/* Destructible Wall HP Bar when built */}
                {hud.wallBuilt && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <BrickWall className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                      <div
                        className="h-full bg-amber-500 transition-all duration-150"
                        style={{ width: `${Math.max(0, (hud.wallHp / hud.wallMaxHp) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold tabular-nums text-amber-200 w-7 text-left">
                      {hud.wallHp}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[rgba(10,22,36,0.78)] px-2.5 py-1 text-xs font-bold tabular-nums">
                <span className="flex items-center gap-1 text-emerald-300">
                  <Trophy className="w-3.5 h-3.5" />
                  {hud.score}
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="flex items-center gap-1 text-amber-300">
                  <Coins className="w-3.5 h-3.5" />
                  {hud.coins}
                </span>
              </div>
            </div>

            {/* Center compact objectives */}
            <div className="hidden sm:flex flex-col items-center gap-1">
              <div className="rounded-xl border border-white/15 bg-[rgba(10,22,36,0.78)] px-3.5 py-1.5 flex items-center gap-3 text-xs font-bold tabular-nums text-white shadow">
                <span className={hud.shelterStage >= hud.targetShelterStage ? 'text-emerald-400' : ''}>
                  {t.shelter} {hud.shelterStage}/{hud.targetShelterStage}
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className={hud.kills >= hud.targetKills ? 'text-emerald-400' : ''}>
                  {t.threats} {hud.kills}/{hud.targetKills}
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className={hud.captured >= hud.targetCaptures ? 'text-emerald-400' : ''}>
                  {t.control} {hud.captured}/{hud.targetCaptures}
                </span>
              </div>
              {hud.isBlizzard && (
                <div className="px-3 py-1 rounded-lg bg-sky-900/90 border border-sky-300/60 text-xs font-bold text-sky-100 flex items-center gap-1.5">
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>
                    {t.blizzard} ({hud.stormCountdown}
                    {t.secUnit})
                  </span>
                </div>
              )}
            </div>

            {/* Left cluster (RTL end): Minimap + Controls */}
            <div className="flex items-start gap-2">
              <div className="grid grid-cols-2 gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setShowShop(true)}
                  aria-label={t.shopTitle}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-[rgba(10,22,36,0.84)] hover:bg-[rgba(18,36,58,0.94)] border border-amber-400/60 text-amber-300 flex items-center justify-center shadow"
                >
                  <ShoppingBag className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowFriends(true)}
                  aria-label={t.friendsTitle}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-[rgba(10,22,36,0.84)] hover:bg-[rgba(18,36,58,0.94)] border border-sky-400/50 text-sky-300 flex items-center justify-center shadow"
                >
                  <Users className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMusicMute()}
                  aria-label={hud.musicMuted ? t.musicOn : t.musicOff}
                  className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center shadow ${
                    hud.musicMuted
                      ? 'bg-[rgba(10,22,36,0.72)] border-white/15 text-white/40'
                      : 'bg-[rgba(10,22,36,0.84)] border-amber-400/40 text-amber-300'
                  }`}
                >
                  <Music className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label={t.pauseTitle}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-[rgba(10,22,36,0.84)] hover:bg-[rgba(18,36,58,0.94)] border border-white/20 text-white flex items-center justify-center shadow"
                >
                  <Pause className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSoldierOrder()}
                  aria-label={t.soldiersDefend}
                  className={`col-span-2 min-h-[34px] rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors ${
                    hud.soldierOrder === 'assault'
                      ? 'bg-rose-600 border-rose-200 text-white'
                      : 'bg-[rgba(10,22,36,0.84)] border-emerald-400/50 text-emerald-300 hover:bg-[rgba(18,36,58,0.94)]'
                  }`}
                >
                  {hud.soldierOrder === 'assault' ? (
                    <Swords className="w-3.5 h-3.5" />
                  ) : (
                    <Shield className="w-3.5 h-3.5" />
                  )}
                  <span>{hud.soldierOrder === 'assault' ? t.soldiersAssault : t.soldiersDefend}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleMusicTrack()}
                  aria-label="Music Track"
                  className="col-span-2 min-h-[34px] rounded-lg bg-[rgba(10,22,36,0.82)] hover:bg-[rgba(18,36,58,0.94)] border border-amber-400/40 text-amber-200 flex items-center justify-center gap-1 text-[11px] font-bold"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>{MUSIC_TRACK_LABELS_BY_LANG[language][hud.musicTrack]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleCameraMode()}
                  aria-label="Camera"
                  className={`col-span-2 min-h-[34px] rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors ${
                    hud.cameraMode === 'first'
                      ? 'bg-sky-500 border-sky-200 text-slate-950'
                      : 'bg-[rgba(10,22,36,0.84)] border-sky-400/50 text-sky-200 hover:bg-[rgba(18,36,58,0.94)]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{hud.cameraMode === 'first' ? t.firstPerson : t.thirdPerson}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? t.unmute : t.mute}
                  className="col-span-2 min-h-[34px] rounded-lg bg-[rgba(10,22,36,0.78)] border border-white/15 text-white/90 flex items-center justify-center gap-1 text-[11px] font-bold"
                >
                  {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{hud.muted ? t.mutedShort : t.soundShort}</span>
                </button>
              </div>
              <Minimap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerRotY={hud.playerRotY}
                entities={hud.minimapEntities}
              />
            </div>
          </div>

          {/* Mobile compact objective bar */}
          <div className="sm:hidden flex flex-col items-center gap-1 px-3">
            <div className="rounded-lg border border-white/15 bg-[rgba(10,22,36,0.78)] px-3 py-1 flex items-center gap-2.5 text-[11px] font-bold tabular-nums text-white">
              <span className={hud.shelterStage >= hud.targetShelterStage ? 'text-emerald-400' : ''}>
                {t.shelter} {hud.shelterStage}/{hud.targetShelterStage}
              </span>
              <span className="text-white/30">·</span>
              <span className={hud.kills >= hud.targetKills ? 'text-emerald-400' : ''}>
                {t.hunt} {hud.kills}/{hud.targetKills}
              </span>
              <span className="text-white/30">·</span>
              <span className={hud.captured >= hud.targetCaptures ? 'text-emerald-400' : ''}>
                {t.control} {hud.captured}/{hud.targetCaptures}
              </span>
            </div>
            {hud.isBlizzard && (
              <div className="px-2.5 py-0.5 rounded-md bg-sky-900/90 border border-sky-300/60 text-[11px] font-bold text-sky-100">
                {t.blizzard} ({hud.stormCountdown}
                {t.secUnit})
              </div>
            )}
          </div>

          {/* Toast */}
          {hud.toastText && (
            <div className="fixed top-[120px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded-xl bg-[rgba(10,22,36,0.92)] border border-amber-400/50 text-xs sm:text-sm font-bold text-amber-100 shadow-lg whitespace-nowrap max-w-[92vw] truncate">
              {hud.toastText}
            </div>
          )}

          {/* Bottom Thumb Zone Controls */}
          <div
            dir="ltr"
            className="fixed bottom-0 left-0 right-0 flex items-end justify-between gap-2 p-3 sm:p-5 pb-safe px-safe pointer-events-none"
          >
            <MobileJoystick onMove={(dx, dy) => engineRef.current?.setJoystick(dx, dy)} />

            {/* Desktop Resources + Tool Switcher */}
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="hidden md:flex flex-col items-center gap-1.5 pointer-events-auto"
            >
              <div className="flex items-center gap-3 rounded-lg bg-[rgba(10,22,36,0.82)] border border-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">
                <span className="text-amber-200">
                  {t.wood}: {hud.resources.wood}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-slate-200">
                  {t.stone}: {hud.resources.stone}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-orange-200">
                  {t.fur}: {hud.resources.fur}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-emerald-300">
                  {t.yourSoldiers}: {hud.soldiersCount}
                </span>
                <span className="text-rose-300">
                  {t.enemySoldiers}: {hud.enemySoldiersAlive}
                </span>
                <span className="text-amber-300">
                  {t.turrets}: {hud.turretsCount}
                </span>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[rgba(10,22,36,0.86)] border border-white/20 max-w-[54vw] overflow-x-auto">
                {visibleToolButtons.map((tb) => {
                  const Icon = tb.icon;
                  const active = hud.activeTool === tb.id;
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => engineRef.current?.setTool(tb.id)}
                      className={`min-h-[42px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/5 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{TOOL_LABELS_BY_LANG[language][tb.id]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom-right Actions */}
            <div dir={isAr ? 'rtl' : 'ltr'} className="flex flex-col items-end gap-2 pointer-events-auto">
              <div className="md:hidden flex items-center gap-2 rounded-lg bg-[rgba(10,22,36,0.82)] border border-white/15 px-2.5 py-1 text-[11px] font-bold tabular-nums text-white">
                <span className="text-amber-200">
                  {t.wood} {hud.resources.wood}
                </span>
                <span className="text-slate-200">
                  {t.stone} {hud.resources.stone}
                </span>
                <span className="text-orange-200">
                  {t.fur} {hud.resources.fur}
                </span>
                <span className="text-rose-300">
                  {t.enemyShort} {hud.enemySoldiersAlive}
                </span>
              </div>

              <div className="md:hidden flex items-center gap-1 p-1 rounded-xl bg-[rgba(10,22,36,0.86)] border border-white/20 max-w-[58vw] overflow-x-auto">
                {visibleToolButtons.map((tb) => {
                  const Icon = tb.icon;
                  const active = hud.activeTool === tb.id;
                  const lbl = TOOL_LABELS_BY_LANG[language][tb.id];
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => engineRef.current?.setTool(tb.id)}
                      aria-label={lbl}
                      className={`shrink-0 min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition-colors ${
                        active ? 'bg-amber-500 text-slate-950' : 'text-white/75'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.eatRation()}
                  aria-label={t.upgRation}
                  className="relative w-12 h-12 rounded-full bg-[rgba(10,36,28,0.88)] border-2 border-emerald-400/70 text-emerald-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                >
                  <Utensils className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-emerald-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {hud.resources.rations}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerBuildOrInteract()}
                  aria-label={t.build}
                  className={`h-14 px-3.5 rounded-2xl border-2 font-display font-extrabold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95 transition-all ${
                    canBuildNow
                      ? 'bg-amber-500 border-amber-200 text-slate-950'
                      : 'bg-[rgba(12,24,40,0.88)] border-white/25 text-white/85'
                  }`}
                >
                  <Home className="w-4 h-4 mb-0.5" />
                  <span>{nextStageSpec ? t.build : t.shelterShort}</span>
                </button>

                {/* Primary Hold-to-Fire / Attack / Gather button */}
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setActionHeld(true)}
                  onPointerUp={() => engineRef.current?.setActionHeld(false)}
                  onPointerLeave={() => engineRef.current?.setActionHeld(false)}
                  onPointerCancel={() => engineRef.current?.setActionHeld(false)}
                  aria-label={t.fire}
                  className={`w-16 h-16 rounded-full border-2 text-white font-display font-extrabold text-xs flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform touch-none ${
                    activeIsGun
                      ? 'bg-amber-600 hover:bg-amber-500 border-amber-200'
                      : 'bg-rose-600 hover:bg-rose-500 border-rose-200/80'
                  }`}
                >
                  {activeIsGun ? <Crosshair className="w-6 h-6" /> : <Sword className="w-6 h-6" />}
                  <span className="text-[10px] leading-tight">
                    {activeIsGun
                      ? t.fire
                      : hud.actionPrompt?.kind === 'gather'
                      ? t.gather
                      : hud.actionPrompt?.kind === 'loot'
                      ? t.open
                      : t.attack}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {hud && hud.phase === 'paused' && (
        <PauseModal
          language={language}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startLevel(hud.level, false)}
          onExit={() => engineRef.current?.returnToTitle()}
        />
      )}

      {showShop && hud && (
        <ShopModal
          language={language}
          hud={hud}
          onClose={() => setShowShop(false)}
          onBuyUpgrade={(kind) => engineRef.current?.upgradeItem(kind)}
          onBuyAutoWeapon={(tool) => engineRef.current?.buyAutoWeapon(tool)}
          onBuyOutfit={(id) => engineRef.current?.buyOrEquipOutfit(id)}
          onHireSoldier={() => engineRef.current?.hireSoldier()}
          onBuyTurret={() => engineRef.current?.buyTurret()}
          onBuyWall={() => engineRef.current?.buyOrRepairWall()}
        />
      )}

      {showFriends && (
        <FriendsModal
          language={language}
          connected={mpConnected}
          selfId={mpSelfId}
          playerName={draftName.trim() || t.defaultName}
          roomId={mpRoomId}
          onlinePlayers={onlinePlayers}
          statusMsg={inviteStatus}
          onInviteByName={(name) => mpRef.current?.inviteByName(name)}
          onLeaveRoom={() => mpRef.current?.leaveRoom()}
          onClose={() => setShowFriends(false)}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          language={language}
          entries={progress.leaderboard}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {hud && hud.phase === 'levelComplete' && !showShop && (
        <LevelCompleteModal
          language={language}
          hud={hud}
          onNext={() => engineRef.current?.nextLevel()}
          onOpenShop={() => setShowShop(true)}
        />
      )}

      {hud && hud.phase === 'gameOver' && (
        <GameOverModal
          language={language}
          hud={hud}
          onRestart={() =>
            engineRef.current?.startNewGame(
              draftName.trim() || t.defaultName,
              draftGender,
              draftAppearance
            )
          }
          onExit={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}
