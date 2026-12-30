import React, { useState } from 'react';
import {
  OPERATOR_SKINS,
  RARITY_COLORS,
  WEAPON_SKINS,
} from '../game/catalog';
import { soundEngine } from '../game/audio';
import { CustomLoadout, SkinRarity } from '../game/types';
import { ShowcaseMode } from './ShowcaseStage';

interface SkinsVaultPanelProps {
  loadout: CustomLoadout;
  onUpdateLoadout: (updated: CustomLoadout) => void;
  onShowcaseModeChange: (mode: ShowcaseMode) => void;
  onClose: () => void;
}

export const SkinsVaultPanel: React.FC<SkinsVaultPanelProps> = ({
  loadout,
  onUpdateLoadout,
  onShowcaseModeChange,
  onClose,
}) => {
  const [vaultTab, setVaultTab] = useState<'weapon' | 'operator' | 'secondary'>('weapon');
  const [rarityFilter, setRarityFilter] = useState<'All' | SkinRarity>('All');

  const filteredWeapons =
    rarityFilter === 'All'
      ? WEAPON_SKINS
      : WEAPON_SKINS.filter((s) => s.rarity === rarityFilter);

  const filteredOperators =
    rarityFilter === 'All'
      ? OPERATOR_SKINS
      : OPERATOR_SKINS.filter((s) => s.rarity === rarityFilter);

  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 top-20 z-20 flex w-full max-w-[490px] flex-col rounded-xl border border-white/10 bg-[#0D1119]/92 text-slate-100 shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white">
            All Skins Vault
          </h2>
          <p className="text-xs text-slate-400">
            {WEAPON_SKINS.length} Weapon Skins · {OPERATOR_SKINS.length} Operators · 100% Unlocked
          </p>
        </div>
        <button
          onClick={() => {
            soundEngine.playUiClick();
            onClose();
          }}
          className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          Done
        </button>
      </div>

      {/* Category Switcher */}
      <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
        {(
          [
            ['weapon', 'Primary Camos', 'primary_weapon'],
            ['secondary', 'Secondary Camos', 'secondary_weapon'],
            ['operator', 'Operator Skins', 'operator'],
          ] as const
        ).map(([key, label, mode]) => (
          <button
            key={key}
            onClick={() => {
              soundEngine.playUiClick();
              setVaultTab(key);
              onShowcaseModeChange(mode);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              vaultTab === key
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#161D2B] text-slate-300 hover:bg-[#1E2738]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Rarity Filter */}
      <div className="flex items-center gap-1 border-b border-white/10 px-4 py-2 overflow-x-auto">
        {(['All', 'Mythic', 'Completionist', 'Legendary', 'Epic', 'Rare'] as const).map((r) => (
          <button
            key={r}
            onClick={() => {
              soundEngine.playUiClick();
              setRarityFilter(r);
            }}
            className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              rarityFilter === r
                ? 'bg-white/15 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Skins Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {vaultTab === 'operator' ? (
          <div className="grid grid-cols-1 gap-2.5">
            {filteredOperators.map((op) => {
              const equipped = loadout.operatorSkinId === op.id;
              const rStyle = RARITY_COLORS[op.rarity];
              return (
                <button
                  key={op.id}
                  onClick={() => {
                    soundEngine.playUiClick();
                    onUpdateLoadout({ ...loadout, operatorSkinId: op.id });
                    onShowcaseModeChange('operator');
                  }}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    equipped
                      ? 'border-amber-500 bg-amber-500/12'
                      : 'border-white/10 bg-[#141B27] hover:border-white/25'
                  }`}
                >
                  <div
                    className="h-11 w-11 shrink-0 rounded-md border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${op.armorHex} 40%, ${op.visorHex} 100%)`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white truncate">
                        {op.name}
                      </span>
                      <span className={`text-[11px] font-medium shrink-0 ${rStyle.text}`}>
                        {op.rarity}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">{op.description}</p>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Unlocked · {equipped ? 'Equipped on Loadout' : 'Click to Equip'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {filteredWeapons.map((sk) => {
              const equipped =
                vaultTab === 'weapon'
                  ? loadout.primarySkinId === sk.id
                  : loadout.secondarySkinId === sk.id;
              const rStyle = RARITY_COLORS[sk.rarity];
              return (
                <button
                  key={sk.id}
                  onClick={() => {
                    soundEngine.playUiClick();
                    if (vaultTab === 'weapon') {
                      onUpdateLoadout({ ...loadout, primarySkinId: sk.id });
                      onShowcaseModeChange('primary_weapon');
                    } else {
                      onUpdateLoadout({ ...loadout, secondarySkinId: sk.id });
                      onShowcaseModeChange('secondary_weapon');
                    }
                  }}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    equipped
                      ? 'border-amber-500 bg-amber-500/12'
                      : 'border-white/10 bg-[#141B27] hover:border-white/25'
                  }`}
                >
                  <div
                    className="h-11 w-11 shrink-0 rounded-md border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${sk.primaryHex}, ${sk.secondaryHex}, ${sk.accentHex})`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white truncate">
                        {sk.name}
                      </span>
                      <span className={`text-[11px] font-medium shrink-0 ${rStyle.text}`}>
                        {sk.rarity}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">{sk.description}</p>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Unlocked · {equipped ? 'Equipped' : 'Click to Apply'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
