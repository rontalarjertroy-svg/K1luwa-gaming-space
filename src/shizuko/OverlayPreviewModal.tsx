import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { computeScaledGeometry, PROFILE_PRESETS } from './catalog';
import { generateApplyScript } from './scriptGenerator';
import { GameEntry, ProfileId, TunerConfig } from './types';

interface OverlayPreviewModalProps {
  game: GameEntry;
  config: TunerConfig;
  onChangeConfig: (next: TunerConfig) => void;
  onClose: () => void;
}

export const OverlayPreviewModal: React.FC<OverlayPreviewModalProps> = ({
  game,
  config,
  onChangeConfig,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [simBrightness, setSimBrightness] = useState(80);
  const scaled = computeScaledGeometry(config);

  const handleCopyLaunch = async () => {
    try {
      await navigator.clipboard.writeText(generateApplyScript(config, game));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard refusal
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-sm bg-[#0C1018] border-l border-slate-800 flex flex-col overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <div className="font-display text-base font-semibold text-slate-100">
              In-Game Overlay Preview
            </div>
            <div className="text-[11px] font-mono text-slate-400 truncate max-w-[230px]">
              {game.name}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close overlay"
            className="p-2 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 flex-1">
          {/* Live readouts */}
          <div className="grid grid-cols-3 border border-slate-800 bg-[#080B10] divide-x divide-slate-800 text-center">
            <div className="py-3 px-2">
              <div className="text-[10px] text-slate-500">Refresh</div>
              <div className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                {config.refreshRate === 'auto' ? 'Auto' : `${config.refreshRate} Hz`}
              </div>
            </div>
            <div className="py-3 px-2">
              <div className="text-[10px] text-slate-500">Scale</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {config.resolutionScale}%
              </div>
            </div>
            <div className="py-3 px-2">
              <div className="text-[10px] text-slate-500">Renderer</div>
              <div className="font-mono text-sm font-semibold text-sky-400">
                {config.renderer === 'skiavk' ? 'Vulkan' : config.renderer === 'skiagl' ? 'OpenGL' : 'Default'}
              </div>
            </div>
          </div>

          {/* Profile Switcher */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-400">Active Profile</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PROFILE_PRESETS) as ProfileId[]).map((id) => {
                const active = config.profile === id;
                return (
                  <button
                    key={id}
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        profile: id,
                        ...PROFILE_PRESETS[id].patch,
                      })
                    }
                    className={`py-2.5 px-3 text-xs font-medium border cursor-pointer transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-[#080B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {PROFILE_PRESETS[id].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick toggles */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="text-xs font-medium text-slate-400">Quick Controls</div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="font-sans text-slate-300">Brightness Lock Preview</span>
                <span className="text-slate-400">{simBrightness}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={simBrightness}
                onChange={(e) => setSimBrightness(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() =>
                  onChangeConfig({ ...config, dndWhilePlaying: !config.dndWhilePlaying })
                }
                className={`py-2.5 text-xs font-medium border cursor-pointer transition-colors ${
                  config.dndWhilePlaying
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-800 bg-[#080B10] text-slate-400'
                }`}
              >
                DND: {config.dndWhilePlaying ? 'On' : 'Off'}
              </button>
              <button
                onClick={() =>
                  onChangeConfig({ ...config, killBackgroundApps: !config.killBackgroundApps })
                }
                className={`py-2.5 text-xs font-medium border cursor-pointer transition-colors ${
                  config.killBackgroundApps
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-800 bg-[#080B10] text-slate-400'
                }`}
              >
                Trim BG: {config.killBackgroundApps ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <div className="text-xs font-mono text-slate-500 border-t border-slate-800 pt-4 leading-relaxed">
            Output target: {scaled.width}×{scaled.height} @ {scaled.dpi} DPI
            <br />
            Package: {game.packageName}
            <br />
            Mode: {config.privilege === 'root' ? 'Root su -c' : config.privilege === 'adb' ? 'ADB Shell' : 'Shizuku'}
          </div>
        </div>

        {/* Sticky footer CTA */}
        <div className="p-4 border-t border-slate-800 bg-[#080B10]">
          <button
            onClick={handleCopyLaunch}
            className="w-full py-3 flex items-center justify-center gap-2 text-xs font-semibold text-slate-950 bg-emerald-500 hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Launch Script Copied' : 'Copy Shizuku Launch Script'}
          </button>
        </div>
      </div>
    </div>
  );
};
