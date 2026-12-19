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
  Ship,
  ShoppingBag,
  SkipForward,
  SlidersHorizontal,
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
  formatInviteFeedback,
  MUSIC_TRACK_LABELS_BY_LANG,
  TOOL_LABELS_BY_LANG,
  UI_TEXT,
} from './game/i18n';
import { getSavedServerUrl, MultiplayerClient } from './game/multiplayer';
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
  const [showControlsMenu, setShowControlsMenu] = useState(false);

  const t = UI_TEXT[language];
  const isAr = language === 'ar';

  useEffect(() => {
    applyDocumentLanguage(language);
  }, [language]);

  // Multiplayer state
  const [mpConnected, setMpConnected] = useState(false);
  const [mpSelfId, setMpSelfId] = useState('');
  const [mpSelfCode, setMpSelfCode] = useState('');
  const [mpRoomId, setMpRoomId] = useState('');
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerInfo[]>([]);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [inviteStatusOk, setInviteStatusOk] = useState(true);
  const [incomingInvite, setIncomingInvite] = useState<FriendInvite | null>(null);
  const [savedServerUrl, setSavedServerUrl] = useState(() => getSavedServerUrl());

  const draftNameRef = useRef(draftName);
  const draftGenderRef = useRef(draftGender);
  const draftAppearanceRef = useRef(draftAppearance);
  const languageRef = useRef(language);
  useEffect(() => {
    draftNameRef.current = draftName;
    draftGenderRef.current = draftGender;
    draftAppearanceRef.current = draftAppearance;
    languageRef.current = language;
  }, [draftName, draftGender, draftAppearance, language]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = loadProgress();

    const mp = new MultiplayerClient({
      onStatus: (connected, selfId, selfCode, roomId) => {
        setMpConnected(connected);
        setMpSelfId(selfId);
        setMpSelfCode(selfCode);
        setMpRoomId(roomId);
      },
      onOnlineList: (players) => {
        setOnlinePlayers(players);
      },
      onInviteReceived: (invite) => {
        setIncomingInvite(invite);
        audio.playInvitePing();
      },
      onInviteResult: (feedback) => {
        setInviteStatusOk(feedback.ok);
        setInviteStatus(
          formatInviteFeedback(
            languageRef.current,
            feedback.code,
            feedback.targetName,
            feedback.message
          )
        );
        window.setTimeout(() => setInviteStatus(null), 5000);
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
        boatOwned: Boolean(initial.boatOwned),
      },
      {
        onHud: (snapshot) => {
          setHud(snapshot);
        },
        onBoatPurchased: () => {
          setProgress((prev) => {
            const next: PersistedProgress = { ...prev, boatOwned: true };
            saveProgress(next);
            return next;
          });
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
    setShowFriends(false);
    setShowLangGate(false);
    setShowIntro(false);
    if (hud?.phase === 'title') {
      engineRef.current?.startNewGame(draftName.trim() || t.defaultName, draftGender, draftAppearance);
    }
  };

  const handleDeclineInvite = () => {
    if (!incomingInvite) return;
    mpRef.current?.declineInvite(incomingInvite.fromId, incomingInvite.roomId);
    setIncomingInvite(null);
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

      {/* Live Incoming Friend Invite Banner (above intro & overlays) */}
      {incomingInvite && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[70] w-[92vw] max-w-sm rounded-2xl border border-sky-400 bg-[rgba(10,28,46,0.97)] p-3.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
              <span>{t.onlineInviteTitle}</span>
              {incomingInvite.fromCode && (
                <span dir="ltr" className="font-mono text-amber-300">
                  #{incomingInvite.fromCode}
                </span>
              )}
            </div>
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
              onClick={handleDeclineInvite}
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

          {/* Slim Edge-Anchored Top Perimeter HUD */}
          <div className="fixed top-0 left-0 right-0 flex flex-col gap-1.5 px-2 sm:px-3 pt-1.5 sm:pt-2.5 pt-safe px-safe pointer-events-none">
            <div className="flex items-start justify-between gap-2">
              {/* Start corner: Compact Vitals + Level + Score/Coins */}
              <div className="rounded-xl border border-white/18 bg-[rgba(10,22,36,0.78)] px-2 py-1.5 shadow-md w-[150px] sm:w-[196px] shrink-0">
                <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] mb-1 leading-none">
                  <span className="font-bold text-white truncate">{hud.playerName}</span>
                  <span className="text-amber-300 font-bold tabular-nums shrink-0">
                    {t.levelPrefix}
                    {hud.level}
                  </span>
                </div>

                <div className="flex items-center gap-1 mb-1">
                  <Heart className="w-3 h-3 text-rose-400 shrink-0" />
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div className="h-full bg-rose-500 transition-all duration-150" style={{ width: `${hpPct}%` }} />
                  </div>
                  <span className="text-[10px] font-bold tabular-nums text-white w-6 text-end">{hud.hp}</span>
                </div>

                <div className="flex items-center gap-1">
                  {hud.inWarmZone ? (
                    <Flame className="w-3 h-3 text-amber-400 shrink-0" />
                  ) : (
                    <Snowflake className="w-3 h-3 text-sky-400 shrink-0" />
                  )}
                  <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div
                      className={`h-full transition-all duration-150 ${hud.inWarmZone ? 'bg-amber-400' : 'bg-sky-400'}`}
                      style={{ width: `${warmPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold tabular-nums text-sky-100 w-6 text-end">{hud.warmth}</span>
                </div>

                {hud.wallBuilt && (
                  <div className="flex items-center gap-1 mt-1">
                    <BrickWall className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                    <div className="flex-1 h-1 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                      <div
                        className="h-full bg-amber-500 transition-all duration-150"
                        style={{ width: `${Math.max(0, (hud.wallHp / hud.wallMaxHp) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[9px] font-bold tabular-nums text-amber-200 w-6 text-end">{hud.wallHp}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 mt-1 pt-1 border-t border-white/10 text-[10px] font-bold tabular-nums leading-none">
                  <span className="flex items-center gap-1 text-emerald-300">
                    <Trophy className="w-3 h-3" />
                    {hud.score}
                  </span>
                  <span className="flex items-center gap-1 text-amber-300">
                    <Coins className="w-3 h-3" />
                    {hud.coins}
                  </span>
                </div>
              </div>

              {/* Center top edge: Slim single-line objectives */}
              <div className="hidden md:flex flex-col items-center gap-1 min-w-0">
                <div className="rounded-xl border border-white/15 bg-[rgba(10,22,36,0.74)] px-3 py-1 flex items-center gap-2.5 text-[11px] font-bold tabular-nums text-white shadow whitespace-nowrap">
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
                  {hud.boatUnlocked && (
                    <>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className={hud.islandsCaptured >= hud.islandsTotal ? 'text-emerald-400' : 'text-cyan-300'}>
                        {t.islandsLabel} {hud.islandsCaptured}/{hud.islandsTotal}
                      </span>
                    </>
                  )}
                  {hud.isBlizzard && (
                    <>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="text-sky-200 flex items-center gap-1">
                        <Snowflake className="w-3 h-3 text-sky-300" />
                        {hud.stormCountdown}
                        {t.secUnit}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* End corner: Single compact top row of quick icons + snug Minimap */}
              <div className="flex items-start gap-1.5 shrink-0">
                <div className="flex items-center gap-1 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setShowShop(true)}
                    aria-label={t.shopTitle}
                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[rgba(10,22,36,0.82)] hover:bg-[rgba(18,36,58,0.94)] border border-amber-400/55 text-amber-300 flex items-center justify-center shadow"
                  >
                    <ShoppingBag className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFriends(true)}
                    aria-label={t.friendsTitle}
                    className="relative h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[rgba(10,22,36,0.82)] hover:bg-[rgba(18,36,58,0.94)] border border-sky-400/50 text-sky-300 flex items-center justify-center shadow"
                  >
                    <Users className="w-4 h-4" />
                    {onlinePlayers.filter((p) => p.id !== mpSelfId).length > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                        {onlinePlayers.filter((p) => p.id !== mpSelfId).length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowControlsMenu((v) => !v)}
                    aria-label={t.moreControls}
                    className={`h-9 w-9 sm:h-10 sm:w-10 rounded-xl border flex items-center justify-center shadow transition-colors ${
                      showControlsMenu
                        ? 'bg-amber-500 border-amber-200 text-slate-950'
                        : 'bg-[rgba(10,22,36,0.82)] hover:bg-[rgba(18,36,58,0.94)] border-white/25 text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    aria-label={t.pauseTitle}
                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[rgba(10,22,36,0.82)] hover:bg-[rgba(18,36,58,0.94)] border border-white/20 text-white flex items-center justify-center shadow"
                  >
                    <Pause className="w-4 h-4" />
                  </button>
                </div>

                <Minimap
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerRotY={hud.playerRotY}
                  entities={hud.minimapEntities}
                  size={68}
                />
              </div>
            </div>

            {/* Expandable slim secondary controls strip tucked flush along top edge */}
            {showControlsMenu && (
              <div className="self-end flex flex-wrap items-center justify-end gap-1.5 rounded-xl border border-white/20 bg-[rgba(10,22,36,0.92)] p-1.5 shadow-xl pointer-events-auto max-w-[96vw]">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSoldierOrder()}
                  aria-label={t.soldiersDefend}
                  className={`h-8 px-2.5 rounded-lg border flex items-center gap-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    hud.soldierOrder === 'assault'
                      ? 'bg-rose-600 border-rose-200 text-white'
                      : 'bg-white/5 border-emerald-400/50 text-emerald-300'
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
                  onClick={() => engineRef.current?.toggleCameraMode()}
                  aria-label="Camera"
                  className={`h-8 px-2.5 rounded-lg border flex items-center gap-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    hud.cameraMode === 'first'
                      ? 'bg-sky-500 border-sky-200 text-slate-950'
                      : 'bg-white/5 border-sky-400/45 text-sky-200'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{hud.cameraMode === 'first' ? t.firstPerson : t.thirdPerson}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMusicMute()}
                  aria-label={hud.musicMuted ? t.musicOn : t.musicOff}
                  className={`h-8 px-2.5 rounded-lg border flex items-center gap-1 text-[11px] font-bold whitespace-nowrap ${
                    hud.musicMuted
                      ? 'bg-white/5 border-white/15 text-white/45'
                      : 'bg-white/5 border-amber-400/45 text-amber-300'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleMusicTrack()}
                  aria-label="Music Track"
                  className="h-8 px-2.5 rounded-lg bg-white/5 border border-amber-400/40 text-amber-200 flex items-center gap-1 text-[11px] font-bold whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>{MUSIC_TRACK_LABELS_BY_LANG[language][hud.musicTrack]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? t.unmute : t.mute}
                  className="h-8 px-2.5 rounded-lg bg-white/5 border border-white/20 text-white/90 flex items-center gap-1 text-[11px] font-bold whitespace-nowrap"
                >
                  {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{hud.muted ? t.mutedShort : t.soundShort}</span>
                </button>
              </div>
            )}

            {/* Mobile slim single-line objectives tucked right under top bar */}
            <div className="md:hidden self-center rounded-lg border border-white/15 bg-[rgba(10,22,36,0.72)] px-2.5 py-0.5 flex items-center gap-2 text-[10px] font-bold tabular-nums text-white whitespace-nowrap">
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
              {hud.boatUnlocked && (
                <>
                  <span className="text-white/30">·</span>
                  <span className={hud.islandsCaptured >= hud.islandsTotal ? 'text-emerald-400' : 'text-cyan-300'}>
                    {t.islandsLabel} {hud.islandsCaptured}/{hud.islandsTotal}
                  </span>
                </>
              )}
              {hud.isBlizzard && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="text-sky-200 flex items-center gap-0.5">
                    <Snowflake className="w-2.5 h-2.5 text-sky-300" />
                    {hud.stormCountdown}
                    {t.secUnit}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Toast tucked right beneath top edge so center view stays wide open */}
          {hud.toastText && (
            <div className="fixed top-[98px] md:top-[64px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1 rounded-xl bg-[rgba(10,22,36,0.9)] border border-amber-400/50 text-xs font-bold text-amber-100 shadow-lg whitespace-nowrap max-w-[90vw] truncate">
              {hud.toastText}
            </div>
          )}

          {/* Slim Edge-Anchored Bottom Controls Dock */}
          <div
            dir="ltr"
            className="fixed bottom-0 left-0 right-0 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1.5 sm:gap-2 px-2 sm:px-4 pb-2 sm:pb-3 pb-safe px-safe pointer-events-none"
          >
            {/* Mobile-only top thumb row (Joystick left + Actions right); becomes side columns on sm+ */}
            <div className="flex items-end justify-between w-full sm:contents">
              {/* Bottom-left: Joystick */}
              <div className="sm:order-1">
                <MobileJoystick onMove={(dx, dy) => engineRef.current?.setJoystick(dx, dy)} />
              </div>

              {/* Bottom-right: Tight horizontal action row */}
              <div
                dir={isAr ? 'rtl' : 'ltr'}
                className="sm:order-3 flex items-end gap-1.5 sm:gap-2 pointer-events-auto shrink-0"
              >
                <button
                  type="button"
                  onClick={() => engineRef.current?.eatRation()}
                  aria-label={t.upgRation}
                  className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[rgba(10,36,28,0.86)] border-2 border-emerald-400/70 text-emerald-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                >
                  <Utensils className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-0.5 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                    {hud.resources.rations}
                  </span>
                </button>

                {(hud.nearBoat || hud.inBoat) && (
                  <button
                    type="button"
                    disabled={hud.inBoat && !hud.canDisembark}
                    onClick={() => engineRef.current?.toggleBoat()}
                    aria-label={hud.inBoat ? t.disembarkBoat : t.boardBoat}
                    className={`h-11 sm:h-12 px-2.5 sm:px-3.5 rounded-2xl border-2 font-display font-extrabold text-[11px] sm:text-xs flex flex-col items-center justify-center shadow-lg active:scale-95 transition-all ${
                      hud.inBoat && !hud.canDisembark
                        ? 'bg-slate-800/70 border-white/20 text-white/45 cursor-not-allowed'
                        : 'bg-cyan-400 border-cyan-100 text-slate-950'
                    }`}
                  >
                    <Ship className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="leading-none mt-0.5 whitespace-nowrap">
                      {hud.inBoat ? t.disembarkBoat : t.boardBoat}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerBuildOrInteract()}
                  aria-label={t.build}
                  className={`h-11 sm:h-12 px-2.5 sm:px-3.5 rounded-2xl border-2 font-display font-extrabold text-[11px] sm:text-xs flex flex-col items-center justify-center shadow-lg active:scale-95 transition-all ${
                    canBuildNow
                      ? 'bg-amber-500 border-amber-200 text-slate-950'
                      : 'bg-[rgba(12,24,40,0.84)] border-white/25 text-white/85'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="leading-none mt-0.5">{nextStageSpec ? t.build : t.shelterShort}</span>
                </button>

                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setActionHeld(true)}
                  onPointerUp={() => engineRef.current?.setActionHeld(false)}
                  onPointerLeave={() => engineRef.current?.setActionHeld(false)}
                  onPointerCancel={() => engineRef.current?.setActionHeld(false)}
                  aria-label={t.fire}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 text-white font-display font-extrabold text-xs flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform touch-none ${
                    activeIsGun
                      ? 'bg-amber-600 hover:bg-amber-500 border-amber-200'
                      : 'bg-rose-600 hover:bg-rose-500 border-rose-200/80'
                  }`}
                >
                  {activeIsGun ? <Crosshair className="w-5 h-5 sm:w-6 sm:h-6" /> : <Sword className="w-5 h-5 sm:w-6 sm:h-6" />}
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

            {/* Bottom-center: Full-width compact Resources + Tool Switcher flush to bottom edge */}
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="sm:order-2 flex flex-col items-center gap-1 pointer-events-auto w-full sm:w-auto sm:flex-1 min-w-0 sm:max-w-[56vw] sm:mx-auto"
            >
              <div className="flex items-center gap-2 sm:gap-2.5 rounded-lg bg-[rgba(10,22,36,0.78)] border border-white/15 px-2.5 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold tabular-nums text-white max-w-full overflow-x-auto whitespace-nowrap">
                <span className="text-amber-200">
                  {t.wood}:{hud.resources.wood}
                </span>
                <span className="text-slate-200">
                  {t.stone}:{hud.resources.stone}
                </span>
                <span className="text-orange-200">
                  {t.fur}:{hud.resources.fur}
                </span>
                <span className="text-white/25">|</span>
                <span className="text-emerald-300">
                  {t.yourSoldiers}:{hud.soldiersCount}
                </span>
                <span className="text-rose-300">
                  {t.enemyShort}:{hud.enemySoldiersAlive}
                </span>
                <span className="hidden sm:inline text-amber-300">
                  {t.turrets}:{hud.turretsCount}
                </span>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[rgba(10,22,36,0.84)] border border-white/18 max-w-full overflow-x-auto">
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
                      className={`shrink-0 h-9 min-w-[38px] px-2 sm:px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/5 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="hidden md:inline">{lbl}</span>
                    </button>
                  );
                })}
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
          onBuyBoat={() => engineRef.current?.buyBoat()}
        />
      )}

      {showFriends && (
        <FriendsModal
          language={language}
          connected={mpConnected}
          selfId={mpSelfId}
          selfCode={mpSelfCode}
          playerName={draftName.trim() || t.defaultName}
          roomId={mpRoomId}
          onlinePlayers={onlinePlayers}
          statusMsg={inviteStatus}
          statusOk={inviteStatusOk}
          savedServerUrl={savedServerUrl}
          onInviteByName={(name) => mpRef.current?.inviteByName(name)}
          onInviteById={(id) => mpRef.current?.inviteById(id)}
          onJoinByCode={(code) => mpRef.current?.joinByCode(code)}
          onLeaveRoom={() => mpRef.current?.leaveRoom()}
          onRetryConnect={() => mpRef.current?.retryConnect()}
          onSaveServerUrl={(url) => {
            setSavedServerUrl(url);
            mpRef.current?.setServerUrl(url);
          }}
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
          onContinueExplore={() => engineRef.current?.continueExploring()}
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
