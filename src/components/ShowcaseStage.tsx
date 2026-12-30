import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getMapById,
  getOperatorSkinById,
  getWeaponById,
  getWeaponSkinById,
  MEDIA_ASSETS,
  OPERATOR_SKINS,
  RARITY_COLORS,
  WEAPON_SKINS,
} from '../game/catalog';
import { soundEngine } from '../game/audio';
import { CustomLoadout, MapId } from '../game/types';

export type ShowcaseMode = 'operator' | 'primary_weapon' | 'secondary_weapon';

interface ShowcaseStageProps {
  loadout: CustomLoadout;
  mapId: MapId;
  showcaseMode: ShowcaseMode;
  onCycleSkin?: (direction: 1 | -1) => void;
}

const SKIN_FILTER_MAP: Record<string, string> = {
  glorious_blaze: 'contrast(1.08) saturate(1.18)',
  gunmetal_real: 'saturate(0.18) contrast(1.12) brightness(0.92)',
  multicam_real: 'sepia(0.45) hue-rotate(25deg) saturate(0.85) contrast(1.05)',
  walnut_blued: 'sepia(0.5) saturate(1.05) brightness(0.88)',
  dark_matter: 'hue-rotate(235deg) saturate(1.5) contrast(1.12)',
  morningstar: 'contrast(1.12) saturate(1.28) brightness(1.02)',
  diamond: 'saturate(0.28) brightness(1.22) contrast(1.1)',
  damascus: 'hue-rotate(180deg) saturate(1.25) contrast(1.15)',
  gold: 'sepia(0.88) saturate(1.65) brightness(1.08)',
  platinum: 'saturate(0.05) brightness(1.18) contrast(1.14)',
  cyber_circuit: 'hue-rotate(155deg) saturate(1.4) contrast(1.1)',
  jade_dragon: 'hue-rotate(95deg) saturate(1.35) brightness(0.95)',
  red_action: 'hue-rotate(-25deg) saturate(1.55) contrast(1.1)',
  glacier: 'hue-rotate(165deg) brightness(1.18) saturate(0.9)',
  neon_tiger: 'saturate(1.45) contrast(1.12)',
};

