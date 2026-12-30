import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Film, Pencil, RotateCcw, X } from 'lucide-react';
import { formatTimecode, getSceneBounds } from '../animation/timeline';
import { AnimationScene } from '../animation/types';

interface StoryboardSectionProps {
  scenes: AnimationScene[];
  activeSceneIndex: number;
  disabled: boolean;
  onJumpToScene: (index: number) => void;
  onUpdateScene: (
    id: string,
    patch: Partial<Pick<AnimationScene, 'subtitleTl' | 'subtitleEn' | 'durationSec'>>
  ) => void;
  onReorderScene: (fromIndex: number, toIndex: number) => void;
  onResetScenes: () => void;
}

const SceneThumb: React.FC<{ scene: AnimationScene }> = ({ scene }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#151822] text-stone-400">
        <Film className="w-7 h-7 mb-1.5 text-[#F2B705]/70" aria-hidden="true" />
        <span className="font-display text-sm text-stone-200">{scene.titleTl}</span>
      </div>
    );
  }

  return (
    <img
      src={scene.imageUrl}
      alt={`Scene ${scene.chapter}: ${scene.titleEn} in ${scene.location}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover scale-[1.09] group-hover:scale-[1.13] transition-transform duration-300 ease-out"
    />
  );
};

export const StoryboardSection: React.FC<StoryboardSectionProps> = ({
  scenes,
  activeSceneIndex,
  disabled,
  onJumpToScene,
  onUpdateScene,
  onReorderScene,
  onResetScenes,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const bounds = getSceneBounds(scenes);
  const editingScene = scenes.find((s) => s.id === editingId) ?? null;

  return (
    <section
      id="storyboard"
      aria-labelledby="storyboard-heading"
      className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#1D202A]"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
        <div>
          <h2
            id="storyboard-heading"
            className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-50"
          >
            Storyboard
          </h2>
          <p className="mt-2 text-sm text-stone-400 max-w-xl leading-relaxed">
            Jump to any chapter, rearrange the sequence, or edit the Tagalog and English narration lines directly. Changes save automatically in your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            onResetScenes();
          }}
          disabled={disabled}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-lg text-xs font-medium text-stone-300 hover:text-white bg-[#12141A] hover:bg-[#1A1D26] border border-[#232732] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset Story
        </button>
      </div>

      {/* 3-column desktop grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {scenes.map((scene, index) => {
          const isActive = index === activeSceneIndex;
          const isEditing = scene.id === editingId;
          const bound = bounds[index];

          return (
            <article
              key={scene.id}
              data-testid={`storyboard-card-${index}`}
              className={`group flex flex-col bg-[#12141A] rounded-xl overflow-hidden border transition-colors ${
                isActive ? 'border-[#F2B705]' : 'border-[#232732] hover:border-[#343A4B]'
              }`}
            >
              <button
                type="button"
                onClick={() => onJumpToScene(index)}
                disabled={disabled}
                aria-label={`Jump to Scene ${scene.chapter}: ${scene.titleTl}`}
                className="relative aspect-video w-full overflow-hidden bg-[#0B0D12] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2B705]"
              >
                <SceneThumb scene={scene} />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />
                <span className="absolute bottom-2.5 right-3 font-mono-tabular text-xs text-stone-100">
                  {formatTimecode(bound.startSec)}
                </span>
              </button>

              <div className="flex-1 flex flex-col p-5">
                <p className="text-xs text-stone-400 mb-1.5">
                  Scene {String(scene.chapter).padStart(2, '0')}
                  <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                  {scene.location}
                  <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{scene.durationSec}s</span>
                </p>

                <h3 className="font-display text-lg font-semibold text-stone-50 leading-snug">
                  {scene.titleTl}
                </h3>
                <p className="text-xs text-stone-400 italic mb-3">{scene.titleEn}</p>

                <p className="text-sm text-stone-300 leading-relaxed line-clamp-2 flex-1">
                  “{scene.subtitleTl}”
                </p>

                <div className="mt-5 pt-3.5 border-t border-[#20242F] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : scene.id)}
                    disabled={disabled}
                    aria-label={`Edit Scene ${scene.chapter} narration`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F2B705] hover:text-[#fde047] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    {isEditing ? 'Close Editor' : 'Edit Lines'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onReorderScene(index, index - 1)}
                      disabled={disabled || index === 0}
                      aria-label={`Move Scene ${scene.chapter} earlier`}
                      className="p-1.5 rounded-md text-stone-400 hover:text-white hover:bg-[#1E222D] disabled:opacity-30 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderScene(index, index + 1)}
                      disabled={disabled || index === scenes.length - 1}
                      aria-label={`Move Scene ${scene.chapter} later`}
                      className="p-1.5 rounded-md text-stone-400 hover:text-white hover:bg-[#1E222D] disabled:opacity-30 transition-colors cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Inline Scene Editor Panel */}
      {editingScene && (
        <div
          role="region"
          aria-label={`Editing Scene ${editingScene.chapter}`}
          className="mt-8 p-6 rounded-xl bg-[#12141A] border border-[#2C3240]"
        >
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <p className="text-xs text-stone-400 mb-1">
                Editing Scene {String(editingScene.chapter).padStart(2, '0')}
                <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                {editingScene.location}
              </p>
              <h3 className="font-display text-xl font-semibold text-stone-50">
                {editingScene.titleTl} ({editingScene.titleEn})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close scene editor"
              className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-[#1E222D] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="edit-subtitle-tl"
                className="block text-xs font-medium text-stone-300 mb-2"
              >
                Tagalog Subtitle Line
              </label>
              <textarea
                id="edit-subtitle-tl"
                rows={3}
                value={editingScene.subtitleTl}
                onChange={(e) => onUpdateScene(editingScene.id, { subtitleTl: e.target.value })}
                className="w-full rounded-lg bg-[#090A0D] border border-[#262B36] focus:border-[#F2B705] focus:outline-none px-3.5 py-2.5 text-sm text-stone-100 leading-relaxed resize-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-subtitle-en"
                className="block text-xs font-medium text-stone-300 mb-2"
              >
                English Subtitle Line
              </label>
              <textarea
                id="edit-subtitle-en"
                rows={3}
                value={editingScene.subtitleEn}
                onChange={(e) => onUpdateScene(editingScene.id, { subtitleEn: e.target.value })}
                className="w-full rounded-lg bg-[#090A0D] border border-[#262B36] focus:border-[#F2B705] focus:outline-none px-3.5 py-2.5 text-sm text-stone-100 leading-relaxed resize-none"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <label htmlFor="edit-duration" className="text-xs font-medium text-stone-300 whitespace-nowrap">
                Scene Duration
              </label>
              <input
                id="edit-duration"
                type="range"
                min={5}
                max={16}
                step={0.5}
                value={editingScene.durationSec}
                onChange={(e) =>
                  onUpdateScene(editingScene.id, { durationSec: parseFloat(e.target.value) })
                }
                className="cinema-range w-40"
              />
              <span className="font-mono-tabular text-xs text-[#F2B705] w-12">
                {editingScene.durationSec.toFixed(1)}s
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const idx = scenes.findIndex((s) => s.id === editingScene.id);
                if (idx >= 0) onJumpToScene(idx);
              }}
              className="px-4 py-2 rounded-lg bg-[#F2B705] hover:bg-[#facc15] text-[#090A0D] font-semibold text-xs transition-colors self-start sm:self-auto cursor-pointer whitespace-nowrap"
            >
              Preview Scene
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
