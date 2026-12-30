import React from 'react';
import {
  Crosshair,
  Pause,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RARITY_COLORS } from '../game/catalog';
import { HudSnapshot, MatchSummary, WeaponSlot } from '../game/types';

interface MatchHudProps {
  hud: HudSnapshot;
  summary: MatchSummary | null;
  muted: boolean;
  onToggleMute: () => void;
  onLockPointer: () => void;
  onPauseToggle: () => void;
  onExitToLobby: () => void;
  onPlayAgain: () => void;
  onFireDown: (down: boolean) => void;
  onAdsToggle: () => void;
  onReload: () => void;
  onSwapWeapon: (slot?: WeaponSlot) => void;
  onGrenade: () => void;
  onArmorPlate: () => void;
  onScorestreak: () => void;
  onInteract: () => void;
  onSprintToggle: () => void;
  onDash: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  summary,
  muted,
  onToggleMute,
  onLockPointer,
  onPauseToggle,
  onExitToLobby,
  onPlayAgain,
  onFireDown,
  onAdsToggle,
  onReload,
  onSwapWeapon,
  onGrenade,
  onArmorPlate,
  onScorestreak,
  onInteract,
  onSprintToggle,
  onDash,
}) => {
  const radarSize = 136;
  const radarHalf = radarSize / 2;
  const radarScale = (radarHalf - 10) / Math.max(30, hud.arenaRadius);

  const toRadar = (wx: number, wz: number) => ({
    x: radarHalf + wx * radarScale,
    y: radarHalf + wz * radarScale,
  });

  const playerRadar = toRadar(hud.playerX, hud.playerZ);
  const stormCenter = toRadar(hud.brStormCenterX, hud.brStormCenterZ);
  const stormR = Math.max(6, hud.brStormRadius * radarScale);
  const rColor = RARITY_COLORS[hud.weaponSkinRarity]?.text ?? 'text-slate-300';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none overflow-hidden">
      {/* Damage Red Vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: Math.min(0.85, hud.damageFlash),
            background:
              'radial-gradient(circle, rgba(0,0,0,0) 48%, rgba(220,38,38,0.68) 100%)',
          }}
        />
      )}

      {/* Battle Royale Storm Warning Border */}
      {hud.brInStorm && (
        <div
          className="fixed inset-0"
          style={{
            background:
              'radial-gradient(circle, rgba(0,0,0,0) 58%, rgba(6,182,212,0.45) 100%)',
          }}
        />
      )}

      {/* Full-Screen Sniper Scope Overlay (DL Q33 ADS) */}
      {hud.isSniperScoped && !hud.paused && !summary && (
        <div className="fixed inset-0 flex items-center justify-center">
          <svg className="h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
            <defs>
              <mask id="scope-hole">
                <rect x="0" y="0" width="1000" height="1000" fill="white" />
                <circle cx="500" cy="500" r="300" fill="black" />
              </mask>
            </defs>
            <rect x="0" y="0" width="1000" height="1000" fill="#06080c" mask="url(#scope-hole)" />
            <circle cx="500" cy="500" r="300" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" />
            <line x1="200" y1="500" x2="800" y2="500" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
            <line x1="500" y1="200" x2="500" y2="800" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
            <circle cx="500" cy="500" r="3.5" fill="#ef4444" />
            {[420, 460, 540, 580].map((v) => (
              <g key={v}>
                <line x1={v} y1="493" x2={v} y2="507" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
                <line x1="493" y1={v} x2="507" y2={v} stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* Hitmarker Feedback near center when landing shots */}
      {!hud.isSniperScoped && !hud.paused && !summary && hud.hitMarkerTimer > 0 && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <svg className="h-9 w-9" viewBox="0 0 28 28">
            <g
              stroke={hud.hitMarkerKill ? '#ef4444' : hud.hitMarkerHeadshot ? '#f59e0b' : '#ffffff'}
              strokeWidth="2.4"
              strokeLinecap="round"
            >
              <line x1="5" y1="5" x2="10" y2="10" />
              <line x1="23" y1="5" x2="18" y2="10" />
              <line x1="5" y1="23" x2="10" y2="18" />
              <line x1="23" y1="23" x2="18" y2="18" />
            </g>
          </svg>
        </div>
      )}

      {/* TOP LEFT: Tactical Minimap Radar */}
      <div className="fixed left-4 top-4 flex flex-col gap-1.5">
        <div className="relative overflow-hidden rounded-lg border border-white/15 bg-[#0B0E14]/82 p-1.5">
          <svg width={radarSize} height={radarSize} className="block">
            <rect width={radarSize} height={radarSize} fill="#0F1520" rx="4" />
            {/* Grid crosshairs */}
            <line x1={radarHalf} y1={0} x2={radarHalf} y2={radarSize} stroke="rgba(148,163,184,0.14)" />
            <line x1={0} y1={radarHalf} x2={radarSize} y2={radarHalf} stroke="rgba(148,163,184,0.14)" />
            <circle cx={radarHalf} cy={radarHalf} r={radarHalf - 16} fill="none" stroke="rgba(148,163,184,0.12)" />

            {/* BR Storm Safe Zone Ring */}
            {hud.mode === 'battle_royale' && (
              <circle
                cx={stormCenter.x}
                cy={stormCenter.y}
                r={stormR}
                fill="rgba(6, 182, 212, 0.08)"
                stroke="#06b6d4"
                strokeWidth="1.5"
              />
            )}

            {/* Radar Blips */}
            {hud.blips.map((b, i) => {
              const p = toRadar(b.x, b.z);
              if (b.kind === 'zone_a' || b.kind === 'zone_b' || b.kind === 'zone_c') {
                const fill =
                  b.owner === 'ally' ? '#38bdf8' : b.owner === 'enemy' ? '#ef4444' : '#e2e8f0';
                return (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y} r={7} fill={fill} opacity={0.25} />
                    <text
                      x={p.x}
                      y={p.y + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill={fill}
                    >
                      {b.label}
                    </text>
                  </g>
                );
              }
              if (b.kind === 'station') {
                return (
                  <rect
                    key={i}
                    x={p.x - 3}
                    y={p.y - 3}
                    width={6}
                    height={6}
                    fill="#d946ef"
                  />
                );
              }
              if (b.kind === 'airdrop') {
                return <circle key={i} cx={p.x} cy={p.y} r={4.5} fill="#f59e0b" />;
              }
              if (b.kind === 'loot') {
                return <circle key={i} cx={p.x} cy={p.y} r={2} fill="#38bdf8" opacity={0.8} />;
              }
              const color =
                b.kind === 'ally' ? '#38bdf8' : b.kind === 'zombie' ? '#4ade80' : '#ef4444';
              return <circle key={i} cx={p.x} cy={p.y} r={3} fill={color} />;
            })}

            {/* Player Arrow */}
            <g
              transform={`translate(${playerRadar.x}, ${playerRadar.y}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}
            >
              <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#f59e0b" />
            </g>
          </svg>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
          <span>{hud.mapName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-amber-400">
            {hud.kills} K / {hud.deaths} D
          </span>
        </div>
      </div>

      {/* TOP CENTER: Mode Scoreboard */}
      <div className="fixed left-1/2 top-4 -translate-x-1/2 flex flex-col items-center gap-1.5">
        {hud.mode === 'multiplayer' && (
          <div className="flex items-center gap-4 rounded-lg border border-white/12 bg-[#0B0E14]/84 px-5 py-2">
            <div className="text-right">
              <div className="text-[10px] text-sky-400 font-medium">ALLIES</div>
              <div className="font-mono-tabular font-display text-2xl font-bold text-white">
                {hud.allyScore}
              </div>
            </div>
            <div className="flex flex-col items-center border-x border-white/10 px-4">
              <span className="text-[10px] font-medium text-slate-400">
                {hud.mpSubMode === 'domination' ? 'DOMINATION' : hud.mpSubMode === 'ffa' ? 'FREE-FOR-ALL' : 'TDM'}
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-amber-400">
                {formatTimer(hud.timeRemaining)}
              </span>
              <span className="text-[10px] text-slate-400">Goal {hud.scoreLimit}</span>
            </div>
            <div className="text-left">
              <div className="text-[10px] text-rose-400 font-medium">HOSTILES</div>
              <div className="font-mono-tabular font-display text-2xl font-bold text-white">
                {hud.enemyScore}
              </div>
            </div>
          </div>
        )}

        {hud.mode === 'multiplayer' && hud.domZones.length > 0 && (
          <div className="flex items-center gap-2">
            {hud.domZones.map((z) => (
              <div
                key={z.label}
                className={`flex h-7 w-7 items-center justify-center rounded border text-xs font-bold ${
                  z.owner === 'ally'
                    ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                    : z.owner === 'enemy'
                    ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                    : 'border-white/20 bg-[#0B0E14]/80 text-slate-200'
                }`}
              >
                {z.label}
              </div>
            ))}
          </div>
        )}

        {hud.mode === 'zombies' && (
          <div className="flex items-center gap-5 rounded-lg border border-white/12 bg-[#0B0E14]/86 px-5 py-2">
            <div className="text-center">
              <div className="text-[10px] text-emerald-400 font-medium">WAVE</div>
              <div className="font-mono-tabular font-display text-2xl font-bold text-white">
                {hud.zombieWave}
              </div>
            </div>
            <div className="border-x border-white/10 px-4 text-center">
              <div className="text-[10px] text-slate-400">REMAINING</div>
              <div className="font-mono-tabular text-lg font-bold text-rose-400">
                {hud.zombiesRemaining}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] text-amber-400 font-medium">POINTS</div>
              <div className="font-mono-tabular font-display text-2xl font-bold text-amber-300">
                {hud.zombiePoints}
              </div>
            </div>
          </div>
        )}

        {hud.mode === 'battle_royale' && (
          <div className="flex items-center gap-5 rounded-lg border border-white/12 bg-[#0B0E14]/86 px-5 py-2">
            <div className="text-center">
              <div className="text-[10px] text-cyan-400 font-medium">ALIVE</div>
              <div className="font-mono-tabular font-display text-2xl font-bold text-white">
                {hud.brAlive} <span className="text-xs text-slate-400">/ {hud.brTotal}</span>
              </div>
            </div>
            <div className="border-x border-white/10 px-4 text-center">
              <div className="text-[10px] text-slate-400">STORM PHASE</div>
              <div className="font-mono-tabular text-sm font-semibold text-cyan-300">
                Phase {hud.brStormPhase} · {Math.round(hud.brStormRadius)}m
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] text-amber-400 font-medium">KILLS</div>
              <div className="font-mono-tabular font-display text-2xl font-bold text-amber-400">
                {hud.kills}
              </div>
            </div>
          </div>
        )}

        {/* Announcement Banner */}
        {hud.bannerText && (
          <div className="mt-2 rounded-lg border border-amber-500/40 bg-[#0B0E14]/88 px-5 py-2 text-center">
            <div className="font-display text-base font-bold tracking-wide text-amber-400">
              {hud.bannerText}
            </div>
            {hud.bannerSub && <div className="text-xs text-slate-300">{hud.bannerSub}</div>}
          </div>
        )}
      </div>

      {/* TOP RIGHT: Controls & Kill Feed */}
      <div className="fixed right-4 top-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onToggleMute}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0B0E14]/84 text-slate-200 hover:bg-white/10"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onPauseToggle}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0E14]/84 px-3 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Menu (P)</span>
          </button>
        </div>

        {/* Kill Feed */}
        <div className="flex flex-col items-end gap-1">
          {hud.killFeed.map((item) => (
            <div
              key={item.id}
              className="rounded border border-white/10 bg-[#0B0E14]/80 px-2.5 py-1 text-xs"
            >
              <span className={item.isPlayerKiller ? 'font-semibold text-amber-400' : 'text-sky-300'}>
                {item.killer}
              </span>
              <span className="mx-1.5 text-slate-400">
                [{item.weapon}
                {item.headshot ? ' · HS' : ''}]
              </span>
              <span className={item.isPlayerVictim ? 'font-semibold text-rose-400' : 'text-slate-200'}>
                {item.victim}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* CENTER-BOTTOM: Interactive Station / Loot Crate Prompt */}
      {hud.interactPrompt && !hud.paused && !summary && (
        <div className="pointer-events-auto fixed bottom-28 left-1/2 -translate-x-1/2">
          <button
            onClick={onInteract}
            className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
              hud.interactPrompt.canAfford
                ? 'border-amber-500 bg-[#0B0E14]/92 text-white hover:bg-amber-500/20'
                : 'border-rose-500/60 bg-[#0B0E14]/90 text-rose-300'
            }`}
          >
            <span className="rounded bg-amber-500 px-2 py-0.5 font-mono-tabular text-xs font-bold text-slate-950">
              {hud.interactPrompt.keyHint}
            </span>
            <span>{hud.interactPrompt.label}</span>
            {hud.interactPrompt.cost !== undefined && (
              <span className="font-mono-tabular text-xs text-amber-400">
                {hud.interactPrompt.cost} PTS
              </span>
            )}
          </button>
        </div>
      )}

      {/* BOTTOM LEFT: Health, Armor Plates & Status */}
      <div className="fixed bottom-4 left-4 flex flex-col gap-2">
        <div className="w-60 rounded-lg border border-white/12 bg-[#0B0E14]/84 p-3">
          {hud.mode === 'battle_royale' && (
            <div className="mb-2">
              <div className="flex items-center justify-between text-[11px] text-cyan-300">
                <span className="flex items-center gap-1 font-medium">
                  <Shield className="h-3.5 w-3.5" /> Armor
                </span>
                <span className="font-mono-tabular font-semibold">
                  {hud.armor} / {hud.maxArmor}
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all duration-100"
                  style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="font-medium">Health</span>
            <span className="font-mono-tabular font-bold text-white">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                hud.hp < 35 ? 'bg-rose-500' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
            />
          </div>

          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
            {hud.hasJuggernog && <span className="text-amber-400">Juggernog</span>}
            {hud.isPackAPunched && <span className="text-fuchsia-400">Pack-a-Punched</span>}
            {hud.uavActive && <span className="text-sky-400">UAV Active</span>}
            {!hud.hasJuggernog && !hud.isPackAPunched && !hud.uavActive && (
              <span>Swipe L: Move/Run · Swipe R: Aim/Fire · Flick: Slide</span>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM CENTER: Compact Quick Tactical Controls (usable via touch, click, or keyboard) */}
      {!hud.paused && !summary && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 flex max-w-[92vw] items-center gap-1.5 overflow-x-auto rounded-lg border border-white/10 bg-[#0B0E14]/82 px-2.5 py-1.5">
          {!hud.pointerLocked && (
            <button
              onClick={onLockPointer}
              className="flex items-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Lock Mouse Aim
            </button>
          )}
          <button
            onClick={onSprintToggle}
            className={`rounded px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              hud.isSprinting ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            {hud.isSprinting ? 'Running' : 'Run'}
          </button>
          <button
            onClick={onDash}
            className="rounded bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
          >
            Slide
          </button>
          <button
            onMouseDown={() => onFireDown(true)}
            onMouseUp={() => onFireDown(false)}
            onMouseLeave={() => onFireDown(false)}
            onTouchStart={() => onFireDown(true)}
            onTouchEnd={() => onFireDown(false)}
            className="rounded bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15 whitespace-nowrap"
          >
            Fire
          </button>
          <button
            onClick={onAdsToggle}
            className={`rounded px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              hud.isAds ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            ADS Zoom (RMB)
          </button>
          <button
            onClick={onReload}
            className="rounded bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
          >
            Reload (R)
          </button>
          <button
            onClick={() => onSwapWeapon()}
            className="rounded bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
          >
            Swap (1/2)
          </button>
          <button
            onClick={onGrenade}
            className="rounded bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
          >
            Frag (G) · {hud.grenades}
          </button>
          {hud.mode === 'battle_royale' && (
            <button
              onClick={onArmorPlate}
              className="rounded bg-cyan-500/20 border border-cyan-400/40 px-2.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30 whitespace-nowrap"
            >
              Plate (Q) · {hud.armorPlates}
            </button>
          )}
          {hud.mode === 'multiplayer' && (hud.uavReady || hud.airstrikeReady) && (
            <button
              onClick={onScorestreak}
              className="rounded bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              {hud.airstrikeReady ? 'Predator Strike (E)' : 'Deploy UAV (E)'}
            </button>
          )}
        </div>
      )}

      {/* BOTTOM RIGHT: Weapon, Equipped Skin & Ammo Counter */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2">
        <div className="w-64 rounded-lg border border-white/12 bg-[#0B0E14]/86 p-3.5 text-right">
          <div className="flex items-center justify-between text-xs">
            <span className={`font-medium ${rColor}`}>{hud.weaponSkinName}</span>
            <span className="text-slate-400">{hud.weaponCategory}</span>
          </div>
          <div className="font-display text-lg font-bold tracking-wide text-white">
            {hud.weaponName}
          </div>

          {hud.isReloading ? (
            <div className="mt-2">
              <div className="flex items-center justify-between text-xs text-amber-400">
                <span>Reloading</span>
                <span className="font-mono-tabular">{Math.round(hud.reloadProgress * 100)}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-500"
                  style={{ width: `${hud.reloadProgress * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="mt-1 flex items-baseline justify-end gap-2">
              <span
                className={`font-mono-tabular font-display text-3xl font-bold ${
                  hud.ammoInMag <= Math.ceil(hud.magSize * 0.25) ? 'text-rose-400' : 'text-white'
                }`}
              >
                {hud.weaponCategory === 'Melee' ? '∞' : hud.ammoInMag}
              </span>
              {hud.weaponCategory !== 'Melee' && (
                <span className="font-mono-tabular text-sm text-slate-400">
                  / {hud.ammoReserve}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* PAUSE MODAL */}
      {hud.paused && !summary && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#06080D]/80">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#101622] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Match Paused</h2>
            <p className="mt-1 text-sm text-slate-400">
              {hud.mapName} · {hud.kills} Eliminations · {hud.headshots} Headshots
            </p>
            <div className="mt-5 space-y-2 rounded-lg border border-white/10 bg-[#0B0E14] p-3.5 text-xs text-slate-300">
              <div className="flex justify-between">
                <span>Move / Sprint / Slide</span>
                <span className="font-mono-tabular text-slate-400">WASD / Shift / Space</span>
              </div>
              <div className="flex justify-between">
                <span>Shoot / ADS Zoom</span>
                <span className="font-mono-tabular text-slate-400">Left Click / Right Click</span>
              </div>
              <div className="flex justify-between">
                <span>Reload / Swap / Grenade</span>
                <span className="font-mono-tabular text-slate-400">R / 1-2 / G</span>
              </div>
              <div className="flex justify-between">
                <span>Interact / Armor Plate / Streak</span>
                <span className="font-mono-tabular text-slate-400">F / Q / E</span>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={onLockPointer}
                className="flex-1 rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
              >
                Resume Match
              </button>
              <button
                onClick={onExitToLobby}
                className="rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MATCH SUMMARY OVERLAY */}
      {summary && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#06080D]/86">
          <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#101622] p-7 text-center shadow-2xl">
            <div
              className={`font-display text-4xl font-bold tracking-wider ${
                summary.victory ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {summary.headline}
            </div>
            <p className="mt-1 text-sm text-slate-300">{summary.subtitle}</p>
            <p className="mt-0.5 text-xs text-slate-400">{summary.mapName}</p>

            <div className="mt-6 grid grid-cols-4 gap-3 rounded-lg border border-white/10 bg-[#0B0E14] p-4">
              <div>
                <div className="text-[11px] text-slate-400">Eliminations</div>
                <div className="font-mono-tabular mt-1 text-xl font-bold text-white">
                  {summary.kills}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Headshots</div>
                <div className="font-mono-tabular mt-1 text-xl font-bold text-amber-400">
                  {summary.headshots}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">
                  {summary.zombieWave ? 'Wave' : summary.placement ? 'Rank' : 'Deaths'}
                </div>
                <div className="font-mono-tabular mt-1 text-xl font-bold text-slate-200">
                  {summary.zombieWave
                    ? summary.zombieWave
                    : summary.placement
                    ? `#${summary.placement}`
                    : summary.deaths}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">XP Earned</div>
                <div className="font-mono-tabular mt-1 text-xl font-bold text-emerald-400">
                  +{summary.xpEarned}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={onPlayAgain}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                Deploy Again
              </button>
              <button
                onClick={onExitToLobby}
                className="flex-1 rounded-lg border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
