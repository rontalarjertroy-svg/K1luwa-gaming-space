import React from 'react';
import { RotateCcw } from 'lucide-react';
import { computeScaledGeometry, DEFAULT_TUNER, estimateImpact, PROFILE_PRESETS } from './catalog';
import {
  AnimationScale,
  GameEntry,
  GameModeApi,
  PrivilegeMode,
  ProfileId,
  RefreshRateTarget,
  RendererBackend,
  ResolutionScale,
  TunerConfig,
} from './types';

interface TunerViewProps {
  config: TunerConfig;
  activeGame: GameEntry;
  onChange: (next: TunerConfig) => void;
  onOpenScripts: () => void;
}

export const TunerView: React.FC<TunerViewProps> = ({
  config,
  activeGame,
  onChange,
  onOpenScripts,
}) => {
  const scaled = computeScaledGeometry(config);
  const impact = estimateImpact(config);
  const isRoot = config.privilege === 'root';

  const applyProfile = (profile: ProfileId) => {
    onChange({
      ...config,
      profile,
      ...PROFILE_PRESETS[profile].patch,
    });
  };

  const ToggleRow: React.FC<{
    label: string;
    commandHint: string;
    checked: boolean;
    disabled?: boolean;
    onToggle: () => void;
  }> = ({ label, commandHint, checked, disabled, onToggle }) => (
    <div
      className={`flex items-center justify-between gap-4 py-3 ${
        disabled ? 'opacity-45' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-100">{label}</div>
        <div className="text-[11px] font-mono text-slate-500 truncate">{commandHint}</div>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        role="switch"
        aria-checked={checked}
        className={`relative shrink-0 w-11 h-6 transition-colors border cursor-pointer disabled:cursor-not-allowed ${
          checked
            ? 'bg-emerald-500/20 border-emerald-500'
            : 'bg-[#090C12] border-slate-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 transition-transform ${
            checked ? 'translate-x-5 bg-emerald-400' : 'translate-x-0 bg-slate-500'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto bg-[#080B10]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
              Performance Tuner
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Target: <span className="text-slate-200">{activeGame.name}</span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="font-mono text-xs text-slate-500">{activeGame.packageName}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onChange({ ...DEFAULT_TUNER, privilege: config.privilege })}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 border border-slate-700 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
            <button
              onClick={onOpenScripts}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-500 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Generated Script
            </button>
          </div>
        </div>

        {/* Privilege Mode + Live Impact Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-800 bg-[#0D121B] divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          <div className="lg:col-span-5 p-4 flex flex-col justify-between gap-3">
            <div className="text-xs font-medium text-slate-400">Execution Mode</div>
            <div className="grid grid-cols-3 gap-1 bg-[#080B10] border border-slate-800 p-1">
              {(
                [
                  { id: 'shizuku', label: 'Shizuku' },
                  { id: 'adb', label: 'ADB Shell' },
                  { id: 'root', label: 'Root su -c' },
                ] as Array<{ id: PrivilegeMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => onChange({ ...config, privilege: m.id })}
                  className={`py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    config.privilege === m.id
                      ? m.id === 'root'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {config.privilege === 'root'
                ? 'Unlocks sysfs CPU governor and I/O queue tweaks alongside Shizuku settings.'
                : config.privilege === 'shizuku'
                ? 'Safe no-root shell mode via Shizuku, Brevent, aShell, or Ladb.'
                : 'Prefixes every command with adb shell for running from PC or Wireless ADB.'}
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-800">
            <div className="p-4 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400">GPU Pixel Savings</span>
              <span className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
                {impact.gpuSavingsPct.toFixed(1)}%
              </span>
              <span className="mt-0.5 text-[10px] font-mono text-slate-500 tabular-nums">
                {scaled.width}×{scaled.height}
              </span>
            </div>
            <div className="p-4 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400">Refresh Target</span>
              <span className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-100">
                {config.refreshRate === 'auto' ? 'Auto' : `${config.refreshRate} Hz`}
              </span>
              <span className="mt-0.5 text-[10px] font-mono text-slate-500">
                {config.refreshRate === 120 ? '8.3 ms frame' : config.refreshRate === 90 ? '11.1 ms frame' : '16.6 ms frame'}
              </span>
            </div>
            <div className="p-4 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400">Heat / Battery</span>
              <span className={`mt-1 font-display text-lg font-semibold ${
                impact.heatRisk === 'Elevated' ? 'text-amber-400' : impact.heatRisk === 'Warm' ? 'text-slate-100' : 'text-emerald-400'
              }`}>
                {impact.heatRisk}
              </span>
              <span className="mt-0.5 text-[10px] font-mono text-slate-500">
                Drain: {impact.batteryDrain}
              </span>
            </div>
            <div className="p-4 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400">Active Tweaks</span>
              <span className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-100">
                {impact.activeTweaksCount}
              </span>
              <span className="mt-0.5 text-[10px] font-mono text-slate-500">
                Reversible
              </span>
            </div>
          </div>
        </div>

        {/* Profile Presets */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.keys(PROFILE_PRESETS) as ProfileId[]).map((id) => {
            const p = PROFILE_PRESETS[id];
            const active = config.profile === id;
            return (
              <button
                key={id}
                onClick={() => applyProfile(id)}
                className={`text-left p-4 border transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-800 bg-[#0D121B] hover:border-slate-600'
                }`}
              >
                <div className={`font-display text-sm font-semibold ${active ? 'text-emerald-300' : 'text-slate-100'}`}>
                  {p.label}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">{p.summary}</p>
              </button>
            );
          })}
        </div>

        {/* Grouped Controls Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Display & Resolution */}
          <section className="border border-slate-800 bg-[#0D121B] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-100 border-b border-slate-800 pb-3">
              Display &amp; Resolution Scaling
            </h2>

            {/* Native Display Base Input */}
            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Base Width</span>
                <input
                  type="number"
                  min={720}
                  max={1800}
                  value={config.baseWidth}
                  onChange={(e) => onChange({ ...config, baseWidth: Number(e.target.value) || 1080 })}
                  className="w-full bg-[#080B10] border border-slate-700 px-2.5 py-1.5 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Base Height</span>
                <input
                  type="number"
                  min={1280}
                  max={3600}
                  value={config.baseHeight}
                  onChange={(e) => onChange({ ...config, baseHeight: Number(e.target.value) || 2400 })}
                  className="w-full bg-[#080B10] border border-slate-700 px-2.5 py-1.5 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Base DPI</span>
                <input
                  type="number"
                  min={240}
                  max={640}
                  value={config.baseDpi}
                  onChange={(e) => onChange({ ...config, baseDpi: Number(e.target.value) || 440 })}
                  className="w-full bg-[#080B10] border border-slate-700 px-2.5 py-1.5 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </label>
            </div>

            {/* Resolution scale buttons */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Render Scale</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {scaled.width}×{scaled.height} · {scaled.dpi} DPI
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {([100, 90, 85, 75, 65] as ResolutionScale[]).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => onChange({ ...config, resolutionScale: sc })}
                    className={`py-2 text-xs font-mono border cursor-pointer transition-colors ${
                      config.resolutionScale === sc
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-[#080B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sc}%
                  </button>
                ))}
              </div>
            </div>

            {/* Refresh rate target */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Refresh Rate Lock</span>
                <span className="font-mono text-slate-500">peak/min_refresh_rate</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['auto', 60, 90, 120] as RefreshRateTarget[]).map((hz) => (
                  <button
                    key={hz}
                    onClick={() => onChange({ ...config, refreshRate: hz })}
                    className={`py-2 text-xs font-mono border cursor-pointer transition-colors ${
                      config.refreshRate === hz
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-[#080B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {hz === 'auto' ? 'Auto' : `${hz} Hz`}
                  </button>
                ))}
              </div>
            </div>

            {/* Animation scale */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Window Animations</span>
                <span className="font-mono text-slate-500">animator_duration_scale</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {([1, 0.5, 0] as AnimationScale[]).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => onChange({ ...config, animationScale: sc })}
                    className={`py-2 text-xs font-mono border cursor-pointer transition-colors ${
                      config.animationScale === sc
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-[#080B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sc === 0 ? 'Off (0x)' : `${sc}x`}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-800/80 border-t border-slate-800 pt-1">
              <ToggleRow
                label="Lock Screen Brightness"
                commandHint="settings put system screen_brightness_mode 0"
                checked={config.disableAutoBrightness}
                onToggle={() =>
                  onChange({ ...config, disableAutoBrightness: !config.disableAutoBrightness })
                }
              />
              <ToggleRow
                label="Do Not Disturb Mode"
                commandHint="cmd notification set_dnd priority"
                checked={config.dndWhilePlaying}
                onToggle={() => onChange({ ...config, dndWhilePlaying: !config.dndWhilePlaying })}
              />
            </div>
          </section>

          {/* Rendering & Game Mode */}
          <section className="border border-slate-800 bg-[#0D121B] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-100 border-b border-slate-800 pb-3">
              Graphics Pipeline &amp; Game Mode
            </h2>

            {/* HWUI Renderer */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">HWUI Renderer Backend</span>
                <span className="font-mono text-slate-500">debug.hwui.renderer</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'default', label: 'Default' },
                    { id: 'skiagl', label: 'Skia OpenGL' },
                    { id: 'skiavk', label: 'Skia Vulkan' },
                  ] as Array<{ id: RendererBackend; label: string }>
                ).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => onChange({ ...config, renderer: r.id })}
                    className={`py-2 text-xs font-medium border cursor-pointer transition-colors ${
                      config.renderer === r.id
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-[#080B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Android Game Mode API */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Android Game Mode (12+)</span>
                <span className="font-mono text-slate-500">cmd game mode</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'battery', label: 'Battery' },
                    { id: 'standard', label: 'Standard' },
                    { id: 'performance', label: 'Performance' },
                  ] as Array<{ id: GameModeApi; label: string }>
                ).map((gm) => (
                  <button
                    key={gm.id}
                    onClick={() => onChange({ ...config, gameModeApi: gm.id })}
                    className={`py-2 text-xs font-medium border cursor-pointer transition-colors ${
                      config.gameModeApi === gm.id
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-[#080B10] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {gm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pointer Speed Slider */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300 font-sans font-medium">Touch / Pointer Speed</span>
                <span className="text-emerald-400">
                  {config.pointerSpeed > 0 ? `+${config.pointerSpeed}` : config.pointerSpeed}
                </span>
              </div>
              <input
                type="range"
                min={-7}
                max={7}
                step={1}
                value={config.pointerSpeed}
                onChange={(e) => onChange({ ...config, pointerSpeed: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="divide-y divide-slate-800/80 border-t border-slate-800 pt-1">
              <ToggleRow
                label="Latch Unsignaled Buffers"
                commandHint="setprop debug.sf.latch_unsignaled 1"
                checked={config.latchUnsignaled}
                onToggle={() => onChange({ ...config, latchUnsignaled: !config.latchUnsignaled })}
              />
              <ToggleRow
                label="Fixed Performance Mode"
                commandHint="cmd power set-fixed-performance-mode-enabled true"
                checked={config.fixedPerfMode}
                onToggle={() => onChange({ ...config, fixedPerfMode: !config.fixedPerfMode })}
              />
            </div>
          </section>

          {/* Background Hygiene */}
          <section className="border border-slate-800 bg-[#0D121B] p-5">
            <h2 className="font-display text-base font-semibold text-slate-100 border-b border-slate-800 pb-3">
              Background &amp; Memory Hygiene
            </h2>
            <div className="divide-y divide-slate-800/80">
              <ToggleRow
                label="Stop Cached Background Apps"
                commandHint="am kill-all"
                checked={config.killBackgroundApps}
                onToggle={() =>
                  onChange({ ...config, killBackgroundApps: !config.killBackgroundApps })
                }
              />
              <ToggleRow
                label="Whitelist Game from Doze"
                commandHint={`dumpsys deviceidle whitelist +${activeGame.packageName}`}
                checked={config.dozeWhitelist}
                onToggle={() => onChange({ ...config, dozeWhitelist: !config.dozeWhitelist })}
              />
              <ToggleRow
                label="Trim Stale App Caches"
                commandHint="pm trim-caches 1024M"
                checked={config.trimCaches}
                onToggle={() => onChange({ ...config, trimCaches: !config.trimCaches })}
              />
            </div>
          </section>

          {/* Root-Only Kernel Tweaks */}
          <section className="border border-slate-800 bg-[#0D121B] p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Root Kernel Tweaks
              </h2>
              {!isRoot ? (
                <button
                  onClick={() => onChange({ ...config, privilege: 'root' })}
                  className="text-[11px] font-mono text-amber-400 hover:underline cursor-pointer"
                >
                  Enable Root Mode
                </button>
              ) : (
                <span className="text-[11px] font-mono text-amber-400">Root Active</span>
              )}
            </div>

            <div className={isRoot ? '' : 'opacity-45'}>
              <div className="py-3 space-y-2 border-b border-slate-800/80">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">CPU Scaling Governor</span>
                  <span className="font-mono text-slate-500">cpufreq/scaling_governor</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['schedutil', 'performance'] as const).map((gov) => (
                    <button
                      key={gov}
                      disabled={!isRoot}
                      onClick={() => onChange({ ...config, cpuGovernor: gov })}
                      className={`py-2 text-xs font-mono border cursor-pointer disabled:cursor-not-allowed transition-colors ${
                        config.cpuGovernor === gov
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                          : 'border-slate-800 bg-[#080B10] text-slate-400'
                      }`}
                    >
                      {gov}
                    </button>
                  ))}
                </div>
              </div>
              <ToggleRow
                label="Disable Block I/O Stats Overhead"
                commandHint="echo 0 > /sys/block/*/queue/iostats"
                checked={config.boostIoQueue}
                disabled={!isRoot}
                onToggle={() => onChange({ ...config, boostIoQueue: !config.boostIoQueue })}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Hardware thermal protections are intentionally preserved so your battery and SoC stay within safe temperature limits.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
