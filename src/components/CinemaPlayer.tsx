import React, { useMemo } from 'react';
import {
  Download,
  Maximize2,
  Minimize2,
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
import { formatTimecode, getSceneBounds } from '../animation/timeline';
import { AnimationScene, ExportState, FilmSettings, SubtitleMode } from '../animation/types';

interface CinemaPlayerProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  stageRef: React.RefObject<HTMLDivElement | null>;
  scenes: AnimationScene[];
  currentTimeSec: number;
  totalDurationSec: number;
  activeSceneIndex: number;
  isPlaying: boolean;
  isFullscreen: boolean;
  hasStarted: boolean;
  settings: FilmSettings;
  exportState: ExportState;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (timeSec: number) => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onSubtitleModeChange: (mode: SubtitleMode) => void;
  onToggleFullscreen: () => void;
  onCancelExport: () => void;
  onDismissExport: () => void;
}

const SUBTITLE_CYCLE: SubtitleMode[] = ['bilingual', 'tl', 'en', 'off'];
const SUBTITLE_LABELS: Record<SubtitleMode, string> = {
  bilingual: 'TL + EN',
  tl: 'Tagalog',
  en: 'English',
  off: 'Subtitles Off',
};

export const CinemaPlayer: React.FC<CinemaPlayerProps> = ({
  canvasRef,
  stageRef,
  scenes,
  currentTimeSec,
  totalDurationSec,
  activeSceneIndex,
  isPlaying,
  isFullscreen,
  hasStarted,
  settings,
  exportState,
  onTogglePlay,
  onRestart,
  onSeek,
  onPrevScene,
  onNextScene,
  onToggleMute,
  onVolumeChange,
  onSubtitleModeChange,
  onToggleFullscreen,
  onCancelExport,
  onDismissExport,
}) => {
  const bounds = useMemo(() => getSceneBounds(scenes), [scenes]);
  const activeScene = scenes[activeSceneIndex] ?? scenes[0];
  const isRecording = exportState.status === 'recording';
  const isEnded = totalDurationSec > 0 && currentTimeSec >= totalDurationSec - 0.05 && !isPlaying;

  const cycleSubtitleMode = () => {
    const idx = SUBTITLE_CYCLE.indexOf(settings.subtitleMode);
    const next = SUBTITLE_CYCLE[(idx + 1) % SUBTITLE_CYCLE.length];
    onSubtitleModeChange(next);
  };

  const progressPct = totalDurationSec > 0 ? Math.min(100, (currentTimeSec / totalDurationSec) * 100) : 0;

  return (
    <section
      id="screening"
      aria-label="Film screening player"
      className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10"
    >
      {/* Film heading above viewport */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-xs sm:text-[13px] text-stone-400 tracking-wide mb-1.5">
            Filipino Animated Short Film
            <span className="mx-2 text-stone-600" aria-hidden="true">·</span>
            6 Scenes
            <span className="mx-2 text-stone-600" aria-hidden="true">·</span>
            <span className="font-mono-tabular">{formatTimecode(totalDurationSec)}</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-stone-50 leading-[1.08] [text-wrap:balance]">
            Ang Huling Alitaptap
          </h1>
        </div>

        <p className="text-sm text-stone-400 sm:text-right max-w-sm leading-relaxed">
          <span className="font-display italic text-stone-200">The Last Firefly</span> — a quiet story of a girl, a bamboo river, and a barrio lit by shared lanterns.
        </p>
      </div>

      {/* Main Cinema Stage */}
      <div
        ref={stageRef}
        className={`relative w-full bg-[#050608] border border-[#232732] overflow-hidden ${
          isFullscreen ? 'rounded-none border-0 flex flex-col justify-center bg-black' : 'rounded-2xl'
        }`}
      >
        <div className="relative w-full aspect-video bg-[#050608]">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            data-testid="animation-canvas"
            data-state={isPlaying ? 'playing' : isEnded ? 'ended' : 'paused'}
            data-scene-index={activeSceneIndex}
            data-recording={isRecording ? 'true' : 'false'}
            aria-label={`Animated scene ${activeScene.chapter}: ${activeScene.titleTl} (${activeScene.titleEn})`}
            className="w-full h-full block object-contain cursor-pointer"
            onClick={() => {
              if (!isRecording) onTogglePlay();
            }}
          />

          {/* First-load subtle play prompt (only before first play when paused at start) */}
          {!isPlaying && !hasStarted && !isRecording && (
            <div className="absolute inset-0 flex items-end justify-end p-5 sm:p-8 pointer-events-none">
              <button
                type="button"
                onClick={onTogglePlay}
                className="pointer-events-auto inline-flex items-center gap-2.5 px-5 py-3 rounded-lg bg-[#F2B705] hover:bg-[#facc15] text-[#090A0D] font-semibold text-sm transition-colors shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B705] cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Play Short Film
              </button>
            </div>
          )}

          {/* Replay overlay when finished */}
          {isEnded && !isRecording && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#090A0D]/55 backdrop-blur-[2px]">
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#F2B705] hover:bg-[#facc15] text-[#090A0D] font-semibold text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B705] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Watch Again
              </button>
            </div>
          )}

          {/* Active recording overlay */}
          {isRecording && (
            <div className="absolute top-4 right-4 flex items-center gap-3 px-4 py-2 rounded-lg bg-[#090A0D]/88 border border-[#F2B705]/50 text-stone-100 text-xs sm:text-sm backdrop-blur-sm">
              <span className="font-medium text-[#F2B705]">Recording video</span>
              <span className="font-mono-tabular text-stone-200">
                {Math.round(exportState.progress * 100)}%
              </span>
              <span className="text-stone-500" aria-hidden="true">·</span>
              <span className="font-mono-tabular text-stone-400">
                {formatTimecode(exportState.elapsedSec)} / {formatTimecode(totalDurationSec)}
              </span>
              <button
                type="button"
                onClick={onCancelExport}
                aria-label="Cancel video recording"
                className="ml-1 p-1 rounded hover:bg-white/10 text-stone-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Transport Bar directly beneath the frame */}
        <div className="bg-[#12141A] border-t border-[#232732] px-4 sm:px-5 py-3.5">
          {/* Interactive Timeline Scrubber with chapter markers */}
          <div className="relative flex items-center mb-3">
            <div className="relative w-full h-5 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-[#232732] overflow-hidden pointer-events-none">
                <div
                  className="h-full bg-[#F2B705] transition-[width] duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {/* Scene divider ticks */}
              {bounds.slice(1).map((bound) => {
                const leftPct = (bound.startSec / Math.max(1, totalDurationSec)) * 100;
                return (
                  <span
                    key={bound.id}
                    aria-hidden="true"
                    className="absolute top-1/2 -translate-y-1/2 w-[2px] h-2.5 bg-[#090A0D] pointer-events-none"
                    style={{ left: `${leftPct}%` }}
                  />
                );
              })}
              <input
                type="range"
                min={0}
                max={Math.max(1, totalDurationSec)}
                step={0.1}
                value={Math.min(totalDurationSec, currentTimeSec)}
                onChange={(e) => onSeek(parseFloat(e.target.value))}
                disabled={isRecording}
                aria-label="Film playback timeline"
                className="cinema-range absolute inset-0 w-full h-full opacity-0 hover:opacity-100 focus-visible:opacity-100 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          {/* Controls row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onPrevScene}
                disabled={isRecording}
                aria-label="Previous scene"
                className="p-2.5 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E222D] disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-[#F2B705] cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                disabled={isRecording}
                aria-label={isPlaying ? 'Pause film' : 'Play film'}
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#F2B705] hover:bg-[#facc15] text-[#090A0D] disabled:opacity-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B705] cursor-pointer shrink-0"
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
                className="p-2.5 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E222D] disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-[#F2B705] cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="ml-2 font-mono-tabular text-xs sm:text-[13px] text-stone-300 whitespace-nowrap">
                <span className="text-stone-50" data-testid="timecode-current">
                  {formatTimecode(currentTimeSec)}
                </span>
                <span className="text-stone-600 mx-1">/</span>
                <span className="text-stone-400">{formatTimecode(totalDurationSec)}</span>
              </div>

              <div className="hidden md:flex items-center gap-2 ml-4 pl-4 border-l border-[#232732] text-xs text-stone-400 min-w-0">
                <span className="text-stone-200 font-medium truncate max-w-[160px]">
                  {activeScene.chapter}. {activeScene.titleTl}
                </span>
                <span className="text-stone-600" aria-hidden="true">·</span>
                <span className="truncate max-w-[140px]">{activeScene.location}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={settings.muted ? 'Unmute soundtrack' : 'Mute soundtrack'}
                  className="p-2 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E222D] transition-colors focus-visible:outline-2 focus-visible:outline-[#F2B705] cursor-pointer"
                >
                  {settings.muted || settings.volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={settings.muted ? 0 : settings.volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  aria-label="Soundtrack volume"
                  className="cinema-range w-20"
                />
              </div>

              <button
                type="button"
                onClick={cycleSubtitleMode}
                aria-label={`Change subtitle mode (currently ${SUBTITLE_LABELS[settings.subtitleMode]})`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-stone-200 hover:text-white bg-[#1B1E27] hover:bg-[#232836] border border-[#2A2F3D] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2B705] cursor-pointer"
              >
                <Subtitles className="w-3.5 h-3.5 text-[#F2B705]" aria-hidden="true" />
                {SUBTITLE_LABELS[settings.subtitleMode]}
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="p-2 rounded-lg text-stone-300 hover:text-white hover:bg-[#1E222D] transition-colors focus-visible:outline-2 focus-visible:outline-[#F2B705] cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Export completion / error notice directly beneath player */}
      {exportState.status === 'done' && exportState.downloadUrl && (
        <div
          role="status"
          className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-xl bg-[#12141A] border border-[#F2B705]/40 text-sm"
        >
          <p className="text-stone-200">
            Video ready: <span className="font-mono-tabular text-[#F2B705]">{exportState.fileName}</span>
            <span className="text-stone-500 mx-2" aria-hidden="true">·</span>
            <span className="text-stone-400">1280×720 HD WebM with soundtrack and subtitles</span>
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={exportState.downloadUrl}
              download={exportState.fileName}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F2B705] hover:bg-[#facc15] text-[#090A0D] font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Save Again
            </a>
            <button
              type="button"
              onClick={onDismissExport}
              aria-label="Dismiss export notice"
              className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-[#1E222D] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {exportState.status === 'error' && exportState.errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 px-5 py-3.5 rounded-xl bg-[#1B1314] border border-red-500/40 text-sm text-red-200"
        >
          <span>{exportState.errorMessage}</span>
          <button
            type="button"
            onClick={onDismissExport}
            aria-label="Dismiss error"
            className="p-1.5 rounded-lg text-red-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
};
