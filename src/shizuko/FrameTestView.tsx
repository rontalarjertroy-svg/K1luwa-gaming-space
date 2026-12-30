import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

type StressLevel = 'light' | 'medium' | 'heavy';

export const FrameTestView: React.FC = () => {
  const [stress, setStress] = useState<StressLevel>('light');
  const [running, setRunning] = useState(true);
  const [metrics, setMetrics] = useState({
    fps: 0,
    low1: 0,
    avgMs: 0,
    maxMs: 0,
    drops: 0,
    detectedHz: 60,
  });
  const [touchLatency, setTouchLatency] = useState<{ lastMs: number; avgMs: number; taps: number }>({
    lastMs: 0,
    avgMs: 0,
    taps: 0,
  });

  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stressRef = useRef(stress);
  const runningRef = useRef(running);
  const frameTimesRef = useRef<number[]>([]);
  const dropsRef = useRef(0);
  const latencySamplesRef = useRef<number[]>([]);

  stressRef.current = stress;
  runningRef.current = running;

  useEffect(() => {
    const motionCanvas = motionCanvasRef.current;
    const graphCanvas = graphCanvasRef.current;
    if (!motionCanvas || !graphCanvas) return;

    const mCtx = motionCanvas.getContext('2d');
    const gCtx = graphCanvas.getContext('2d');
    if (!mCtx || !gCtx) return;

    const particles = Array.from({ length: 1800 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const mRect = motionCanvas.getBoundingClientRect();
      motionCanvas.width = Math.max(1, Math.floor(mRect.width * dpr));
      motionCanvas.height = Math.max(1, Math.floor(mRect.height * dpr));
      mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const gRect = graphCanvas.getBoundingClientRect();
      graphCanvas.width = Math.max(1, Math.floor(gRect.width * dpr));
      graphCanvas.height = Math.max(1, Math.floor(gRect.height * dpr));
      gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(motionCanvas);
    ro.observe(graphCanvas);

    let rafId = 0;
    let lastTs = performance.now();
    let uiTimer = 0;
    let simTime = 0;
    let pos30 = 0;
    let acc30 = 0;
    let pos60 = 0;
    let acc60 = 0;

    const loop = (now: number) => {
      const dtMs = Math.max(1, Math.min(120, now - lastTs));
      lastTs = now;

      if (runningRef.current) {
        const dtSec = dtMs / 1000;
        simTime += dtSec;
        frameTimesRef.current.push(dtMs);
        if (frameTimesRef.current.length > 180) {
          frameTimesRef.current.shift();
        }
        if (dtMs > 24) {
          dropsRef.current += 1;
        }

        // Draw Motion Judder Test Canvas
        const mw = motionCanvas.clientWidth;
        const mh = motionCanvas.clientHeight;
        mCtx.fillStyle = '#080B10';
        mCtx.fillRect(0, 0, mw, mh);

        // Optional stress particle load
        const pCount = stressRef.current === 'heavy' ? 1800 : stressRef.current === 'medium' ? 600 : 80;
        mCtx.fillStyle = stressRef.current === 'heavy' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(16, 185, 129, 0.14)';
        for (let i = 0; i < pCount; i++) {
          const p = particles[i];
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          if (p.x < 0 || p.x > 1) p.vx *= -1;
          if (p.y < 0 || p.y > 1) p.vy *= -1;
          mCtx.fillRect(p.x * mw, p.y * mh, 2.5, 2.5);
        }

        // 3 Track Dividers
        const trackH = mh / 3;
        mCtx.strokeStyle = '#1E293B';
        mCtx.lineWidth = 1;
        [1, 2].forEach((row) => {
          mCtx.beginPath();
          mCtx.moveTo(0, row * trackH);
          mCtx.lineTo(mw, row * trackH);
          mCtx.stroke();
        });

        const travel = Math.max(80, mw - 120);
        const speed = 260;
        const nativeX = 60 + ((simTime * speed) % travel);

        acc60 += dtSec;
        if (acc60 >= 1 / 60) {
          acc60 %= 1 / 60;
          pos60 = (simTime * speed) % travel;
        }
        acc30 += dtSec;
        if (acc30 >= 1 / 30) {
          acc30 %= 1 / 30;
          pos30 = (simTime * speed) % travel;
        }

        const tracks = [
          { y: trackH * 0.5, x: nativeX, label: 'Native Hz', color: '#10B981' },
          { y: trackH * 1.5, x: 60 + pos60, label: '60 Hz step', color: '#38BDF8' },
          { y: trackH * 2.5, x: 60 + pos30, label: '30 Hz step', color: '#F59E0B' },
        ];

        tracks.forEach((tr) => {
          mCtx.fillStyle = '#94A3B8';
          mCtx.font = '600 11px "JetBrains Mono", monospace';
          mCtx.textAlign = 'left';
          mCtx.fillText(tr.label, 14, tr.y - trackH * 0.28);

          // crisp moving target block
          mCtx.fillStyle = tr.color;
          mCtx.fillRect(tr.x - 18, tr.y - 10, 36, 20);
          mCtx.fillStyle = '#080B10';
          mCtx.fillRect(tr.x - 2, tr.y - 10, 4, 20);
        });

        // Draw Frame-Time Bar Graph
        const gw = graphCanvas.clientWidth;
        const gh = graphCanvas.clientHeight;
        gCtx.fillStyle = '#080B10';
        gCtx.fillRect(0, 0, gw, gh);

        const maxScaleMs = 36;
        const y16 = gh - (16.67 / maxScaleMs) * gh;
        const y8 = gh - (8.33 / maxScaleMs) * gh;

        // 60 FPS and 120 FPS reference lines
        gCtx.setLineDash([4, 4]);
        gCtx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
        gCtx.beginPath();
        gCtx.moveTo(0, y16);
        gCtx.lineTo(gw, y16);
        gCtx.stroke();

        gCtx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
        gCtx.beginPath();
        gCtx.moveTo(0, y8);
        gCtx.lineTo(gw, y8);
        gCtx.stroke();
        gCtx.setLineDash([]);

        const samples = frameTimesRef.current;
        const barW = gw / 180;
        for (let i = 0; i < samples.length; i++) {
          const val = samples[i];
          const bh = Math.min(gh, (val / maxScaleMs) * gh);
          gCtx.fillStyle =
            val <= 10.5 ? '#10B981' : val <= 18.5 ? '#38BDF8' : val <= 26 ? '#F59E0B' : '#F43F5E';
          gCtx.fillRect(i * barW, gh - bh, Math.max(1, barW - 0.5), bh);
        }

        gCtx.fillStyle = '#94A3B8';
        gCtx.font = '600 10px "JetBrains Mono", monospace';
        gCtx.textAlign = 'right';
        gCtx.fillText('16.6 ms (60 FPS)', gw - 8, y16 - 4);
        gCtx.fillText('8.3 ms (120 FPS)', gw - 8, y8 - 4);

        // Update React telemetry every 220ms to avoid React render thrashing
        uiTimer += dtMs;
        if (uiTimer >= 220 && samples.length >= 10) {
          uiTimer = 0;
          const sorted = [...samples].sort((a, b) => a - b);
          const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
          const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
          const fps = Math.round(1000 / Math.max(1, avg));
          const low1 = Math.round(1000 / Math.max(1, p99));
          const detectedHz = fps >= 132 ? 144 : fps >= 105 ? 120 : fps >= 78 ? 90 : 60;
          setMetrics({
            fps,
            low1,
            avgMs: avg,
            maxMs: sorted[sorted.length - 1],
            drops: dropsRef.current,
            detectedHz,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleReset = () => {
    frameTimesRef.current = [];
    dropsRef.current = 0;
    latencySamplesRef.current = [];
    setTouchLatency({ lastMs: 0, avgMs: 0, taps: 0 });
    setMetrics((prev) => ({ ...prev, drops: 0, maxMs: 0 }));
  };

  const handleLatencyTap = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = performance.now();
    // Measure pointer event -> next animation frame commit
    const eventLag = Math.max(0, start - e.timeStamp);
    requestAnimationFrame(() => {
      const end = performance.now();
      const total = Math.max(1, Math.min(250, eventLag + (end - start)));
      latencySamplesRef.current = [...latencySamplesRef.current.slice(-19), total];
      const avg =
        latencySamplesRef.current.reduce((a, b) => a + b, 0) / latencySamplesRef.current.length;
      setTouchLatency({
        lastMs: total,
        avgMs: avg,
        taps: latencySamplesRef.current.length,
      });
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#080B10]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
              Live Frame-Pacing Test
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Measures real display refresh cadence, 1% low stability, and pointer-to-frame response in your browser.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 border border-slate-800 bg-[#0D121B] p-1">
              {(['light', 'medium', 'heavy'] as StressLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setStress(lvl)}
                  className={`px-3 py-1.5 text-xs font-medium capitalize cursor-pointer transition-colors ${
                    stress === lvl
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl} Load
                </button>
              ))}
            </div>
            <button
              onClick={() => setRunning((r) => !r)}
              className="px-3.5 py-2 text-xs font-medium border border-slate-700 text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap"
            >
              {running ? 'Pause' : 'Resume'}
            </button>
            <button
              onClick={handleReset}
              aria-label="Reset counters"
              className="p-2 border border-slate-700 text-slate-300 hover:border-slate-500 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Live Telemetry Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-800 bg-[#0D121B] divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          <div className="p-4">
            <div className="text-[11px] text-slate-400">Current FPS</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
              {metrics.fps}
            </div>
            <div className="text-[10px] font-mono text-slate-500">Est. {metrics.detectedHz} Hz panel</div>
          </div>
          <div className="p-4">
            <div className="text-[11px] text-slate-400">1% Low FPS</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
              {metrics.low1}
            </div>
            <div className="text-[10px] font-mono text-slate-500">Stutter indicator</div>
          </div>
          <div className="p-4">
            <div className="text-[11px] text-slate-400">Avg Frame Time</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
              {metrics.avgMs.toFixed(1)}
              <span className="ml-1 text-xs font-normal text-slate-400">ms</span>
            </div>
            <div className="text-[10px] font-mono text-slate-500">Max {metrics.maxMs.toFixed(1)} ms</div>
          </div>
          <div className="p-4">
            <div className="text-[11px] text-slate-400">Frame Drops (&gt;24 ms)</div>
            <div className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              metrics.drops === 0 ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {metrics.drops}
            </div>
            <div className="text-[10px] font-mono text-slate-500">During this run</div>
          </div>
          <div className="p-4 col-span-2 lg:col-span-1">
            <div className="text-[11px] text-slate-400">Touch-to-Paint</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-sky-400">
              {touchLatency.lastMs > 0 ? touchLatency.lastMs.toFixed(1) : '—'}
              {touchLatency.lastMs > 0 && (
                <span className="ml-1 text-xs font-normal text-slate-400">ms</span>
              )}
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {touchLatency.taps > 0 ? `Avg ${touchLatency.avgMs.toFixed(1)} ms (${touchLatency.taps} taps)` : 'Tap pad below'}
            </div>
          </div>
        </div>

        {/* Motion Judder Track */}
        <section className="border border-slate-800 bg-[#0D121B]">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-100">Motion Clarity Comparison</span>
            <span className="font-mono text-slate-400">Compare Native Hz against 60 Hz &amp; 30 Hz stepping</span>
          </div>
          <canvas ref={motionCanvasRef} className="block w-full h-[210px]" />
        </section>

        {/* Bottom Split: Frame-Time Graph + Touch Pad */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 border border-slate-800 bg-[#0D121B]">
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-100">Frame-Time History</span>
              <span className="font-mono text-slate-400">Last 180 frames</span>
            </div>
            <canvas ref={graphCanvasRef} className="block w-full h-[180px]" />
          </section>

          <section className="border border-slate-800 bg-[#0D121B] flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-semibold text-slate-100">
              Touch Response Pad
            </div>
            <button
              type="button"
              onPointerDown={handleLatencyTap}
              className="flex-1 min-h-[160px] flex flex-col items-center justify-center gap-2 bg-[#080B10] hover:bg-emerald-500/5 active:bg-emerald-500/15 transition-colors cursor-pointer select-none"
            >
              <span className="font-display text-base font-semibold text-slate-100">
                Tap Repeatedly
              </span>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {touchLatency.taps === 0
                  ? 'Waiting for first tap'
                  : `Last: ${touchLatency.lastMs.toFixed(1)} ms · Avg: ${touchLatency.avgMs.toFixed(1)} ms`}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
