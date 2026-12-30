import React, { useEffect, useRef, useState } from 'react';
import { evaluateCylinderStatus } from './presets';
import { BenchSettings, InjectorState, TestMode } from './types';

interface Particle {
  x: number; // offset from nozzle center in px
  y: number; // distance below nozzle tip in px (negative = inside/above in backflush)
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'mist' | 'drop' | 'bubble' | 'carbon';
  colIdx: number;
}

interface BenchCanvasProps {
  injectors: InjectorState[];
  bench: BenchSettings;
  activeMode: TestMode;
  running: boolean;
  draining: boolean;
  selectedId: number;
  onSelectInjector: (id: number) => void;
  stageLabel?: string;
}

export const BenchCanvas: React.FC<BenchCanvasProps> = ({
  injectors,
  bench,
  activeMode,
  running,
  draining,
  selectedId,
  onSelectInjector,
  stageLabel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const dataRef = useRef({
    injectors,
    bench,
    activeMode,
    running,
    draining,
    selectedId,
    stageLabel,
  });
  const hoverRef = useRef<{ x: number; y: number; colIdx: number } | null>(null);
  const needlePressureRef = useRef<number>(0);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  dataRef.current = { injectors, bench, activeMode, running, draining, selectedId, stageLabel };

  // Reset particles when cylinder count changes
  useEffect(() => {
    particlesRef.current = [];
  }, [injectors.length]);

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

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const {
        injectors: injs,
        bench: b,
        activeMode: mode,
        running: isRun,
        draining: isDrain,
        selectedId: selId,
      } = dataRef.current;

      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) {
        animId = requestAnimationFrame(render);
        return;
      }

      // Smoothly damp gauge needle
      const targetPressure = isRun ? b.pressureBar : isDrain ? 0.4 : 0.0;
      needlePressureRef.current += (targetPressure - needlePressureRef.current) * Math.min(1, dt * 6);

      // 1. Instrument Backplate Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#0B0F17');
      bgGrad.addColorStop(0.42, '#0E131D');
      bgGrad.addColorStop(1, '#090C12');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle calibration grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
      ctx.lineWidth = 1;
      const gridSize = 36;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += gridSize) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += gridSize) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Layout metrics
      const count = injs.length;
      const leftMargin = width < 700 ? 28 : Math.min(148, width * 0.14);
      const rightMargin = width < 700 ? 24 : 42;
      const benchW = Math.max(240, width - leftMargin - rightMargin);
      const colW = benchW / count;
      const tubeW = Math.min(68, Math.max(38, colW * 0.56));

      const railY = Math.max(46, height * 0.105);
      const railH = 34;
      const injectorTop = railY + railH - 4;
      const injectorH = Math.min(82, height * 0.145);
      const nozzleY = injectorTop + injectorH;
      const chamberTop = nozzleY + 4;
      const chamberH = Math.min(138, height * 0.255);
      const tubeTop = chamberTop + chamberH;
      const tubeBottom = Math.min(height - 52, tubeTop + Math.max(150, height * 0.34));
      const tubeH = Math.max(110, tubeBottom - tubeTop);

      // 2. Pressure Gauge Dial (Left Wing on desktop)
      if (width >= 680) {
        const gaugeX = leftMargin * 0.5;
        const gaugeY = railY + railH / 2 + 40;
        const gaugeR = Math.min(48, leftMargin * 0.34);

        // Pipe connecting gauge to fuel rail
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(gaugeX, gaugeY - gaugeR);
        ctx.lineTo(gaugeX, railY + railH / 2);
        ctx.lineTo(leftMargin + 8, railY + railH / 2);
        ctx.stroke();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Gauge bezel
        const bezel = ctx.createRadialGradient(gaugeX - 8, gaugeY - 8, 4, gaugeX, gaugeY, gaugeR);
        bezel.addColorStop(0, '#1E293B');
        bezel.addColorStop(0.84, '#0F172A');
        bezel.addColorStop(1, '#334155');
        ctx.fillStyle = bezel;
        ctx.beginPath();
        ctx.arc(gaugeX, gaugeY, gaugeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Scale arc (0 - 7 bar)
        const startA = Math.PI * 0.78;
        const endA = Math.PI * 2.22;
        for (let tick = 0; tick <= 14; tick++) {
          const frac = tick / 14;
          const ang = startA + frac * (endA - startA);
          const major = tick % 2 === 0;
          const r1 = gaugeR - (major ? 12 : 8);
          const r2 = gaugeR - 4;
          ctx.strokeStyle = tick >= 11 ? '#F43F5E' : major ? '#CBD5E1' : '#64748B';
          ctx.lineWidth = major ? 1.8 : 1;
          ctx.beginPath();
          ctx.moveTo(gaugeX + Math.cos(ang) * r1, gaugeY + Math.sin(ang) * r1);
          ctx.lineTo(gaugeX + Math.cos(ang) * r2, gaugeY + Math.sin(ang) * r2);
          ctx.stroke();
        }

        // Needle
        const pFrac = Math.min(1, Math.max(0, needlePressureRef.current / 7.0));
        const nAng = startA + pFrac * (endA - startA);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gaugeX - Math.cos(nAng) * 6, gaugeY - Math.sin(nAng) * 6);
        ctx.lineTo(gaugeX + Math.cos(nAng) * (gaugeR - 13), gaugeY + Math.sin(nAng) * (gaugeR - 13));
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(gaugeX, gaugeY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BAR', gaugeX, gaugeY + 18);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(needlePressureRef.current.toFixed(1), gaugeX, gaugeY + 32);
      }

      // 3. Billet Aluminum Fuel Rail
      const railX = leftMargin + 4;
      const railW = benchW - 8;
      const railGrad = ctx.createLinearGradient(0, railY, 0, railY + railH);
      railGrad.addColorStop(0, '#475569');
      railGrad.addColorStop(0.28, '#334155');
      railGrad.addColorStop(0.75, '#1E293B');
      railGrad.addColorStop(1, '#0F172A');
      drawRoundRect(railX, railY, railW, railH, 6);
      ctx.fillStyle = railGrad;
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Pressurized rail fluid sight-strip inside rail
      ctx.fillStyle = isRun ? 'rgba(245, 158, 11, 0.35)' : 'rgba(148, 163, 184, 0.12)';
      ctx.fillRect(railX + 14, railY + railH / 2 - 2.5, railW - 28, 5);
      if (isRun) {
        const flowDir = mode === 'backflush' ? -1 : 1;
        const offset = ((now * 0.12 * flowDir) % 36 + 36) % 36;
        ctx.fillStyle = mode === 'backflush' ? 'rgba(56, 189, 248, 0.7)' : 'rgba(251, 191, 36, 0.78)';
        for (let px = railX + 14 + offset; px < railX + railW - 18; px += 36) {
          ctx.fillRect(px, railY + railH / 2 - 1.5, 12, 3);
        }
      }

      // Rail end bolts
      [railX + 9, railX + railW - 9].forEach((bx) => {
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(bx, railY + railH / 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Lower Drain Manifold Bar beneath tubes
      const manifoldY = tubeBottom + 4;
      const manifoldGrad = ctx.createLinearGradient(0, manifoldY, 0, manifoldY + 18);
      manifoldGrad.addColorStop(0, '#1E293B');
      manifoldGrad.addColorStop(1, '#0F172A');
      drawRoundRect(railX, manifoldY, railW, 18, 4);
      ctx.fillStyle = manifoldGrad;
      ctx.fill();
      ctx.strokeStyle = isDrain ? '#38BDF8' : '#334155';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Compute average volume for tolerance band
      const enabledVols = injs.filter((i) => i.enabled).map((i) => i.tubeVolumeMl);
      const avgVol = enabledVols.length > 0 ? enabledVols.reduce((a, c) => a + c, 0) / enabledVols.length : 0;
      const avgFlowCc = injs.length > 0 ? injs.reduce((a, c) => a + c.liveFlowCc, 0) / injs.length : 0;

      // Spawn new particles per injector
      const particles = particlesRef.current;
      injs.forEach((inj, idx) => {
        if (!isRun || !inj.enabled) return;

        if ((mode === 'uniformity' || mode === 'spray') && inj.pulseGlow > 0.12) {
          const density = mode === 'spray' ? 7 : 5;
          const clogRatio = inj.carbonLevel / 100;
          const skew = (idx % 2 === 0 ? 1 : -1) * (1 - inj.symmetry) * 0.42;
          const halfAngleRad = ((inj.sprayAngleDeg / 2) * Math.PI) / 180;

          for (let p = 0; p < density; p++) {
            if (particles.length > 1400) break;
            const spread = (Math.random() - 0.5) * 2 * halfAngleRad + skew;
            const speed = (mode === 'spray' ? 270 : 250) * (0.78 + Math.random() * 0.44) * Math.sqrt(b.pressureBar / 3.2);
            const isCoarseDrop = Math.random() < clogRatio * 0.45;
            particles.push({
              x: (Math.random() - 0.5) * 3,
              y: Math.random() * 4,
              vx: Math.sin(spread) * speed,
              vy: Math.cos(spread) * speed,
              size: isCoarseDrop ? 2.1 + Math.random() * 1.4 : 0.9 + Math.random() * 1.1,
              alpha: isCoarseDrop ? 0.9 : mode === 'spray' ? 0.62 : 0.46,
              life: 0,
              maxLife: chamberH / Math.max(90, Math.cos(spread) * speed),
              kind: isCoarseDrop ? 'drop' : 'mist',
              colIdx: idx,
            });
          }
        } else if (mode === 'leak' && inj.leakSeverity > 5) {
          // Periodic weeping droplet
          if (Math.random() < (inj.leakSeverity / 100) * dt * 3.8 * (b.pressureBar / 3.5)) {
            particles.push({
              x: (Math.random() - 0.5) * 2,
              y: 4,
              vx: (Math.random() - 0.5) * 4,
              vy: 120 + Math.random() * 40,
              size: 2.8,
              alpha: 0.95,
              life: 0,
              maxLife: (chamberH + tubeH * 0.5) / 140,
              kind: 'drop',
              colIdx: idx,
            });
          }
        } else if (mode === 'backflush') {
          // Upward bubbles and carbon specks
          const spawnCount = 3;
          for (let p = 0; p < spawnCount; p++) {
            if (particles.length > 1200) break;
            const isCarbon = Math.random() < (inj.carbonLevel / 100) * 0.65;
            particles.push({
              x: (Math.random() - 0.5) * (tubeW * 0.45),
              y: chamberH * (0.4 + Math.random() * 0.55),
              vx: (Math.random() - 0.5) * 18,
              vy: -(110 + Math.random() * 90),
              size: isCarbon ? 1.8 + Math.random() * 1.4 : 1.4 + Math.random() * 1.8,
              alpha: isCarbon ? 0.85 : 0.55,
              life: 0,
              maxLife: 0.9 + Math.random() * 0.4,
              kind: isCarbon ? 'carbon' : 'bubble',
              colIdx: idx,
            });
          }
        }
      });

      // Step particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'drop') {
          pt.vy += 120 * dt;
        }
        if (pt.kind === 'bubble') {
          pt.x += Math.sin(now * 0.015 + i) * 18 * dt;
        }
        if (pt.life >= pt.maxLife || Math.abs(pt.x) > tubeW * 0.52) {
          particles.splice(i, 1);
        }
      }

      // 4. Draw Each Cylinder Column
      injs.forEach((inj, idx) => {
        const cx = leftMargin + colW * (idx + 0.5);
        const tubeX = cx - tubeW / 2;
        const isSelected = inj.id === selId;
        const isHovered = hoverRef.current?.colIdx === idx;
        const status = evaluateCylinderStatus(inj, avgFlowCc);

        // Column highlight for selection / hover
        if (isSelected || isHovered) {
          ctx.fillStyle = isSelected ? 'rgba(245, 158, 11, 0.055)' : 'rgba(148, 163, 184, 0.04)';
          ctx.fillRect(leftMargin + colW * idx + 3, railY - 10, colW - 6, manifoldY - railY + 34);
          if (isSelected) {
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(leftMargin + colW * idx + 3, railY - 10, colW - 6, manifoldY - railY + 34);
          }
        }

        // Backlit Spray Chamber
        const strobeLight = mode === 'spray' && isRun && inj.pulseGlow > 0.2;
        const chamberGrad = ctx.createLinearGradient(tubeX, chamberTop, tubeX + tubeW, chamberTop);
        chamberGrad.addColorStop(0, strobeLight ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.72)');
        chamberGrad.addColorStop(0.5, strobeLight ? 'rgba(226, 232, 240, 0.18)' : 'rgba(30, 41, 59, 0.38)');
        chamberGrad.addColorStop(1, strobeLight ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.72)');
        ctx.fillStyle = chamberGrad;
        ctx.fillRect(tubeX, chamberTop, tubeW, chamberH);

        // Spray cone backlight cone guide during Spray Pattern mode
        if (mode === 'spray' && inj.enabled) {
          const halfNom = ((inj.nominalAngleDeg / 2) * Math.PI) / 180;
          const coneLen = chamberH - 12;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, nozzleY + 4);
          ctx.lineTo(cx - Math.sin(halfNom) * coneLen, nozzleY + 4 + Math.cos(halfNom) * coneLen);
          ctx.moveTo(cx, nozzleY + 4);
          ctx.lineTo(cx + Math.sin(halfNom) * coneLen, nozzleY + 4 + Math.cos(halfNom) * coneLen);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Glass tube body (lower graduated section)
        const glassGrad = ctx.createLinearGradient(tubeX, tubeTop, tubeX + tubeW, tubeTop);
        glassGrad.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
        glassGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.04)');
        glassGrad.addColorStop(0.85, 'rgba(15, 23, 42, 0.25)');
        glassGrad.addColorStop(1, 'rgba(148, 163, 184, 0.14)');
        ctx.fillStyle = glassGrad;
        ctx.fillRect(tubeX, tubeTop, tubeW, tubeH);

        // Calibration Fluid Level inside graduated cylinder
        const fillFrac = Math.min(1, Math.max(0, inj.tubeVolumeMl / 150));
        if (fillFrac > 0.002) {
          const fluidH = fillFrac * (tubeH - 4);
          const fluidTop = tubeBottom - 2 - fluidH;
          const wave = isRun || isDrain ? Math.sin(now * 0.01 + idx * 1.4) * 1.6 : 0;

          const fluidColor =
            status === 'Leaking'
              ? ['rgba(244, 63, 94, 0.85)', 'rgba(190, 18, 60, 0.72)']
              : status === 'Restricted'
              ? ['rgba(251, 191, 36, 0.78)', 'rgba(180, 83, 9, 0.70)']
              : status === 'Fault'
              ? ['rgba(148, 163, 184, 0.6)', 'rgba(71, 85, 105, 0.55)']
              : ['rgba(245, 158, 11, 0.86)', 'rgba(217, 119, 6, 0.72)'];

          const fGrad = ctx.createLinearGradient(0, fluidTop, 0, tubeBottom);
          fGrad.addColorStop(0, fluidColor[0]);
          fGrad.addColorStop(1, fluidColor[1]);
          ctx.fillStyle = fGrad;

          ctx.beginPath();
          ctx.moveTo(tubeX + 2, tubeBottom - 2);
          ctx.lineTo(tubeX + 2, fluidTop + wave);
          ctx.quadraticCurveTo(cx, fluidTop + 3.2 - wave, tubeX + tubeW - 2, fluidTop - wave);
          ctx.lineTo(tubeX + tubeW - 2, tubeBottom - 2);
          ctx.closePath();
          ctx.fill();

          // Bright meniscus highlight rim
          ctx.strokeStyle = 'rgba(254, 243, 199, 0.75)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(tubeX + 2, fluidTop + wave);
          ctx.quadraticCurveTo(cx, fluidTop + 3.2 - wave, tubeX + tubeW - 2, fluidTop - wave);
          ctx.stroke();
        }

        // Graduated mL ticks (0 to 150)
        ctx.textAlign = 'right';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        for (let ml = 10; ml <= 140; ml += 10) {
          const ty = tubeBottom - 2 - (ml / 150) * (tubeH - 4);
          const isMajor = ml % 30 === 0;
          ctx.strokeStyle = isMajor ? 'rgba(226, 232, 240, 0.52)' : 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = isMajor ? 1.1 : 0.8;
          ctx.beginPath();
          ctx.moveTo(tubeX + 2, ty);
          ctx.lineTo(tubeX + (isMajor ? 12 : 7), ty);
          ctx.stroke();
          if (isMajor && idx === 0) {
            ctx.fillStyle = '#94A3B8';
            ctx.fillText(`${ml}`, tubeX - 5, ty + 3);
          }
        }

        // Tube outer glass borders
        ctx.strokeStyle = isSelected ? 'rgba(245, 158, 11, 0.7)' : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tubeX, chamberTop, tubeW, chamberH + tubeH);

        // Subtle glass specular streak
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(tubeX + tubeW - 9, chamberTop + 2, 3, chamberH + tubeH - 4);

        // Render particles for this column
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          if (pt.colIdx !== idx) continue;
          const fade = Math.max(0, 1 - pt.life / pt.maxLife);
          if (pt.kind === 'mist') {
            ctx.fillStyle = strobeLight
              ? `rgba(224, 242, 254, ${pt.alpha * fade})`
              : `rgba(252, 211, 77, ${pt.alpha * fade})`;
          } else if (pt.kind === 'drop') {
            ctx.fillStyle =
              mode === 'leak'
                ? `rgba(251, 113, 133, ${pt.alpha * fade})`
                : `rgba(245, 158, 11, ${pt.alpha * fade})`;
          } else if (pt.kind === 'bubble') {
            ctx.strokeStyle = `rgba(125, 211, 252, ${pt.alpha * fade})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx + pt.x, nozzleY + 4 + pt.y, pt.size, 0, Math.PI * 2);
            ctx.stroke();
            continue;
          } else {
            ctx.fillStyle = `rgba(51, 65, 85, ${pt.alpha * fade})`;
          }
          ctx.beginPath();
          ctx.arc(cx + pt.x, nozzleY + 4 + pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Fuel Injector Assembly Body
        const injBodyW = Math.min(28, tubeW * 0.44);
        const bodyX = cx - injBodyW / 2;

        // Upper rail O-ring collar
        ctx.fillStyle = '#64748B';
        ctx.fillRect(cx - injBodyW * 0.52, injectorTop, injBodyW * 1.04, 8);

        // Solenoid Molded Housing
        const coilGrad = ctx.createLinearGradient(bodyX, 0, bodyX + injBodyW, 0);
        if (!inj.enabled) {
          coilGrad.addColorStop(0, '#1E293B');
          coilGrad.addColorStop(0.5, '#334155');
          coilGrad.addColorStop(1, '#0F172A');
        } else if (inj.pulseGlow > 0.1) {
          coilGrad.addColorStop(0, '#92400E');
          coilGrad.addColorStop(0.5, '#F59E0B');
          coilGrad.addColorStop(1, '#78350F');
        } else {
          coilGrad.addColorStop(0, '#1E293B');
          coilGrad.addColorStop(0.5, '#475569');
          coilGrad.addColorStop(1, '#1E293B');
        }
        drawRoundRect(bodyX, injectorTop + 8, injBodyW, injectorH * 0.5, 4);
        ctx.fillStyle = coilGrad;
        ctx.fill();
        ctx.strokeStyle = inj.pulseGlow > 0.1 ? '#FCD34D' : '#64748B';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Electrical Harness Connector Tab on Side
        ctx.fillStyle = inj.enabled ? '#0F172A' : '#334155';
        ctx.fillRect(bodyX + injBodyW - 1, injectorTop + 14, 7, 13);
        ctx.fillStyle = inj.pulseGlow > 0.2 ? '#FBBF24' : '#475569';
        ctx.fillRect(bodyX + injBodyW + 1, injectorTop + 17, 3, 7);

        // Stainless Lower Barrel
        const barrelW = injBodyW * 0.58;
        const barrelGrad = ctx.createLinearGradient(cx - barrelW / 2, 0, cx + barrelW / 2, 0);
        barrelGrad.addColorStop(0, '#475569');
        barrelGrad.addColorStop(0.45, '#CBD5E1');
        barrelGrad.addColorStop(1, '#334155');
        ctx.fillStyle = barrelGrad;
        ctx.fillRect(cx - barrelW / 2, injectorTop + 8 + injectorH * 0.5, barrelW, injectorH * 0.34);

        // Brass/steel nozzle tip & carbon deposit ring
        const tipW = barrelW * 0.72;
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(cx - tipW / 2, nozzleY - 8, tipW, 12);
        if (inj.carbonLevel > 8) {
          const grimeAlpha = Math.min(0.92, inj.carbonLevel / 105);
          ctx.fillStyle = `rgba(15, 14, 12, ${grimeAlpha})`;
          ctx.fillRect(cx - tipW / 2 - 1, nozzleY - 2, tipW + 2, 7);
        }

        // Hanging leak droplet bead during Leak Test
        if (mode === 'leak' && isRun && inj.leakSeverity > 5) {
          const beadR = 2 + Math.sin(now * 0.008 + idx) * 1.1;
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.arc(cx, nozzleY + 6, Math.max(1.5, beadR), 0, Math.PI * 2);
          ctx.fill();
        }

        // Drain valve glow under tube
        if (isDrain && inj.tubeVolumeMl > 0.5) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.fillRect(cx - 3, tubeBottom, 6, 7);
        }

        // Cylinder Label above Rail
        ctx.textAlign = 'center';
        ctx.fillStyle = isSelected ? '#FBBF24' : '#CBD5E1';
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.fillText(inj.label, cx, railY - 14);

        // Volume Readout below Manifold
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(`${inj.tubeVolumeMl.toFixed(1)} mL`, cx, manifoldY + 34);

        const subColor =
          status === 'Nominal' ? '#34D399' : status === 'Leaking' ? '#FB7185' : status === 'Restricted' ? '#FBBF24' : '#94A3B8';
        ctx.fillStyle = subColor;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(status.toUpperCase(), cx, manifoldY + 46);
      });

      // 5. Average Volume Tolerance Line across all tubes
      if (avgVol >= 5) {
        const avgY = tubeBottom - 2 - (avgVol / 150) * (tubeH - 4);
        const tolPx = Math.max(3, (avgVol * 0.05 / 150) * (tubeH - 4));
        ctx.fillStyle = 'rgba(16, 185, 129, 0.09)';
        ctx.fillRect(railX, avgY - tolPx, railW, tolPx * 2);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(railX, avgY);
        ctx.lineTo(railX + railW, avgY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#34D399';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`AVG ${avgVol.toFixed(1)} mL`, railX + railW - 6, avgY - 4);
      }

      // 6. Scale Unit Label
      if (count > 0) {
        ctx.fillStyle = '#64748B';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('mL', leftMargin + colW * 0.5 - tubeW / 2 - 5, tubeTop - 4);
      }

      // 7. Interactive Hover Crosshair HUD
      if (hoverRef.current) {
        const hx = hoverRef.current.x;
        const hy = hoverRef.current.y;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, height);
        ctx.moveTo(0, hy);
        ctx.lineTo(width, hy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  const getColumnIndexFromPointer = (clientX: number): number => {
    const container = containerRef.current;
    if (!container) return -1;
    const rect = container.getBoundingClientRect();
    const x = clientX - rect.left;
    const width = rect.width;
    const leftMargin = width < 700 ? 28 : Math.min(148, width * 0.14);
    const rightMargin = width < 700 ? 24 : 42;
    const benchW = Math.max(240, width - leftMargin - rightMargin);
    if (x < leftMargin || x > leftMargin + benchW) return -1;
    const colIdx = Math.floor(((x - leftMargin) / benchW) * injectors.length);
    return Math.max(0, Math.min(injectors.length - 1, colIdx));
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const colIdx = getColumnIndexFromPointer(e.clientX);
    hoverRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top, colIdx };
    setHoveredId(colIdx >= 0 ? injectors[colIdx]?.id ?? null : null);
  };

  const handleMouseLeave = () => {
    hoverRef.current = null;
    setHoveredId(null);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const colIdx = getColumnIndexFromPointer(e.clientX);
    if (colIdx >= 0 && injectors[colIdx]) {
      onSelectInjector(injectors[colIdx].id);
    }
  };

  const hoveredInj = hoveredId !== null ? injectors.find((i) => i.id === hoveredId) : null;
  const avgFlow = injectors.length > 0 ? injectors.reduce((a, b) => a + b.liveFlowCc, 0) / injectors.length : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className="relative w-full h-full min-h-[380px] cursor-crosshair select-none overflow-hidden bg-[#090C12]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Top-right compact readout overlay */}
      <div className="pointer-events-none absolute top-3 right-4 flex items-center gap-4 text-[11px] font-mono text-slate-400">
        {stageLabel && <span className="text-amber-400">{stageLabel}</span>}
        <span>{running ? `${bench.rpm} RPM` : 'STANDBY'}</span>
        <span aria-hidden="true">·</span>
        <span>{bench.pulseWidthMs.toFixed(1)} ms</span>
        <span aria-hidden="true">·</span>
        <span>{bench.pressureBar.toFixed(1)} bar</span>
      </div>

      {/* Hover probe readout */}
      {hoveredInj && (
        <div className="pointer-events-none absolute top-3 left-4 bg-[#0F1520]/92 border border-slate-700/80 px-3 py-2 text-[11px] font-mono text-slate-200">
          <div className="flex items-center justify-between gap-4 pb-1 border-b border-slate-800">
            <span className="font-semibold text-amber-400">{hoveredInj.label}</span>
            <span>{evaluateCylinderStatus(hoveredInj, avgFlow)}</span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pt-1 tabular-nums text-slate-300">
            <span className="text-slate-500">Flow</span>
            <span className="text-right">{hoveredInj.liveFlowCc.toFixed(1)} cc/min</span>
            <span className="text-slate-500">Spray</span>
            <span className="text-right">{hoveredInj.sprayAngleDeg}° cone</span>
            <span className="text-slate-500">Carbon</span>
            <span className="text-right">{hoveredInj.carbonLevel.toFixed(0)}%</span>
            <span className="text-slate-500">Coil</span>
            <span className="text-right">{hoveredInj.resistanceOhm.toFixed(1)} Ω</span>
          </div>
        </div>
      )}
    </div>
  );
};
