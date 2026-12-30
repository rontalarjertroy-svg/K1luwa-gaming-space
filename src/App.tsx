import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  cancelCartoonVoice,
  CartoonComedyAudio,
  speakCartoonLine,
} from './cartoon/cartoonAudio';
import { CARTOON_HEIGHT, CARTOON_WIDTH, renderCartoonFrame } from './cartoon/renderer';
import {
  DEFAULT_CAST,
  DEFAULT_SKIT_SCENES,
  loadCartoonSettings,
  loadCast,
  loadSkitScenes,
  saveCartoonSettings,
  saveCast,
  saveSkitScenes,
} from './cartoon/skitData';
import {
  getSceneBounds,
  getTotalDuration,
  interpolateCast,
  resolveCartoonFrame,
  updateLineText,
} from './cartoon/skitTimeline';
import {
  CartoonScene,
  CartoonSettings,
  CastNames,
  ExportState,
  VoicePackState,
} from './cartoon/types';
import { CartoonStudioPlayer } from './components/CartoonStudioPlayer';

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const list = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

export function App() {
  const [scenes, setScenes] = useState<CartoonScene[]>(() => loadSkitScenes());
  const [cast, setCast] = useState<CastNames>(() => loadCast());
  const [settings, setSettings] = useState<CartoonSettings>(() => loadCartoonSettings());
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [exportState, setExportState] = useState<ExportState>({
    status: 'idle',
    progress: 0,
    elapsedSec: 0,
    downloadUrl: null,
    errorMessage: null,
    fileName: 'mang-jose-magic-tsinelas.webm',
  });
  const totalLinesCount = useMemo(
    () => scenes.reduce((acc, s) => acc + s.lines.length, 0),
    [scenes]
  );
  const [voicePackState, setVoicePackState] = useState<VoicePackState>({
    status: 'idle',
    loadedCount: 0,
    totalCount: totalLinesCount,
    errorMessage: null,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<CartoonComedyAudio | null>(null);
  const scenesRef = useRef(scenes);
  const castRef = useRef(cast);
  const settingsRef = useRef(settings);
  const timeRef = useRef(0);
  const isPlayingRef = useRef(false);
  const hasStartedRef = useRef(false);
  const activeIdxRef = useRef(0);
  const firedSfxRef = useRef<Set<string>>(new Set());
  const spokenLineRef = useRef<string | null>(null);
  const lastUiSyncRef = useRef(0);
  const voiceStatusRef = useRef<VoicePackState['status']>('idle');
  const voiceRunIdRef = useRef(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const isRecordingRef = useRef(false);
  const cancelRecRef = useRef(false);

  scenesRef.current = scenes;
  castRef.current = cast;
  settingsRef.current = settings;
  isPlayingRef.current = isPlaying;
  hasStartedRef.current = hasStarted;
  voiceStatusRef.current = voicePackState.status;

  const totalDurationSec = useMemo(() => getTotalDuration(scenes), [scenes]);

  useEffect(() => {
    saveSkitScenes(scenes);
  }, [scenes]);

  useEffect(() => {
    saveCast(cast);
  }, [cast]);

  useEffect(() => {
    saveCartoonSettings(settings);
    audioRef.current?.setConfig(settings.volume, settings.muted, settings.sfxEnabled);
  }, [settings]);

  useEffect(() => {
    const engine = new CartoonComedyAudio();
    engine.setConfig(settingsRef.current.volume, settingsRef.current.muted, settingsRef.current.sfxEnabled);
    audioRef.current = engine;
    return () => {
      cancelCartoonVoice();
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  const drawAt = useCallback((t: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const frame = resolveCartoonFrame(scenesRef.current, t, castRef.current);
    renderCartoonFrame(ctx, frame, castRef.current, settingsRef.current, CARTOON_WIDTH, CARTOON_HEIGHT);
    if (frame.sceneIndex !== activeIdxRef.current) {
      activeIdxRef.current = frame.sceneIndex;
      setActiveSceneIndex(frame.sceneIndex);
    }
  }, []);

  // Draw on-demand whenever paused or settings/cast/script change
  useEffect(() => {
    const displayT = !hasStarted && !isPlaying && timeRef.current === 0 ? 1.4 : timeRef.current;
    drawAt(displayT);
  }, [cast, drawAt, hasStarted, isPlaying, scenes, settings]);

  const stopRecorder = useCallback((cancelled: boolean) => {
    isRecordingRef.current = false;
    cancelRecRef.current = false;
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (cancelled) {
      chunksRef.current = [];
      setExportState((p) => ({ ...p, status: 'idle', progress: 0, elapsedSec: 0, errorMessage: null }));
      return;
    }
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  // Playback / recording RAF loop
  useEffect(() => {
    if (!isPlaying && !isRecordingRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const total = getTotalDuration(scenesRef.current);

      if (isPlayingRef.current || isRecordingRef.current) {
        const speed = isRecordingRef.current ? 1 : settingsRef.current.speed;
        timeRef.current += dt * speed;

        if (timeRef.current >= total) {
          if (isRecordingRef.current) {
            timeRef.current = total;
            drawAt(total);
            setCurrentTimeSec(total);
            setIsPlaying(false);
            audioRef.current?.stopBgm();
            stopRecorder(false);
            return;
          } else if (settingsRef.current.loop) {
            timeRef.current = 0;
            firedSfxRef.current.clear();
            spokenLineRef.current = null;
            audioRef.current?.startBgm();
          } else {
            timeRef.current = total;
            drawAt(total);
            setCurrentTimeSec(total);
            setIsPlaying(false);
            audioRef.current?.stopBgm();
            cancelCartoonVoice();
            return;
          }
        }
      }

      const frame = resolveCartoonFrame(scenesRef.current, timeRef.current, castRef.current);
      drawAt(timeRef.current);

      // Fire one-shot cartoon SFX cues
      for (const cue of frame.scene.sfxCues) {
        const key = `${frame.scene.id}:${cue.id}`;
        if (frame.localTimeSec >= cue.timeSec && !firedSfxRef.current.has(key)) {
          firedSfxRef.current.add(key);
          audioRef.current?.triggerSfx(cue.sfx);
        }
      }

      // Speak real generated Filipino voice buffer (avoid robotic browser fallback unless API errored)
      if (
        frame.activeLine &&
        settingsRef.current.voiceActing &&
        !settingsRef.current.muted &&
        spokenLineRef.current !== frame.activeLine.id
      ) {
        const lineDuration = Math.max(0.35, frame.activeLine.endSec - frame.activeLine.startSec);
        const playedBuffer = audioRef.current?.playVoiceBuffer(
          frame.activeLine.id,
          isRecordingRef.current ? 1 : settingsRef.current.speed,
          frame.activeLine.speaker,
          lineDuration
        );
        if (playedBuffer) {
          spokenLineRef.current = frame.activeLine.id;
        } else if (voiceStatusRef.current === 'ready') {
          spokenLineRef.current = frame.activeLine.id;
        } else if (voiceStatusRef.current === 'error' && !isRecordingRef.current) {
          spokenLineRef.current = frame.activeLine.id;
          speakCartoonLine(
            interpolateCast(frame.activeLine.textTl, castRef.current),
            frame.activeLine.speaker
          );
        }
      }

      if (now - lastUiSyncRef.current > 75) {
        lastUiSyncRef.current = now;
        setCurrentTimeSec(timeRef.current);
        if (isRecordingRef.current) {
          setExportState((p) => ({
            ...p,
            progress: Math.min(1, timeRef.current / Math.max(1, total)),
            elapsedSec: timeRef.current,
          }));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawAt, isPlaying, stopRecorder]);

  // Honor ?autostart=1
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('autostart') === '1') {
      setHasStarted(true);
      setIsPlaying(true);
    }
  }, []);

  const handleGenerateVoices = useCallback(async (autoStartWhenScene1Ready = false) => {
    const engine = audioRef.current;
    if (!engine) return;
    const runId = ++voiceRunIdRef.current;
    await engine.startBgm();
    if (!isPlayingRef.current) engine.stopBgm();
    engine.clearVoiceBuffers();

    const currentScenes = scenesRef.current;
    const scene1Ids = new Set((currentScenes[0]?.lines ?? []).map((l) => l.id));
    const allLines = currentScenes.flatMap((scene) => scene.lines);
    let startedPlayback = false;

    voiceStatusRef.current = 'loading';
    setVoicePackState({
      status: 'loading',
      loadedCount: 0,
      totalCount: allLines.length,
      errorMessage: null,
    });

    let loaded = 0;
    const fetchOne = async (line: (typeof allLines)[number]) => {
      const promptText = interpolateCast(line.ttsTextTl || line.textTl, castRef.current);
      const res = await fetch('/api/tts/line', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: promptText, speaker: line.speaker }),
      });
      const data = (await res.json()) as { audioBase64?: string; error?: string };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Voice generation failed.');
      }
      if (runId !== voiceRunIdRef.current) return;
      const ok = await engine.decodeAndStoreVoice(line.id, data.audioBase64);
      if (!ok) {
        throw new Error('Could not decode generated audio clip.');
      }
      loaded += 1;
      setVoicePackState({
        status: 'loading',
        loadedCount: loaded,
        totalCount: allLines.length,
        errorMessage: null,
      });
    };

    try {
      // Load Scene 1 first so playback starts almost immediately with real Filipino voices
      const firstBatch = allLines.filter((l) => scene1Ids.has(l.id));
      const restLines = allLines.filter((l) => !scene1Ids.has(l.id));

      if (firstBatch.length > 0) {
        await Promise.all(firstBatch.map(fetchOne));
        if (runId !== voiceRunIdRef.current) return;
        if (autoStartWhenScene1Ready && !startedPlayback) {
          startedPlayback = true;
          spokenLineRef.current = null;
          setHasStarted(true);
          setIsPlaying(true);
          engine.startBgm();
        }
      }

      // Stream remaining scenes in batches of 3 for fast generation without overloading API
      for (let i = 0; i < restLines.length; i += 3) {
        if (runId !== voiceRunIdRef.current) return;
        const batch = restLines.slice(i, i + 3);
        await Promise.all(batch.map(fetchOne));
      }

      if (runId !== voiceRunIdRef.current) return;
      voiceStatusRef.current = 'ready';
      setVoicePackState({
        status: 'ready',
        loadedCount: loaded,
        totalCount: allLines.length,
        errorMessage: null,
      });
      setSettings((p) => ({ ...p, voiceActing: true, muted: false }));
      if (autoStartWhenScene1Ready && !startedPlayback) {
        spokenLineRef.current = null;
        setHasStarted(true);
        setIsPlaying(true);
        engine.startBgm();
      }
    } catch (err: unknown) {
      if (runId !== voiceRunIdRef.current) return;
      voiceStatusRef.current = 'error';
      const msg = err instanceof Error ? err.message : 'Unable to generate Filipino character voices.';
      setVoicePackState({
        status: 'error',
        loadedCount: loaded,
        totalCount: allLines.length,
        errorMessage: msg,
      });
    }
  }, []);

  const invalidateVoicePack = useCallback(() => {
    voiceRunIdRef.current += 1;
    audioRef.current?.clearVoiceBuffers();
    voiceStatusRef.current = 'idle';
    setVoicePackState({
      status: 'idle',
      loadedCount: 0,
      totalCount: scenesRef.current.reduce((acc, s) => acc + s.lines.length, 0),
      errorMessage: null,
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isRecordingRef.current) return;
    setHasStarted(true);
    if (
      !isPlayingRef.current &&
      settingsRef.current.voiceActing &&
      !settingsRef.current.muted &&
      voiceStatusRef.current === 'idle'
    ) {
      if (timeRef.current >= getTotalDuration(scenesRef.current) - 0.1) {
        timeRef.current = 0;
        setCurrentTimeSec(0);
        firedSfxRef.current.clear();
        spokenLineRef.current = null;
      }
      void handleGenerateVoices(true);
      return;
    }
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        if (timeRef.current >= getTotalDuration(scenesRef.current) - 0.1) {
          timeRef.current = 0;
          setCurrentTimeSec(0);
          firedSfxRef.current.clear();
          spokenLineRef.current = null;
        }
        audioRef.current?.startBgm();
      } else {
        audioRef.current?.stopBgm();
        audioRef.current?.stopVoice();
        cancelCartoonVoice();
      }
      return next;
    });
  }, [handleGenerateVoices]);

  const handleRestart = useCallback(() => {
    if (isRecordingRef.current) return;
    timeRef.current = 0;
    firedSfxRef.current.clear();
    spokenLineRef.current = null;
    audioRef.current?.stopVoice();
    setCurrentTimeSec(0);
    setHasStarted(true);
    if (
      settingsRef.current.voiceActing &&
      !settingsRef.current.muted &&
      voiceStatusRef.current === 'idle'
    ) {
      void handleGenerateVoices(true);
      return;
    }
    setIsPlaying(true);
    audioRef.current?.startBgm();
  }, [handleGenerateVoices]);

  const handleSeek = useCallback(
    (t: number) => {
      if (isRecordingRef.current) return;
      const clamped = Math.max(0, Math.min(getTotalDuration(scenesRef.current), t));
      timeRef.current = clamped;
      firedSfxRef.current.clear();
      spokenLineRef.current = null;
      audioRef.current?.stopVoice();
      setCurrentTimeSec(clamped);
      setHasStarted(true);
      drawAt(clamped);
    },
    [drawAt]
  );

  const handleJumpToScene = useCallback(
    (idx: number) => {
      const bounds = getSceneBounds(scenesRef.current);
      const b = bounds[Math.max(0, Math.min(bounds.length - 1, idx))];
      if (!b) return;
      handleSeek(b.startSec + 0.05);
    },
    [handleSeek]
  );

  const handlePrevScene = useCallback(
    () => handleJumpToScene(Math.max(0, activeIdxRef.current - 1)),
    [handleJumpToScene]
  );

  const handleNextScene = useCallback(
    () => handleJumpToScene(Math.min(scenesRef.current.length - 1, activeIdxRef.current + 1)),
    [handleJumpToScene]
  );

  const handleStartExport = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || isRecordingRef.current) return;
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportState((p) => ({
        ...p,
        status: 'error',
        errorMessage: 'WebM video export is not supported in this browser.',
      }));
      return;
    }

    if (exportState.downloadUrl) URL.revokeObjectURL(exportState.downloadUrl);
    cancelCartoonVoice();

    const mimeType = pickMimeType();
    const tracks = [...canvas.captureStream(30).getVideoTracks()];
    if (audioRef.current) {
      await audioRef.current.startBgm();
      const aStream = audioRef.current.getAudioStream();
      if (aStream) tracks.push(...aStream.getAudioTracks());
    }

    chunksRef.current = [];
    cancelRecRef.current = false;

    try {
      const rec = mimeType
        ? new MediaRecorder(new MediaStream(tracks), { mimeType, videoBitsPerSecond: 4_000_000 })
        : new MediaRecorder(new MediaStream(tracks));

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      rec.onstop = () => {
        if (cancelRecRef.current) return;
        const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mang-jose-magic-tsinelas.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setExportState({
          status: 'done',
          progress: 1,
          elapsedSec: getTotalDuration(scenesRef.current),
          downloadUrl: url,
          errorMessage: null,
          fileName: 'mang-jose-magic-tsinelas.webm',
        });
      };

      recorderRef.current = rec;
      isRecordingRef.current = true;
      timeRef.current = 0;
      firedSfxRef.current.clear();
      spokenLineRef.current = null;
      setCurrentTimeSec(0);
      setHasStarted(true);
      setIsPlaying(true);
      setExportState({
        status: 'recording',
        progress: 0,
        elapsedSec: 0,
        downloadUrl: null,
        errorMessage: null,
        fileName: 'mang-jose-magic-tsinelas.webm',
      });
      rec.start(250);
    } catch {
      isRecordingRef.current = false;
      audioRef.current?.stopBgm();
      setExportState((p) => ({
        ...p,
        status: 'error',
        errorMessage: 'Could not start video recording in this browser session.',
      }));
    }
  }, [exportState.downloadUrl]);

  const handleCancelExport = useCallback(() => {
    cancelRecRef.current = true;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    setIsPlaying(false);
    audioRef.current?.stopBgm();
    stopRecorder(true);
  }, [stopRecorder]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowLeft') {
        handlePrevScene();
      } else if (e.code === 'ArrowRight') {
        handleNextScene();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNextScene, handlePrevScene, handleTogglePlay]);

  return (
    <div className="min-h-screen bg-[#0B0D12] text-stone-100 flex flex-col">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0B0D12]/92 backdrop-blur-md border-b border-[#1D2230]">
        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="#watch"
            className="font-display text-xl font-extrabold tracking-tight text-stone-50 whitespace-nowrap shrink-0"
          >
            Kanto Toons
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm text-stone-400">
            <a href="#watch" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Watch
            </a>
            <a href="#scenes" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Scenes
            </a>
            <a href="#script" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Cast &amp; Script
            </a>
          </nav>

          <button
            type="button"
            onClick={handleStartExport}
            disabled={exportState.status === 'recording'}
            className="px-4 py-2 rounded-lg bg-[#F2B705] hover:bg-[#facc15] disabled:opacity-50 text-[#0B0D12] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportState.status === 'recording' ? 'Recording…' : 'Export Video'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        <CartoonStudioPlayer
          canvasRef={canvasRef}
          scenes={scenes}
          currentTimeSec={currentTimeSec}
          totalDurationSec={totalDurationSec}
          activeSceneIndex={activeSceneIndex}
          isPlaying={isPlaying}
          hasStarted={hasStarted}
          settings={settings}
          exportState={exportState}
          voicePackState={voicePackState}
          onTogglePlay={handleTogglePlay}
          onRestart={handleRestart}
          onSeek={handleSeek}
          onJumpToScene={handleJumpToScene}
          onPrevScene={handlePrevScene}
          onNextScene={handleNextScene}
          onUpdateSettings={(patch) => setSettings((p) => ({ ...p, ...patch }))}
          onGenerateVoices={() => void handleGenerateVoices(false)}
          onStartExport={handleStartExport}
          onCancelExport={handleCancelExport}
          onDismissExport={() => setExportState((p) => ({ ...p, status: 'idle', errorMessage: null }))}
        />

        {/* Cast & Editable Tagalog Script */}
        <section
          id="script"
          aria-labelledby="script-heading"
          className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#1D2230]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 id="script-heading" className="font-display text-2xl sm:text-3xl font-extrabold text-stone-50">
                Cast &amp; Tagalog Script
              </h2>
              <p className="mt-1.5 text-sm text-stone-400">
                Rename the characters or edit any punchline below — updates appear immediately in the cartoon and exported video.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCast(DEFAULT_CAST);
                setScenes(DEFAULT_SKIT_SCENES);
                invalidateVoicePack();
              }}
              className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-lg bg-[#12151E] hover:bg-[#1B202E] border border-[#232836] text-xs font-medium text-stone-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Script
            </button>
          </div>

          {/* Character Names */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div>
              <label htmlFor="cast-hero" className="block text-xs font-medium text-stone-400 mb-1.5">
                Main Character
              </label>
              <input
                id="cast-hero"
                type="text"
                value={cast.hero}
                onChange={(e) => {
                  setCast((p) => ({ ...p, hero: e.target.value }));
                  invalidateVoicePack();
                }}
                className="w-full rounded-lg bg-[#12151E] border border-[#252A36] focus:border-[#F2B705] focus:outline-none px-3.5 py-2.5 text-sm text-stone-100"
              />
            </div>
            <div>
              <label htmlFor="cast-spouse" className="block text-xs font-medium text-stone-400 mb-1.5">
                Angry Spouse
              </label>
              <input
                id="cast-spouse"
                type="text"
                value={cast.spouse}
                onChange={(e) => {
                  setCast((p) => ({ ...p, spouse: e.target.value }));
                  invalidateVoicePack();
                }}
                className="w-full rounded-lg bg-[#12151E] border border-[#252A36] focus:border-[#F2B705] focus:outline-none px-3.5 py-2.5 text-sm text-stone-100"
              />
            </div>
            <div>
              <label htmlFor="cast-spirit" className="block text-xs font-medium text-stone-400 mb-1.5">
                Glowing Spirit
              </label>
              <input
                id="cast-spirit"
                type="text"
                value={cast.spirit}
                onChange={(e) => {
                  setCast((p) => ({ ...p, spirit: e.target.value }));
                  invalidateVoicePack();
                }}
                className="w-full rounded-lg bg-[#12151E] border border-[#252A36] focus:border-[#F2B705] focus:outline-none px-3.5 py-2.5 text-sm text-stone-100"
              />
            </div>
          </div>

          {/* Editable Lines */}
          <div className="space-y-4">
            {scenes.map((scene) => (
              <div
                key={scene.id}
                className="p-4 sm:p-5 rounded-xl bg-[#12151E] border border-[#232836]"
              >
                <p className="text-xs text-stone-400 mb-3">
                  Scene 0{scene.chapter}
                  <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                  <span className="text-stone-200 font-semibold">{scene.label}</span>
                  <span className="mx-1.5 text-stone-600" aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{scene.durationSec}s</span>
                </p>

                <div className="space-y-3">
                  {scene.lines.map((line) => (
                    <div key={line.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <span className="md:col-span-2 text-xs font-medium text-[#F2B705] capitalize">
                        {line.speaker === 'hero'
                          ? cast.hero || 'Jose'
                          : line.speaker === 'spouse'
                            ? cast.spouse || 'Nena'
                            : line.speaker === 'spirit'
                              ? cast.spirit || 'Diwata'
                              : 'Narrator'}
                      </span>
                      <input
                        type="text"
                        aria-label={`Tagalog line for ${scene.label}`}
                        value={line.textTl}
                        onChange={(e) => {
                          setScenes((prev) => updateLineText(prev, line.id, e.target.value));
                          invalidateVoicePack();
                        }}
                        className="md:col-span-10 w-full rounded-lg bg-[#0B0D12] border border-[#252A36] focus:border-[#F2B705] focus:outline-none px-3.5 py-2 text-sm text-stone-100"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-[#1D2230]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-stone-500">
          <p className="text-stone-300 font-display font-semibold">
            Kanto Toons · Si Mang Jose at ang Mahiwagang Tsinelas
          </p>
          <p>Space to play · Arrow keys to switch scenes</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
