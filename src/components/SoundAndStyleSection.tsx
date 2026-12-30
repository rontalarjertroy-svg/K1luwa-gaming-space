import React from 'react';
import { Download } from 'lucide-react';
import { formatTimecode } from '../animation/timeline';
import {
  AspectMode,
  ExportState,
  FilmSettings,
  PlaybackSpeed,
  SubtitleMode,
} from '../animation/types';

interface SoundAndStyleSectionProps {
  settings: FilmSettings;
  totalDurationSec: number;
  exportState: ExportState;
  onUpdateSettings: (patch: Partial<FilmSettings>) => void;
  onStartExport: () => void;
}

const SUB_OPTIONS: { value: SubtitleMode; label: string }[] = [
  { value: 'bilingual', label: 'Tagalog + English' },
  { value: 'tl', label: 'Tagalog' },
  { value: 'en', label: 'English' },
  { value: 'off', label: 'Off' },
];

const ASPECT_OPTIONS: { value: AspectMode; label: string }[] = [
  { value: '16:9', label: '16:9 Full' },
  { value: '2.39:1', label: '2.39:1 Cinema' },
];

const SPEED_OPTIONS: PlaybackSpeed[] = [0.75, 1, 1.25];

export const SoundAndStyleSection: React.FC<SoundAndStyleSectionProps> = ({
  settings,
  totalDurationSec,
  exportState,
  onUpdateSettings,
  onStartExport,
}) => {
  const isRecording = exportState.status === 'recording';

  return (
    <section
      id="style"
      aria-labelledby="style-heading"
      className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#1D202A]"
    >
      <div className="mb-10">
        <h2
          id="style-heading"
          className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-50"
        >
          Sound and Screening Style
        </h2>
        <p className="mt-2 text-sm text-stone-400 max-w-xl leading-relaxed">
          Customize subtitle display, aspect framing, atmospheric fireflies, and soundtrack options. Your choices apply directly to the exported video file.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-7 space-y-7">
          {/* Subtitles */}
          <div>
            <p className="text-xs font-medium text-stone-300 mb-2.5">Subtitles</p>
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#12141A] border border-[#232732]">
              {SUB_OPTIONS.map((opt) => {
                const active = settings.subtitleMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ subtitleMode: opt.value })}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#F2B705] text-[#090A0D]'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aspect Framing & Playback Speed */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-medium text-stone-300 mb-2.5">Aspect Framing</p>
              <div className="inline-flex gap-1 p-1 rounded-lg bg-[#12141A] border border-[#232732]">
                {ASPECT_OPTIONS.map((opt) => {
                  const active = settings.aspectMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ aspectMode: opt.value })}
                      className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#F2B705] text-[#090A0D]'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-stone-300 mb-2.5">Playback Speed</p>
              <div className="inline-flex gap-1 p-1 rounded-lg bg-[#12141A] border border-[#232732]">
                {SPEED_OPTIONS.map((speed) => {
                  const active = settings.playbackSpeed === speed;
                  return (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => onUpdateSettings({ playbackSpeed: speed })}
                      className={`px-3.5 py-2 text-xs font-medium rounded-md font-mono-tabular transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#F2B705] text-[#090A0D]'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {speed}×
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Atmosphere Slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="atmosphere-slider" className="text-xs font-medium text-stone-300">
                Fireflies, Petals &amp; Morning Rays
              </label>
              <span className="font-mono-tabular text-xs text-[#F2B705]">
                {Math.round(settings.atmosphereIntensity * 100)}%
              </span>
            </div>
            <input
              id="atmosphere-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.atmosphereIntensity}
              onChange={(e) =>
                onUpdateSettings({ atmosphereIntensity: parseFloat(e.target.value) })
              }
              className="cinema-range w-full"
            />
          </div>

          {/* Clean Toggle Rows */}
          <div className="divide-y divide-[#1D202A] border-t border-b border-[#1D202A]">
            <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-stone-100">Subtle Film Grain</p>
                <p className="text-xs text-stone-400">Adds soft organic texture across painted frames.</p>
              </div>
              <input
                type="checkbox"
                checked={settings.filmGrain}
                onChange={(e) => onUpdateSettings({ filmGrain: e.target.checked })}
                className="w-4 h-4 accent-[#F2B705] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-stone-100">Voice Narration</p>
                <p className="text-xs text-stone-400">Reads each scene line aloud using your browser voice.</p>
              </div>
              <input
                type="checkbox"
                checked={settings.narrationEnabled}
                onChange={(e) => onUpdateSettings({ narrationEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#F2B705] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-stone-100">Loop Film</p>
                <p className="text-xs text-stone-400">Starts again softly after the closing sunrise.</p>
              </div>
              <input
                type="checkbox"
                checked={settings.loop}
                onChange={(e) => onUpdateSettings({ loop: e.target.checked })}
                className="w-4 h-4 accent-[#F2B705] cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Export Card Column */}
        <aside className="lg:col-span-5 p-6 rounded-xl bg-[#12141A] border border-[#232732]">
          <h3 className="font-display text-xl font-semibold text-stone-50 mb-2">
            Download Video File
          </h3>
          <p className="text-sm text-stone-400 leading-relaxed mb-6">
            Renders the full animated film in real time with its pentatonic soundtrack, camera motion, particles, and subtitles bundled into a single playable WebM video.
          </p>

          <dl className="space-y-3 text-sm border-t border-b border-[#20242F] py-4 mb-6">
            <div className="flex items-center justify-between">
              <dt className="text-stone-400">Resolution</dt>
              <dd className="font-mono-tabular text-stone-100">1280 × 720</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-stone-400">Runtime</dt>
              <dd className="font-mono-tabular text-stone-100">{formatTimecode(totalDurationSec)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-stone-400">Framing</dt>
              <dd className="font-mono-tabular text-stone-100">{settings.aspectMode}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-stone-400">Format</dt>
              <dd className="font-mono-tabular text-stone-100">WebM (30 fps)</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={onStartExport}
            disabled={isRecording}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#F2B705] hover:bg-[#facc15] disabled:opacity-50 text-[#090A0D] font-semibold text-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {isRecording
              ? `Recording ${Math.round(exportState.progress * 100)}%…`
              : 'Export Video (.webm)'}
          </button>
        </aside>
      </div>
    </section>
  );
};
