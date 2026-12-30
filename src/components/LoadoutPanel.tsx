import React, { useState } from 'react';
import {
  ATTACHMENTS,
  computeWeaponStats,
  getOperatorSkinById,
  getWeaponById,
  getWeaponSkinById,
  PERKS,
  RARITY_COLORS,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/catalog';
import { soundEngine } from '../game/audio';
import { AttachmentSlot, CustomLoadout, WeaponAttachments } from '../game/types';
import { ShowcaseMode } from './ShowcaseStage';

interface LoadoutPanelProps {
  loadouts: CustomLoadout[];
  activeIndex: number;
  onSelectLoadoutIndex: (index: number) => void;
  onUpdateLoadout: (updated: CustomLoadout) => void;
  onShowcaseModeChange: (mode: ShowcaseMode) => void;
  onOpenSkinsVault: () => void;
  onClose: () => void;
}

const ATTACHMENT_SLOTS: Array<{ key: AttachmentSlot; label: string }> = [
  { key: 'optic', label: 'Optic' },
  { key: 'muzzle', label: 'Muzzle' },
  { key: 'barrel', label: 'Barrel' },
  { key: 'underbarrel', label: 'Underbarrel' },
  { key: 'magazine', label: 'Magazine' },
];

export const LoadoutPanel: React.FC<LoadoutPanelProps> = ({
  loadouts,
  activeIndex,
  onSelectLoadoutIndex,
  onUpdateLoadout,
  onShowcaseModeChange,
  onOpenSkinsVault,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'weapons' | 'gunsmith' | 'skins' | 'perks'>('gunsmith');
  const [activeAttSlot, setActiveAttSlot] = useState<AttachmentSlot>('optic');

  const loadout = loadouts[activeIndex];
  const primaryDef = getWeaponById(loadout.primaryWeaponId);
  const secondaryDef = getWeaponById(loadout.secondaryWeaponId);
  const primarySkin = getWeaponSkinById(loadout.primarySkinId);
  const opSkin = getOperatorSkinById(loadout.operatorSkinId);
  const computed = computeWeaponStats(primaryDef, loadout.primaryAttachments);

  const primaryWeapons = WEAPONS.filter((w) => w.slot === 'primary');
  const secondaryWeapons = WEAPONS.filter((w) => w.slot === 'secondary');
  const slotAttachments = ATTACHMENTS.filter((a) => a.slot === activeAttSlot);

  const handleAttachmentPick = (slot: AttachmentSlot, attId: string) => {
    soundEngine.playUiClick();
    const nextAtt: WeaponAttachments = {
      ...loadout.primaryAttachments,
      [slot]: attId,
    };
    onUpdateLoadout({ ...loadout, primaryAttachments: nextAtt });
    onShowcaseModeChange('primary_weapon');
  };

  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 top-20 z-20 flex w-full max-w-[470px] flex-col rounded-xl border border-white/10 bg-[#0D1119]/92 text-slate-100 shadow-2xl">
      {/* Header + 5 Loadout Slot Selector */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white">
            Custom Loadouts & Gunsmith
          </h2>
          <p className="text-xs text-slate-400">
            {primaryDef.name} · {primarySkin.name} · {opSkin.name}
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

      {/* 5 Loadout Slots */}
      <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5 overflow-x-auto">
        {loadouts.map((l, idx) => (
          <button
            key={l.id}
            onClick={() => {
              soundEngine.playUiClick();
              onSelectLoadoutIndex(idx);
              onShowcaseModeChange('primary_weapon');
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              idx === activeIndex
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#161D2B] text-slate-300 hover:bg-[#1E2738]'
            }`}
          >
            Slot {idx + 1}
          </button>
        ))}
      </div>

      {/* Live Weapon Stats Bar */}
      <div className="grid grid-cols-3 gap-x-4 gap-y-2 border-b border-white/10 bg-[#111724]/80 px-4 py-3">
        {(
          [
            ['Damage', computed.display.damage],
            ['Fire Rate', computed.display.fireRate],
            ['Accuracy', computed.display.accuracy],
            ['Mobility', computed.display.mobility],
            ['Range', computed.display.range],
            ['Control', computed.display.control],
          ] as Array<[string, number]>
        ).map(([label, val]) => (
          <div key={label}>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{label}</span>
              <span className="font-mono-tabular font-semibold text-slate-200">{val}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-150"
                style={{ width: `${val}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Sub-Section Segmented Tabs */}
      <div className="flex items-center gap-1 border-b border-white/10 px-4 py-2">
        {(
          [
            ['gunsmith', 'Gunsmith'],
            ['weapons', 'Weapons'],
            ['skins', 'Camo & Skins'],
            ['perks', 'Perks'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              soundEngine.playUiClick();
              setSubTab(id);
              onShowcaseModeChange(id === 'perks' ? 'operator' : 'primary_weapon');
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              subTab === id
                ? 'bg-white/12 text-amber-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {subTab === 'gunsmith' && (
          <>
            {/* 5 Attachment Slot Buttons */}
            <div className="grid grid-cols-5 gap-1.5">
              {ATTACHMENT_SLOTS.map((s) => (
                <button
                  key={s.key}
                  onClick={() => {
                    soundEngine.playUiClick();
                    setActiveAttSlot(s.key);
                    onShowcaseModeChange('primary_weapon');
                  }}
                  className={`rounded-md border px-2 py-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    activeAttSlot === s.key
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-[#151C29] text-slate-300 hover:border-white/20'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {slotAttachments.map((att) => {
                const selected = loadout.primaryAttachments[activeAttSlot] === att.id;
                return (
                  <button
                    key={att.id}
                    onClick={() => handleAttachmentPick(activeAttSlot, att.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-amber-500/70 bg-amber-500/10'
                        : 'border-white/10 bg-[#141B27] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{att.name}</span>
                      <span className="text-[11px] font-medium text-amber-400">
                        {selected ? 'Equipped' : 'Equip'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{att.summary}</p>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {subTab === 'weapons' && (
          <>
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-400">
                Primary Weapon · {primaryDef.category}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {primaryWeapons.map((w) => {
                  const active = loadout.primaryWeaponId === w.id;
                  return (
                    <button
                      key={w.id}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onUpdateLoadout({ ...loadout, primaryWeaponId: w.id });
                        onShowcaseModeChange('primary_weapon');
                      }}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-amber-500 bg-amber-500/12'
                          : 'border-white/10 bg-[#141B27] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-white">{w.name}</span>
                        <span className="text-[11px] text-slate-400">{w.category}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{w.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold text-slate-400">
                Secondary Weapon · {secondaryDef.category}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {secondaryWeapons.map((w) => {
                  const active = loadout.secondaryWeaponId === w.id;
                  return (
                    <button
                      key={w.id}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onUpdateLoadout({ ...loadout, secondaryWeaponId: w.id });
                        onShowcaseModeChange('secondary_weapon');
                      }}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-amber-500 bg-amber-500/12'
                          : 'border-white/10 bg-[#141B27] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-white">{w.name}</span>
                        <span className="text-[11px] text-slate-400">{w.category}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{w.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {subTab === 'skins' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                All {WEAPON_SKINS.length} Weapon Camos Unlocked
              </span>
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  onOpenSkinsVault();
                }}
                className="text-xs font-medium text-amber-400 hover:underline whitespace-nowrap"
              >
                Open Full Skins Vault
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {WEAPON_SKINS.map((sk) => {
                const active = loadout.primarySkinId === sk.id;
                const rStyle = RARITY_COLORS[sk.rarity];
                return (
                  <button
                    key={sk.id}
                    onClick={() => {
                      soundEngine.playUiClick();
                      onUpdateLoadout({ ...loadout, primarySkinId: sk.id });
                      onShowcaseModeChange('primary_weapon');
                    }}
                    className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/12'
                        : 'border-white/10 bg-[#141B27] hover:border-white/25'
                    }`}
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded border border-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${sk.primaryHex}, ${sk.secondaryHex}, ${sk.accentHex})`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{sk.name}</div>
                      <div className={`text-[11px] ${rStyle.text}`}>{sk.rarity}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {subTab === 'perks' && (
          <div className="space-y-2.5">
            <div className="text-xs text-slate-400">Select Active Combat Perk</div>
            {PERKS.map((perk) => {
              const active = loadout.perkId === perk.id;
              return (
                <button
                  key={perk.id}
                  onClick={() => {
                    soundEngine.playUiClick();
                    onUpdateLoadout({ ...loadout, perkId: perk.id });
                  }}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-amber-500 bg-amber-500/12'
                      : 'border-white/10 bg-[#141B27] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-white">{perk.name}</span>
                    <span className="text-[11px] text-slate-400">
                      {perk.category} Perk · {active ? 'Active' : 'Select'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{perk.description}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