export const ShowcaseStage: React.FC<ShowcaseStageProps> = ({
  loadout,
  mapId,
  showcaseMode,
  onCycleSkin,
}) => {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState(0);
  const swipeStartX = useRef<number | null>(null);
  const emberCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeWeapon = getWeaponById(
    showcaseMode === 'secondary_weapon' ? loadout.secondaryWeaponId : loadout.primaryWeaponId
  );
  const activeSkin = getWeaponSkinById(
    showcaseMode === 'secondary_weapon' ? loadout.secondarySkinId : loadout.primarySkinId
  );
  const opSkin = getOperatorSkinById(loadout.operatorSkinId);
  const activeMap = getMapById(mapId);

  const isBlaze =
    activeSkin.id === 'glorious_blaze' || activeSkin.id === 'morningstar';
  const showWeapon = showcaseMode !== 'operator';

  const heroImage = showWeapon
    ? MEDIA_ASSETS.gloriousBlazeHero
    : MEDIA_ASSETS.operatorTacticalHero;

  const skinFilter = showWeapon
    ? SKIN_FILTER_MAP[activeSkin.id] || 'none'
    : 'none';

  const rarityInfo = RARITY_COLORS[showWeapon ? activeSkin.rarity : opSkin.rarity];

  const totalCount = showWeapon ? WEAPON_SKINS.length : OPERATOR_SKINS.length;
  const activeIdx = showWeapon
    ? WEAPON_SKINS.findIndex((s) => s.id === activeSkin.id)
    : OPERATOR_SKINS.findIndex((o) => o.id === opSkin.id);

  const handleCycle = (dir: 1 | -1) => {
    if (!onCycleSkin) return;
    soundEngine.playUiClick();
    onCycleSkin(dir);
  };

  const startSwipe = (x: number) => {
    swipeStartX.current = x;
    setDragOffset(0);
  };

  const moveSwipe = (x: number) => {
    if (swipeStartX.current === null) return;
    const dx = x - swipeStartX.current;
    setDragOffset(Math.max(-140, Math.min(140, dx)));
  };

  const endSwipe = (x: number) => {
    if (swipeStartX.current === null) return;
    const dx = x - swipeStartX.current;
    swipeStartX.current = null;
    setDragOffset(0);
    if (Math.abs(dx) > 48) {
      handleCycle(dx < 0 ? 1 : -1);
    }
  };

  // Animated floating fire embers / ambient dust particles over the photorealistic key art
  useEffect(() => {
    const canvas = emberCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const resize = () => {
      canvas.width = canvas.clientWidth || window.innerWidth;
      canvas.height = canvas.clientHeight || window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const embers = Array.from({ length: isBlaze ? 55 : 24 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vy: -(isBlaze ? 28 + Math.random() * 52 : 10 + Math.random() * 18),
      vx: (Math.random() - 0.5) * (isBlaze ? 36 : 12),
      r: isBlaze ? 1.5 + Math.random() * 3.0 : 1.0 + Math.random() * 1.8,
      alpha: 0.25 + Math.random() * 0.7,
    }));

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const e of embers) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y < -12) {
          e.y = canvas.height + 10;
          e.x = Math.random() * canvas.width;
        }
        if (e.x < -10) e.x = canvas.width + 10;
        if (e.x > canvas.width + 10) e.x = -10;

        ctx.globalAlpha = e.alpha;
        if (isBlaze) {
          const grad = ctx.createRadialGradient(e.x, e.y, 0.2, e.x, e.y, e.r * 2.4);
          grad.addColorStop(0, '#fef08a');
          grad.addColorStop(0.5, '#f97316');
          grad.addColorStop(1, 'rgba(249,115,22,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = activeSkin.id === 'dark_matter' ? '#d946ef' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [isBlaze, activeSkin.id]);

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#090C11] cursor-grab active:cursor-grabbing select-none"
      style={{ touchAction: 'pan-y' }}
      onMouseMove={(e) => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        setParallax({ x: nx, y: ny });
        moveSwipe(e.clientX);
      }}
      onMouseDown={(e) => startSwipe(e.clientX)}
      onMouseUp={(e) => endSwipe(e.clientX)}
      onMouseLeave={(e) => endSwipe(e.clientX)}
      onTouchStart={(e) => {
        if (e.touches[0]) startSwipe(e.touches[0].clientX);
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) moveSwipe(e.touches[0].clientX);
      }}
      onTouchEnd={(e) => {
        const tx = e.changedTouches[0]?.clientX ?? swipeStartX.current ?? 0;
        endSwipe(tx);
      }}
    >
      {/* Subtle Background Map Layer behind Operator / Weapon Showcase */}
      {activeMap.imageUrl && (
        <img
          src={activeMap.imageUrl}
          alt={activeMap.name}
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover opacity-22 transition-all duration-500"
          style={{
            transform: `scale(1.06) translate(${parallax.x * -10}px, ${parallax.y * -6}px)`,
          }}
        />
      )}

      {/* Primary Photorealistic Hero Showcase Layer (Weapon or Operator) */}
      <img
        key={heroImage}
        src={heroImage}
        alt={showWeapon ? `${activeWeapon.name} — ${activeSkin.name}` : opSkin.name}
        referrerPolicy="no-referrer"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 ease-out"
        style={{
          filter: skinFilter,
          transform: `scale(1.05) translate(${parallax.x * -16 + dragOffset * 0.45}px, ${parallax.y * -10}px)`,
        }}
      />

      {/* Living Color Accent Wash matching selected camo finish */}
      {showWeapon && activeSkin.id !== 'glorious_blaze' && (
        <div
          className="pointer-events-none absolute inset-0 mix-blend-color opacity-32 transition-colors duration-300"
          style={{
            background: `linear-gradient(125deg, ${activeSkin.primaryHex}, ${activeSkin.secondaryHex}, ${activeSkin.accentHex})`,
          }}
        />
      )}

      {/* Cinematic contrast scrim for effortless HUD legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090C11]/95 via-[#090C11]/25 to-[#090C11]/65" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090C11]/80 via-transparent to-[#090C11]/60" />

      {/* Glorious Blaze Fiery Ember Particle Layer */}
      <canvas
        ref={emberCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Subtle Swipe Left/Right Skin Controls */}
      {onCycleSkin && (
        <>
          <button
            type="button"
            aria-label="Previous skin"
            onClick={(e) => {
              e.stopPropagation();
              handleCycle(-1);
            }}
            className="pointer-events-auto fixed left-4 top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0B0E14]/70 text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next skin"
            onClick={(e) => {
              e.stopPropagation();
              handleCycle(1);
            }}
            className="pointer-events-auto fixed right-4 top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0B0E14]/70 text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      {/* Clean Focused Skin Callout on Left Mid-Lower Stage */}
      <div className="pointer-events-none fixed left-6 bottom-48 z-10 max-w-sm">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold tracking-wider ${rarityInfo.text}`}>
            {showWeapon ? `${activeSkin.rarity} Weapon Finish` : `${opSkin.rarity} Operator`}
          </span>
          <span className="font-mono-tabular text-[11px] text-slate-400">
            {activeIdx + 1} / {totalCount}
          </span>
        </div>
        <div className="font-display text-3xl font-bold tracking-wide text-white drop-shadow">
          {showWeapon ? activeSkin.name : opSkin.name}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-300 drop-shadow">
          {showWeapon ? activeSkin.description : opSkin.description}
        </p>
        <div className="mt-1.5 text-[11px] text-slate-400">
          Swipe left or right to switch skins
        </div>
      </div>
    </div>
  );
};
