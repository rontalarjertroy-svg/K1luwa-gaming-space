import React, { useMemo } from 'react';
import {
  Download,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatTimecode, getSceneBounds } from '../cartoon/skitTimeline';
import {
  CaptionLanguage,
  CartoonScene,
  CartoonSettings,
  ExportState,
  VoicePackState,
} from '../cartoon/types';

interface CartoonStudioPlayerProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  scenes: CartoonScene[];
  currentTimeSec: number;
  totalDurationSec: number;
  activeSceneIndex: number;
  isPlaying: boolean;
  hasStarted: boolean;
  settings: CartoonSettings;
  exportState: ExportState;
  voicePackState: VoicePackState;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (timeSec: number) => void;
  onJumpToScene: (index: number) => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onUpdateSettings: (patch: Partial<CartoonSettings>) => void;
  onGenerateVoices: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
  onDismissExport: () => void;
}

const CAPTION_CYCLE: CaptionLanguage[] = ['tl', 'bilingual', 'off'];
const CAPTION_LABEL: Record<CaptionLanguage, string> = {
  tl: 'Tagalog',
  bilingual: 'TL + EN',
  off: 'Off',
};

export const CartoonStudioPlayer: React.FC<CartoonStudioPlayerProps> = ({
  canvasRef,
  scenes,
  currentTimeSec,
  totalDurationSec,
  activeSceneIndex,
  isPlaying,
  hasStarted,
  settings,
  exportState,
  voicePackState,
  onTogglePlay,
  onRestart,
  onSeek,
  onJumpToScene,
  onPrevScene,
  onNextScene,
  onUpdateSettings,
  onGenerateVoices,
  onStartExport,
  onCancelExport,
  onDismissExport,
}) => {
  const bounds = useMemo(() => getSceneBounds(scenes), [scenes]);
  const activeScene = scenes[activeSceneIndex] ?? scenes[0];
  const isRecording = exportState.status === 'recording';
  const isEnded = totalDurationSec > 0 && currentTimeSec >= totalDurationSec - 0.08 && !isPlaying;
  const pct = totalDurationSec > 0 ? Math.min(100, (currentTimeSec / totalDurationSec) * 100) : 0;

  const cycleCaption = () => {
    const idx = CAPTION_CYCLE.indexOf(settings.captionLang);
    onUpdateSettings({ captionLang: CAPTION_CYCLE[(idx + 1) % CAPTION_CYCLE.length] });
  };

  return (
    <section
      id="watch"
      aria-label="Cartoon video player"
      className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Vertical 9:16 Cartoon Stage */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-full max-w-[390px] bg-[#06070A] border border-[#232836] rounded-2xl overflow-hidden shadow-2xl">
            <div className="relative w-full aspect-[9/16] bg-[#1B1F3A]">
              <canvas
                ref={canvasRef}
                width={720}
                height={1280}
                data-testid="cartoon-canvas"
                data-scene={activeScene.id}
                data-state={isPlaying ? 'playing' : isEnded ? 'ended' : 'paused'}
                aria-label={`Cartoon scene ${activeScene.chapter}: ${activeScene.label}`}
                onClick={() => {
                  if (!isRecording) onTogglePlay();
                }}
                className="w-full h-full block object-cover cursor-pointer"
              />

              {/* First-load crisp Play CTA positioned in upper sky so characters stay visible */}
              {!isPlaying && !hasStarted && !isRecording && (
                <div className="absolute inset-0 flex items-start justify-center pt-12 pointer-events-none">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="pointer-events-auto inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#F2B705] hover:bg-[#facc15] text-[#0B0D12] font-bold text-sm shadow-xl transition-transform hover:scale-105 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Play Cartoon
                  </button>
                </div>
              )}

              {/* Replay when done */}
              {isEnded && !isRecording && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                  <button
                    type="button"
                    onClick={onRestart}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#F2B705] hover:bg-[#facc15] text-[#0B0D12] font-bold text-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Replay Skit
                  </button>
                </div>
              )}

              {/* Recording progress badge */}
              {isRecording && (
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#0B0D12]/90 border border-[#F2B705]/60 text-xs">
                  <span className="font-semibold text-[#F2B705]">
                    Recording 9:16 · {Math.round(exportState.progress * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={onCancelExport}
                    aria-label="Cancel recording"
                    className="p-1 rounded hover:bg-white/10 text-stone-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Compact Transport Bar below the vertical video */}
            <div className="bg-[#12151E] border-t border-[#232836] px-3.5 py-3">
              <div className="relative h-5 flex items-center mb-2">
                <div className="w-full h-1.5 rounded-full bg-[#252A36] overflow-hidden pointer-events-none">
                  <div className="h-full bg-[#F2B705]" style={{ width: `${pct}%` }} />
                </div>
                {bounds.slice(1).map((b) => (
                  <span
                    key={b.id}
                    aria-hidden="true"
                    className="absolute top-1/2 -translate-y-1/2 w-[2px] h-2.5 bg-[#0B0D12] pointer-events-none"
                    style={{ left: `${(b.startSec / Math.max(1, totalDurationSec)) * 100}%` }}
                  />
                ))}
                <input
                  type="range"
                  min={0}
                  max={totalDurationSec}
                  step={0.05}
                  value={Math.min(totalDurationSec, currentTimeSec)}
                  disabled={isRecording}
                  onChange={(e) => onSeek(parseFloat(e.target.value))}
                  aria-label="Cartoon timeline scrubber"
                  className="studio-range absolute inset-0 w-full h-full opacity-0 hover:opacity-100 focus-visible:opacity-100 disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onPrevScene}
                    disabled={isRecording}
                    aria-label="Previous scene"
                    className="p-2 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E2330] disabled:opacity-40 cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    disabled={isRecording}
                    aria-label={isPlaying ? 'Pause cartoon' : 'Play cartoon'}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#F2B705] hover:bg-[#facc15] text-[#0B0D12] disabled:opacity-50 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onNextScene}
                    disabled={isRecording}
                    aria-label="Next scene"
                    className="p-2 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E2330] disabled:opacity-40 cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <span
                    data-testid="cartoon-timecode"
                    className="ml-1.5 font-mono-tabular text-xs text-stone-300"
                  >
                    {formatTimecode(currentTimeSec)} / {formatTimecode(totalDurationSec)}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ muted: !settings.muted })}
                    aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
                    className="p-2 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E2330] cursor-pointer"
                  >
                    {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={cycleCaption}
                    aria-label={`Subtitle mode: ${CAPTION_LABEL[settings.captionLang]}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1C212E] hover:bg-[#252B3B] border border-[#2D3446] text-[11px] font-semibold text-stone-200 whitespace-nowrap cursor-pointer"
                  >
                    <Subtitles className="w-3.5 h-3.5 text-[#F2B705]" aria-hidden="true" />
                    {CAPTION_LABEL[settings.captionLang]}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {exportState.status === 'done' && exportState.downloadUrl && (
            <div
              role="status"
              className="mt-4 w-full max-w-[390px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#12151E] border border-[#F2B705]/45 text-xs"
            >
              <span className="text-stone-200 truncate">
                Saved <span className="font-mono-tabular text-[#F2B705]">{exportState.fileName}</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={exportState.downloadUrl}
                  download={exportState.fileName}
                  className="px-3 py-1.5 rounded-lg bg-[#F2B705] text-[#0B0D12] font-semibold"
                >
                  Save Again
                </a>
                <button
                  type="button"
                  onClick={onDismissExport}
                  aria-label="Dismiss download message"
                  className="p-1.5 text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {exportState.status === 'error' && exportState.errorMessage && (
            <div
              role="alert"
              className="mt-4 w-full max-w-[390px] px-4 py-3 rounded-xl bg-[#1F1416] border border-red-500/40 text-xs text-red-200"
            >
              {exportState.errorMessage}
            </div>
          )}
        </div>

        {/* Right: Title, Quick Controls & Scene Jump List */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs text-stone-400 mb-2">
              Vertical 9:16 Pinoy Cartoon
              <span className="mx-2 text-stone-600" aria-hidden="true">·</span>
              7 Scenes
              <span className="mx-2 text-stone-600" aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formatTimecode(totalDurationSec)}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-stone-50 leading-[1.08] [text-wrap:balance]">
              Si Mang Jose at ang Mahiwagang Tsinelas
            </h1>
            <p className="mt-3 text-sm text-stone-400 max-w-xl leading-relaxed">
              An original Filipino cartoon comedy skit with bouncy rigged characters, karaoke-style Tagalog captions, cartoon sound effects, and a surprise reality twist ending.
            </p>
          </div>

          {/* Primary Actions & Audio Toggles */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGenerateVoices}
              disabled={voicePackState.status === 'loading' || isRecording}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F2B705] hover:bg-[#facc15] disabled:opacity-60 text-[#0B0D12] font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              {voicePackState.status === 'loading'
                ? `Loading Voices (${voicePackState.loadedCount}/${voicePackState.totalCount})…`
                : voicePackState.status === 'ready'
                  ? 'Regenerate Voices'
                  : 'Generate Filipino Voices'}
            </button>

            <button
              type="button"
              onClick={onStartExport}
              disabled={isRecording || voicePackState.status === 'loading'}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#151924] hover:bg-[#1E2332] border border-[#262C3D] disabled:opacity-50 text-stone-100 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isRecording
                ? `Recording ${Math.round(exportState.progress * 100)}%…`
                : 'Export .webm'}
            </button>

            <button
              type="button"
              onClick={onRestart}
              disabled={isRecording || voicePackState.status === 'loading'}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#151924] hover:bg-[#1E2332] border border-[#262C3D] disabled:opacity-50 text-stone-200 font-medium text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Play from Start
            </button>
          </div>

          {voicePackState.status === 'ready' && (
            <p role="status" className="text-xs text-emerald-300">
              Filipino character voices loaded ({voicePackState.loadedCount}/{voicePackState.totalCount} lines) — ready for playback and video export.
            </p>
          )}
          {voicePackState.status === 'error' && voicePackState.errorMessage && (
            <p role="alert" className="text-xs text-red-300">
              {voicePackState.errorMessage}
            </p>
          )}

          {/* Quick Options Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#12151E] border border-[#232836] text-xs font-medium text-stone-200 cursor-pointer">
              <span>Voice Acting</span>
              <input
                type="checkbox"
                checked={settings.voiceActing}
                onChange={(e) => onUpdateSettings({ voiceActing: e.target.checked })}
                className="w-4 h-4 accent-[#F2B705] cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#12151E] border border-[#232836] text-xs font-medium text-stone-200 cursor-pointer">
              <span>Comedy SFX</span>
              <input
                type="checkbox"
                checked={settings.sfxEnabled}
                onChange={(e) => onUpdateSettings({ sfxEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#F2B705] cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#12151E] border border-[#232836] text-xs font-medium text-stone-200 cursor-pointer">
              <span>Loop Video</span>
              <input
                type="checkbox"
                checked={settings.loop}
                onChange={(e) => onUpdateSettings({ loop: e.target.checked })}
                className="w-4 h-4 accent-[#F2B705] cursor-pointer"
              />
            </label>
          </div>

          {/* Scene Jump Chapters */}
          <div id="scenes" className="pt-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-stone-100">Scenes</h2>
              <span className="text-xs text-stone-400">Click any scene to jump</span>
            </div>
            <div className="divide-y divide-[#1D212E] border border-[#232836] rounded-xl bg-[#12151E] overflow-hidden">
              {scenes.map((scene, idx) => {
                const isActive = idx === activeSceneIndex;
                const bound = bounds[idx];
                return (
                  <button
                    key={scene.id}
                    type="button"
                    disabled={isRecording}
                    onClick={() => onJumpToScene(idx)}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer disabled:opacity-50 ${
                      isActive ? 'bg-[#1D2230] text-stone-50' : 'hover:bg-[#181C27] text-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`font-mono-tabular text-xs w-6 shrink-0 ${
                          isActive ? 'text-[#F2B705] font-semibold' : 'text-stone-500'
                        }`}
                      >
                        0{scene.chapter}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{scene.label}</p>
                        <p className="text-xs text-stone-400 truncate">{scene.subtitle}</p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs text-stone-400 shrink-0">
                      {formatTimecode(bound.startSec)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
