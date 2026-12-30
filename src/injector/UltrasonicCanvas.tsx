import React, { useEffect, useRef } from 'react';
import { InjectorState, UltrasonicSettings } from './types';

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  kind: 'cav' | 'carbon' | 'steam';
}

interface UltrasonicCanvasProps {
  injectors: InjectorState[];
  settings: UltrasonicSettings;
  running: boolean;
  selectedId: number;
  onSelectInjector: (id: number) => void;
}

export const UltrasonicCanvas: React.FC<UltrasonicCanvasProps> = ({
  injectors,
  settings,
  running,
  selectedId,
  onSelectInjector,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Bubble[]>([]);
  const dataRef = useRef({ injectors, settings, running, selectedId });
  dataRef.current = { injectors, settings, running, selectedId };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { injectors: injs, settings: s, running: isRun, selectedId: selId } = dataRef.current;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) {
        animId = requestAnimationFrame(render);
        return;
      }

      // Background plate
      ctx.fillStyle = '#090C12';
      ctx.fillRect(0, 0, width, height);

      // Subtle hairline grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.035)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += 36) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += 36) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Tank dimensions
      const padX = Math.max(40, width * 0.11);
      const tankX = padX;
      const tankW = width - padX * 2;
      const tankTop = Math.max(88, height * 0.22);
      const tankBottom = Math.min(height - 76, tankTop + Math.max(220, height * 0.56));
      const tankH = tankBottom - tankTop;
      const surfaceY = tankTop + 34;

      // 1. Stainless Tank Outer Rim
      const rimGrad = ctx.createLinearGradient(tankX - 10, 0, tankX + tankW + 10, 0);
      rimGrad.addColorStop(0, '#334155');
      rimGrad.addColorStop(0.5, '#64748B');
      rimGrad.addColorStop(1, '#334155');
      ctx.fillStyle = rimGrad;
      ctx.fillRect(tankX - 10, tankTop - 10, tankW + 20, tankH + 26);

      // Inner dark stainless basin wall
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(tankX, tankTop, tankW, tankH);

      // 2. Solvent Fluid (shifts darker/murkier as carbon saturates)
      const sat = Math.min(1, s.solventSaturationPct / 100);
      const topR = Math.round(56 * (1 - sat) + 46 * sat);
      const topG = Math.round(189 * (1 - sat) + 60 * sat);
      const topB = Math.round(248 * (1 - sat) + 52 * sat);
      const botR = Math.round(14 * (1 - sat) + 22 * sat);
      const botG = Math.round(116 * (1 - sat) + 26 * sat);
      const botB = Math.round(144 * (1 - sat) + 28 * sat);

      const waveAmp = isRun ? (s.frequencyKhz === 28 ? 3.2 : s.frequencyKhz === 68 ? 1.2 : 2.1) : 0.4;
      const fluidGrad = ctx.createLinearGradient(0, surfaceY, 0, tankBottom);
      fluidGrad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.34)`);
      fluidGrad.addColorStop(0.55, `rgba(${botR}, ${botG}, ${botB}, 0.48)`);
      fluidGrad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, 0.68)`);

      ctx.fillStyle = fluidGrad;
      ctx.beginPath();
      ctx.moveTo(tankX, tankBottom);
      ctx.lineTo(tankX, surfaceY);
      const segs = 40;
      for (let i = 0; i <= segs; i++) {
        const px = tankX + (tankW / segs) * i;
        const ripple =
          Math.sin(now * 0.008 + i * 0.7) * waveAmp +
          Math.cos(now * 0.019 + i * 1.4) * (waveAmp * 0.45);
        ctx.lineTo(px, surfaceY + ripple);
      }
      ctx.lineTo(tankX + tankW, tankBottom);
      ctx.closePath();
      ctx.fill();

      // Surface highlight line
      ctx.strokeStyle = isRun ? 'rgba(125, 211, 252, 0.78)' : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const px = tankX + (tankW / segs) * i;
        const ripple =
          Math.sin(now * 0.008 + i * 0.7) * waveAmp +
          Math.cos(now * 0.019 + i * 1.4) * (waveAmp * 0.45);
        if (i === 0) ctx.moveTo(px, surfaceY + ripple);
        else ctx.lineTo(px, surfaceY + ripple);
      }
      ctx.stroke();

      // 3. Ultrasonic Piezo Transducers at Bottom Plate
      const transCount = 3;
      for (let t = 0; t < transCount; t++) {
        const tx = tankX + (tankW / (transCount + 1)) * (t + 1);
        ctx.fillStyle = isRun ? '#38BDF8' : '#475569';
        ctx.fillRect(tx - 30, tankBottom + 2, 60, 8);

        if (isRun) {
          // Expanding cavitation wave arcs
          const speed = s.frequencyKhz === 28 ? 0.0014 : s.frequencyKhz === 68 ? 0.003 : 0.0021;
          for (let ring = 0; ring < 3; ring++) {
            const p = ((now * speed + ring / 3 + t * 0.21) % 1);
            const radius = 24 + p * Math.min(tankH * 0.85, 190);
            ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - p) * 0.28})`;
            ctx.lineWidth = s.frequencyKhz === 28 ? 2 : 1.1;
            ctx.beginPath();
            ctx.arc(tx, tankBottom - 2, radius, Math.PI, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // 4. Perforated Stainless Wire Basket
      const basketPad = 24;
      const basketX = tankX + basketPad;
      const basketW = tankW - basketPad * 2;
      const basketBottom = tankBottom - 26;
      const basketTop = surfaceY + 46;
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(basketX, surfaceY - 12);
      ctx.lineTo(basketX, basketBottom);
      ctx.lineTo(basketX + basketW, basketBottom);
      ctx.lineTo(basketX + basketW, surfaceY - 12);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.beginPath();
      for (let bx = basketX + 18; bx < basketX + basketW; bx += 22) {
        ctx.moveTo(bx, basketTop);
        ctx.lineTo(bx, basketBottom);
      }
      ctx.moveTo(basketX, (basketTop + basketBottom) / 2);
      ctx.lineTo(basketX + basketW, (basketTop + basketBottom) / 2);
      ctx.stroke();

      // 5. Mounting Bar & Suspended Injectors
      const count = injs.length;
      const slotW = basketW / count;
      const mountY = tankTop - 28;
      ctx.fillStyle = '#334155';
      ctx.fillRect(basketX - 10, mountY, basketW + 20, 12);
      ctx.strokeStyle = '#64748B';
      ctx.strokeRect(basketX - 10, mountY, basketW + 20, 12);

      const particles = particlesRef.current;

      injs.forEach((inj, idx) => {
        const cx = basketX + slotW * (idx + 0.5);
        const bodyTop = mountY + 12;
        const nozzleY = surfaceY + (basketBottom - surfaceY) * 0.64;
        const bodyH = nozzleY - bodyTop;
        const bodyW = Math.min(34, slotW * 0.42);
        const isSelected = inj.id === selId;

        // Selection vertical hairline highlight
        if (isSelected) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
          ctx.fillRect(basketX + slotW * idx + 4, mountY - 18, slotW - 8, tankBottom - mountY + 10);
        }

        // Electrical lead above bar
        ctx.strokeStyle = isRun && s.pulseSolenoids && inj.pulseGlow > 0.2 ? '#FBBF24' : '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, mountY);
        ctx.lineTo(cx, mountY - 22);
        ctx.stroke();

        // Solenoid upper housing (dry above waterline)
        ctx.fillStyle =
          isRun && s.pulseSolenoids && inj.pulseGlow > 0.15 ? '#D97706' : '#1E293B';
        ctx.fillRect(cx - bodyW / 2, bodyTop, bodyW, bodyH * 0.44);
        ctx.strokeStyle = isSelected ? '#F59E0B' : '#64748B';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - bodyW / 2, bodyTop, bodyW, bodyH * 0.44);

        // Submerged stainless barrel & tip
        const barrelW = bodyW * 0.62;
        const bGrad = ctx.createLinearGradient(cx - barrelW / 2, 0, cx + barrelW / 2, 0);
        bGrad.addColorStop(0, '#475569');
        bGrad.addColorStop(0.5, '#CBD5E1');
        bGrad.addColorStop(1, '#334155');
        ctx.fillStyle = bGrad;
        ctx.fillRect(cx - barrelW / 2, bodyTop + bodyH * 0.44, barrelW, bodyH * 0.56);

        // Carbon deposit ring visibly shrinking during bath
        if (inj.carbonLevel > 6) {
          ctx.fillStyle = `rgba(18, 16, 14, ${Math.min(0.92, inj.carbonLevel / 100)})`;
          ctx.fillRect(cx - barrelW / 2 - 2, nozzleY - 14, barrelW + 4, 16);
        }

        // Spawn cavitation & dislodged carbon particles around tip
        if (isRun) {
          const cavCount = s.frequencyKhz === 28 ? 5 : s.frequencyKhz === 68 ? 7 : 6;
          for (let c = 0; c < cavCount; c++) {
            if (particles.length > 1200) break;
            particles.push({
              x: cx + (Math.random() - 0.5) * (barrelW + 32),
              y: nozzleY - 28 + Math.random() * 64,
              r: s.frequencyKhz === 28 ? 1.8 + Math.random() * 2.1 : 0.8 + Math.random() * 1.4,
              vy: -(35 + Math.random() * 65),
              vx: (Math.random() - 0.5) * 24,
              alpha: 0.45 + Math.random() * 0.4,
              kind: 'cav',
            });
          }
          if (inj.carbonLevel > 4 && Math.random() < (inj.carbonLevel / 100) * 0.85) {
            particles.push({
              x: cx + (Math.random() - 0.5) * barrelW,
              y: nozzleY - 4,
              r: 1.4 + Math.random() * 1.8,
              vy: -12 + (Math.random() - 0.3) * 40,
              vx: (Math.random() - 0.5) * 42,
              alpha: 0.82,
              kind: 'carbon',
            });
          }
        }

        // Cylinder Label & Carbon %
        ctx.textAlign = 'center';
        ctx.fillStyle = isSelected ? '#FBBF24' : '#CBD5E1';
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.fillText(inj.label, cx, mountY - 28);

        ctx.fillStyle = inj.carbonLevel < 15 ? '#34D399' : inj.carbonLevel < 40 ? '#FBBF24' : '#FB7185';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(`${inj.carbonLevel.toFixed(0)}% carbon`, cx, tankBottom + 32);
      });

      // Spawn warm steam above waterline when hot
      if (s.currentTempC > 38 && Math.random() < (s.currentTempC - 35) * 0.03) {
        particles.push({
          x: tankX + 20 + Math.random() * (tankW - 40),
          y: surfaceY - 4,
          r: 10 + Math.random() * 14,
          vy: -(16 + Math.random() * 18),
          vx: (Math.random() - 0.5) * 14,
          alpha: 0.08,
          kind: 'steam',
        });
      }

      // Step & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;

        if (pt.kind === 'cav') {
          pt.x += Math.sin(now * 0.02 + i) * 14 * dt;
          pt.alpha -= dt * 0.45;
          if (pt.y < surfaceY || pt.alpha <= 0.03) {
            particles.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(186, 230, 253, ${pt.alpha})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (pt.kind === 'carbon') {
          pt.vy += 22 * dt; // settles slightly downward
          pt.alpha -= dt * 0.25;
          if (pt.y > tankBottom - 2 || pt.y < surfaceY || pt.alpha <= 0.04) {
            particles.splice(i, 1);
            continue;
          }
          ctx.fillStyle = `rgba(15, 23, 42, ${pt.alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          pt.r += dt * 12;
          pt.alpha -= dt * 0.035;
          if (pt.alpha <= 0.005 || pt.y < tankTop - 70) {
            particles.splice(i, 1);
            continue;
          }
          ctx.fillStyle = `rgba(226, 232, 240, ${pt.alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Tank Spec Labels
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `TEMP ${s.currentTempC.toFixed(1)} °C / TARGET ${s.targetTempC} °C`,
        tankX,
        tankBottom + 54
      );
      ctx.textAlign = 'right';
      ctx.fillText(
        `SOLVENT SATURATION ${s.solventSaturationPct.toFixed(0)}% · ${s.frequencyKhz} kHz`,
        tankX + tankW,
        tankBottom + 54
      );

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padX = Math.max(40, rect.width * 0.11);
    const basketX = padX + 24;
    const basketW = rect.width - padX * 2 - 48;
    if (x < basketX || x > basketX + basketW) return;
    const colIdx = Math.floor(((x - basketX) / basketW) * injectors.length);
    if (injectors[colIdx]) onSelectInjector(injectors[colIdx].id);
  };

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      className="relative w-full h-full min-h-[380px] cursor-pointer select-none overflow-hidden bg-[#090C12]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="pointer-events-none absolute top-3 right-4 flex items-center gap-3 text-[11px] font-mono text-slate-400">
        <span className={running ? 'text-sky-400' : ''}>
          {running ? 'CAVITATION ACTIVE' : 'HEATER STANDBY'}
        </span>
        <span aria-hidden="true">·</span>
        <span>{settings.frequencyKhz} kHz</span>
        <span aria-hidden="true">·</span>
        <span>{settings.pulseSolenoids ? 'Pulse ON' : 'Static'}</span>
      </div>
    </div>
  );
};
