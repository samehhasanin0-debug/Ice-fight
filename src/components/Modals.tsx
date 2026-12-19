import { useState } from 'react';
import {
  BrickWall,
  Check,
  Coins,
  Crosshair,
  Heart,
  Shield,
  Shirt,
  Sword,
  Trophy,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { OUTFIT_DETAILS_BY_LANG, TOOL_DETAILS_BY_LANG, UI_TEXT } from '../game/i18n';
import {
  DEFENSE_PRICES,
  OUTFIT_CATALOG,
  TOOL_SPECS,
  type HudSnapshot,
  type Language,
  type LeaderboardEntry,
  type OnlinePlayerInfo,
  type ToolId,
} from '../game/types';

export function PauseModal({
  language,
  onResume,
  onRestart,
  onExit,
}: {
  language: Language;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  const t = UI_TEXT[language];
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/65 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-[rgba(12,24,40,0.96)] p-6 text-center shadow-2xl flex flex-col gap-3">
        <h2 className="font-display text-2xl font-extrabold text-white mb-1">{t.pauseTitle}</h2>
        <button
          type="button"
          onClick={onResume}
          className="min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base transition-colors"
        >
          {t.resume}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="min-h-[48px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-base transition-colors"
        >
          {t.restartLevel}
        </button>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[48px] rounded-xl bg-white/5 hover:bg-white/10 text-white/80 font-medium text-sm transition-colors"
        >
          {t.backToTitle}
        </button>
      </div>
    </div>
  );
}

type ShopTab = 'weapons' | 'outfits' | 'defenses' | 'upgrades';

export function ShopModal({
  language,
  hud,
  onClose,
  onBuyUpgrade,
  onBuyAutoWeapon,
  onBuyOutfit,
  onHireSoldier,
  onBuyTurret,
  onBuyWall,
}: {
  language: Language;
  hud: HudSnapshot;
  onClose: () => void;
  onBuyUpgrade: (kind: 'weapon' | 'coat' | 'tool' | 'ration') => void;
  onBuyAutoWeapon: (tool: ToolId) => void;
  onBuyOutfit: (outfitId: string) => void;
  onHireSoldier: () => void;
  onBuyTurret: () => void;
  onBuyWall: () => void;
}) {
  const t = UI_TEXT[language];
  const [tab, setTab] = useState<ShopTab>('weapons');

  const autoWeapons: ToolId[] = ['smg', 'rifle', 'lmg'];
  const soldierCost = DEFENSE_PRICES.soldierBase + hud.soldiersCount * DEFENSE_PRICES.soldierStep;
  const turretCost = DEFENSE_PRICES.turretBase + hud.turretsCount * DEFENSE_PRICES.turretStep;
  const wallNeedsRepair = hud.wallBuilt && hud.wallHp > 0 && hud.wallHp < hud.wallMaxHp;
  const wallFull = hud.wallBuilt && hud.wallHp >= hud.wallMaxHp;
  const wallCost = wallNeedsRepair ? DEFENSE_PRICES.wallRepairPoints : DEFENSE_PRICES.wallBuildPoints;

  const weaponCost = 45 + (hud.upgrades.weaponLevel - 1) * 40;
  const coatCost = 50 + (hud.upgrades.coatLevel - 1) * 45;
  const toolCost = 40 + (hud.upgrades.toolLevel - 1) * 35;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/70 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl border border-white/20 bg-[rgba(11,22,36,0.97)] p-4 sm:p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-white">{t.shopTitle}</h2>
            <div className="flex items-center gap-3 text-xs font-bold tabular-nums mt-0.5">
              <span className="text-emerald-300 flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                {hud.score} {t.pointsUnit}
              </span>
              <span className="text-white/30">·</span>
              <span className="text-amber-300 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {hud.coins} {t.coinsUnit}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[42px] min-w-[42px] rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/5 border border-white/10 mb-3">
          {[
            { id: 'weapons' as const, label: t.tabWeapons },
            { id: 'defenses' as const, label: t.tabDefenses },
            { id: 'outfits' as const, label: t.tabOutfits },
            { id: 'upgrades' as const, label: t.tabUpgrades },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`min-h-[38px] rounded-lg text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
                tab === tb.id ? 'bg-amber-500 text-slate-950' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {/* Tab body */}
        <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 pr-0.5">
          {tab === 'weapons' &&
            autoWeapons.map((tid) => {
              const spec = TOOL_SPECS[tid];
              const localized = TOOL_DETAILS_BY_LANG[language][tid];
              const owned = hud.ownedTools.includes(tid);
              const active = hud.activeTool === tid;
              const cost = spec.pointCost ?? 0;
              const canBuy = hud.score >= cost;
              return (
                <div
                  key={tid}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="shrink-0 w-10 h-10 rounded-lg bg-rose-950/70 border border-rose-500/30 flex items-center justify-center text-amber-300">
                      <Crosshair className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{localized.name}</div>
                      <div className="text-xs text-white/65">
                        {localized.shortDesc} · {t.damageLabel} {spec.damage}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!owned && !canBuy}
                    onClick={() => onBuyAutoWeapon(tid)}
                    className={`shrink-0 min-h-[42px] px-3.5 rounded-lg text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : owned
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : canBuy
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    {active ? t.equipped : owned ? t.equip : `${cost} ${t.pointsUnit}`}
                  </button>
                </div>
              );
            })}

          {tab === 'outfits' &&
            OUTFIT_CATALOG.map((o) => {
              const localized = OUTFIT_DETAILS_BY_LANG[language][o.id] ?? {
                name: o.name,
                shortDesc: o.shortDesc,
              };
              const owned = hud.ownedOutfits.includes(o.id);
              const active = hud.activeOutfit === o.id;
              const canBuy = hud.score >= o.pointCost;
              return (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="shrink-0 w-10 h-10 rounded-lg border-2 border-white/30 flex items-center justify-center text-white"
                      style={{ backgroundColor: o.previewHex }}
                    >
                      <Shirt className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{localized.name}</div>
                      <div className="text-xs text-white/65">{localized.shortDesc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!owned && !canBuy}
                    onClick={() => onBuyOutfit(o.id)}
                    className={`shrink-0 min-h-[42px] px-3.5 rounded-lg text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white flex items-center gap-1'
                        : owned
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : canBuy
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    {active ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.worn}</span>
                      </>
                    ) : owned ? (
                      t.wear
                    ) : (
                      `${o.pointCost} ${t.pointsUnit}`
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'defenses' && (
            <>
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0 w-10 h-10 rounded-lg bg-emerald-950/70 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">
                      {t.soldierTitle} ({hud.soldiersCount}/{DEFENSE_PRICES.maxSoldiers})
                    </div>
                    <div className="text-xs text-white/65">{t.soldierDesc}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.soldiersCount >= DEFENSE_PRICES.maxSoldiers || hud.score < soldierCost}
                  onClick={onHireSoldier}
                  className={`shrink-0 min-h-[42px] px-3.5 rounded-lg text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                    hud.soldiersCount >= DEFENSE_PRICES.maxSoldiers
                      ? 'bg-emerald-900/60 text-emerald-300'
                      : hud.score >= soldierCost
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-white/35 cursor-not-allowed'
                  }`}
                >
                  {hud.soldiersCount >= DEFENSE_PRICES.maxSoldiers
                    ? t.fullLabel
                    : `${soldierCost} ${t.pointsUnit}`}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0 w-10 h-10 rounded-lg bg-amber-950/70 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Crosshair className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">
                      {t.turretTitle} ({hud.turretsCount}/{DEFENSE_PRICES.maxTurrets})
                    </div>
                    <div className="text-xs text-white/65">{t.turretDesc}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.turretsCount >= DEFENSE_PRICES.maxTurrets || hud.score < turretCost}
                  onClick={onBuyTurret}
                  className={`shrink-0 min-h-[42px] px-3.5 rounded-lg text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                    hud.turretsCount >= DEFENSE_PRICES.maxTurrets
                      ? 'bg-emerald-900/60 text-emerald-300'
                      : hud.score >= turretCost
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-white/35 cursor-not-allowed'
                  }`}
                >
                  {hud.turretsCount >= DEFENSE_PRICES.maxTurrets
                    ? t.fullLabel
                    : `${turretCost} ${t.pointsUnit}`}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0 w-10 h-10 rounded-lg bg-slate-800 border border-white/20 flex items-center justify-center text-amber-200">
                    <BrickWall className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">
                      {t.wallTitle} {hud.wallBuilt ? `(${hud.wallHp}/${hud.wallMaxHp})` : ''}
                    </div>
                    <div className="text-xs text-white/65">{t.wallDesc}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={wallFull || hud.score < wallCost}
                  onClick={onBuyWall}
                  className={`shrink-0 min-h-[42px] px-3.5 rounded-lg text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                    wallFull
                      ? 'bg-emerald-900/60 text-emerald-300'
                      : hud.score >= wallCost
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-white/35 cursor-not-allowed'
                  }`}
                >
                  {wallFull
                    ? t.intactLabel
                    : wallNeedsRepair
                    ? `${t.repairLabel} ${wallCost}`
                    : `${wallCost} ${t.pointsUnit}`}
                </button>
              </div>
            </>
          )}

          {tab === 'upgrades' &&
            [
              {
                kind: 'weapon' as const,
                title: `${t.upgWeapon} (${t.levelPrefix}${hud.upgrades.weaponLevel})`,
                desc: t.upgWeaponDesc,
                cost: weaponCost,
                icon: Sword,
                accent: 'text-rose-400',
              },
              {
                kind: 'coat' as const,
                title: `${t.upgCoat} (${t.levelPrefix}${hud.upgrades.coatLevel})`,
                desc: t.upgCoatDesc,
                cost: coatCost,
                icon: Shield,
                accent: 'text-sky-400',
              },
              {
                kind: 'tool' as const,
                title: `${t.upgTool} (${t.levelPrefix}${hud.upgrades.toolLevel})`,
                desc: t.upgToolDesc,
                cost: toolCost,
                icon: Wrench,
                accent: 'text-amber-400',
              },
              {
                kind: 'ration' as const,
                title: t.upgRation,
                desc: t.upgRationDesc,
                cost: 25,
                icon: Heart,
                accent: 'text-emerald-400',
              },
            ].map((item) => {
              const Icon = item.icon;
              const affordable = hud.coins >= item.cost;
              return (
                <div
                  key={item.kind}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`shrink-0 w-10 h-10 rounded-lg bg-slate-900/70 flex items-center justify-center ${item.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{item.title}</div>
                      <div className="text-xs text-white/65">{item.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onBuyUpgrade(item.kind)}
                    className={`shrink-0 min-h-[42px] px-3.5 rounded-lg text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap ${
                      affordable
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    {item.cost} {t.coinsUnit}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

export function FriendsModal({
  language,
  connected,
  selfId,
  playerName,
  roomId,
  onlinePlayers,
  statusMsg,
  onInviteByName,
  onLeaveRoom,
  onClose,
}: {
  language: Language;
  connected: boolean;
  selfId: string;
  playerName: string;
  roomId: string;
  onlinePlayers: OnlinePlayerInfo[];
  statusMsg: string | null;
  onInviteByName: (name: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}) {
  const t = UI_TEXT[language];
  const [friendName, setFriendName] = useState('');
  const others = onlinePlayers.filter((p) => p.id !== selfId);
  const inTeamRoom = roomId.startsWith('team_');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-sky-400/35 bg-[rgba(11,22,36,0.97)] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">{t.friendsTitle}</h2>
              <p className="text-xs text-white/65">
                {connected ? `${t.connectedAs} ${playerName}` : t.connecting}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[42px] min-w-[42px] rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (friendName.trim()) {
              onInviteByName(friendName.trim());
              setFriendName('');
            }
          }}
          className="flex gap-2 mb-3"
        >
          <input
            type="text"
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            placeholder={t.friendPlaceholder}
            className="flex-1 h-11 px-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/40 text-sm focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={!connected}
            className="min-h-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-white/10 text-slate-950 font-bold text-sm flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.invite}</span>
          </button>
        </form>

        {statusMsg && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-sky-900/50 border border-sky-400/30 text-xs font-bold text-sky-100">
            {statusMsg}
          </div>
        )}

        {inTeamRoom && (
          <div className="mb-3 flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-950/60 border border-emerald-400/40 text-xs text-emerald-100">
            <span className="font-bold">{t.inTeamRoom}</span>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold"
            >
              {t.leave}
            </button>
          </div>
        )}

        <div className="text-xs font-bold text-white/70 mb-2">
          {t.onlineNow} ({others.length})
        </div>

        <div className="max-h-52 overflow-y-auto flex flex-col gap-2">
          {others.length === 0 ? (
            <div className="text-center py-6 text-xs text-white/50 border border-dashed border-white/15 rounded-xl">
              {t.noOthersOnline}
            </div>
          ) : (
            others.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-white/55">
                    {p.gender === 'female' ? t.adventurerF : t.adventurerM}{' '}
                    {p.roomId === roomId ? `· ${t.inRoomWithYou}` : ''}
                  </div>
                </div>
                {p.roomId !== roomId && (
                  <button
                    type="button"
                    onClick={() => onInviteByName(p.name)}
                    className="min-h-[38px] px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    {t.invite}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function LeaderboardModal({
  language,
  entries,
  onClose,
}: {
  language: Language;
  entries: LeaderboardEntry[];
  onClose: () => void;
}) {
  const t = UI_TEXT[language];
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/20 bg-[rgba(12,24,40,0.97)] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-extrabold text-white">{t.leaderboardTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[42px] min-w-[42px] rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-white/10">
          {entries.map((e, idx) => (
            <div
              key={`${e.name}-${idx}`}
              className={`flex items-center justify-between py-2.5 px-2 rounded-lg ${
                e.isPlayer ? 'bg-amber-500/15' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 text-center text-sm font-extrabold tabular-nums text-amber-300">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {e.name} {e.isPlayer ? t.youTag : ''}
                  </div>
                  <div className="text-xs text-white/60 tabular-nums">
                    {t.levelPrefix}
                    {e.level} · {t.control}: {e.capturedBases}
                  </div>
                </div>
              </div>
              <div className={`${language === 'ar' ? 'text-left' : 'text-right'} tabular-nums shrink-0`}>
                <div className="text-sm font-extrabold text-white">
                  {e.score} {t.pointsUnit}
                </div>
                <div className="text-xs text-amber-300">
                  {e.coins} {t.coinsUnit}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LevelCompleteModal({
  language,
  hud,
  onNext,
  onOpenShop,
}: {
  language: Language;
  hud: HudSnapshot;
  onNext: () => void;
  onOpenShop: () => void;
}) {
  const t = UI_TEXT[language];
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/70 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-[rgba(12,24,40,0.96)] p-6 text-center shadow-2xl">
        <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-2" />
        <h2 className="font-display text-2xl font-extrabold text-white">
          {t.levelCompleteTitle} {hud.level}
        </h2>
        <p className="text-sm text-sky-100/85 mt-1">{t.levelCompleteDesc}</p>

        <div className="grid grid-cols-2 gap-2.5 my-4 text-center tabular-nums">
          <div className="rounded-xl bg-white/5 border border-white/10 p-3">
            <div className="text-xs text-white/60">{t.rewardPoints}</div>
            <div className="text-lg font-extrabold text-emerald-400">+{hud.levelRewardScore}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3">
            <div className="text-xs text-white/60">{t.rewardCoins}</div>
            <div className="text-lg font-extrabold text-amber-400">+{hud.levelRewardCoins}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onNext}
            className="min-h-[50px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base transition-colors"
          >
            {t.nextLevel} {hud.level + 1}
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="min-h-[46px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm transition-colors"
          >
            {t.buyDefensesBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  language,
  hud,
  onRestart,
  onExit,
}: {
  language: Language;
  hud: HudSnapshot;
  onRestart: () => void;
  onExit: () => void;
}) {
  const t = UI_TEXT[language];
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-rose-500/45 bg-[rgba(18,16,26,0.96)] p-6 text-center shadow-2xl">
        <h2 className="font-display text-2xl font-extrabold text-rose-400">{t.gameOverTitle}</h2>
        <p className="text-sm text-white/85 mt-1">
          {hud.failReason === 'cold' ? t.failCold : t.failCombat}
        </p>

        <div className="grid grid-cols-3 gap-2 my-4 text-center tabular-nums">
          <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
            <div className="text-[11px] text-white/60">{t.levelLabel}</div>
            <div className="text-base font-extrabold text-white">{hud.level}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
            <div className="text-[11px] text-white/60">{t.scoreLabel}</div>
            <div className="text-base font-extrabold text-amber-300">{hud.score}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
            <div className="text-[11px] text-white/60">{t.coinsLabel}</div>
            <div className="text-base font-extrabold text-emerald-300">{hud.coins}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[50px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base transition-colors"
          >
            {t.playAgain}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white/85 font-medium text-sm transition-colors"
          >
            {t.changeHero}
          </button>
        </div>
      </div>
    </div>
  );
}
