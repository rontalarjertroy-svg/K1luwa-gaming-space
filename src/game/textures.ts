import * as THREE from 'three';
import { WeaponSkinDef } from './types';

const skinTextureCache = new Map<string, THREE.CanvasTexture>();
const skinBumpCache = new Map<string, THREE.CanvasTexture>();
const skinRoughCache = new Map<string, THREE.CanvasTexture>();
const envTextureCache = new Map<string, THREE.CanvasTexture>();
const fabricTextureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function getWeaponSkinTexture(skin: WeaponSkinDef, anisotropy = 4): THREE.CanvasTexture {
  const cached = skinTextureCache.get(skin.id);
  if (cached) return cached;

  const isRealistic =
    skin.pattern === 'gunmetal_real' ||
    skin.pattern === 'multicam_real' ||
    skin.pattern === 'walnut_blued';
  const size = isRealistic ? 512 : 256;
  const [canvas, ctx] = createCanvas(size);

  // Base fill
  ctx.fillStyle = skin.primaryHex;
  ctx.fillRect(0, 0, size, size);

  switch (skin.pattern) {
    case 'gunmetal_real': {
      // Base parkerized dark steel gradient
      const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
      baseGrad.addColorStop(0, '#3a414b');
      baseGrad.addColorStop(0.5, '#2b313a');
      baseGrad.addColorStop(1, '#1f242b');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, size, size);

      // Subtle brushed CNC horizontal machining grain
      for (let y = 0; y < size; y += 1) {
        const v = Math.sin(y * 0.73) * 0.5 + Math.cos(y * 1.91) * 0.5;
        ctx.fillStyle = v > 0 ? `rgba(210,220,235,${0.03 + v * 0.04})` : `rgba(8,10,14,${0.05 - v * 0.05})`;
        ctx.fillRect(0, y, size, 1);
      }

      // Oil-rubbed metallic patches (slight blue-amber patina)
      for (let i = 0; i < 16; i++) {
        const px = (i * 97 + 41) % size;
        const py = (i * 131 + 29) % size;
        const r = 45 + (i % 4) * 28;
        const g = ctx.createRadialGradient(px, py, 4, px, py, r);
        g.addColorStop(0, i % 2 === 0 ? 'rgba(130, 150, 175, 0.14)' : 'rgba(92, 82, 68, 0.11)');
        g.addColorStop(1, 'rgba(30, 34, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Machined seam lines, rivets, and worn metallic edge highlights
      ctx.strokeStyle = 'rgba(10, 12, 16, 0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 22, size - 36, size - 44);
      ctx.strokeStyle = 'rgba(190, 204, 222, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(20, 24, size - 40, size - 48);

      // Authentic micro-scratches & holster edge wear
      for (let i = 0; i < 95; i++) {
        const sx = (i * 67 + 19) % size;
        const sy = (i * 43 + 11) % size;
        const len = 8 + (i % 7) * 9;
        const ang = ((i * 23) % 100) * 0.01 - 0.5;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(220,228,238,0.28)' : 'rgba(155,165,178,0.16)';
        ctx.lineWidth = i % 5 === 0 ? 1.4 : 0.75;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
      }

      // Hex bolts / receiver pins
      const pins = [[42, 42], [size - 42, 42], [42, size - 42], [size - 42, size - 42], [size / 2, 42], [size / 2, size - 42]];
      for (const [bx, by] of pins) {
        ctx.fillStyle = '#15191f';
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(195, 205, 218, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Subtle laser-etched tactical caliber / serial stencil
      ctx.fillStyle = 'rgba(226, 232, 240, 0.48)';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('CAL 5.56 NATO · SN 0489-TX', 48, size - 64);
      ctx.font = 'bold 11px monospace';
      ctx.fillText('SAFE   SEMI   AUTO', 48, 76);
      break;
    }

    case 'multicam_real': {
      // Base warm arid khaki
      ctx.fillStyle = '#8b8164';
      ctx.fillRect(0, 0, size, size);

      // Gradient mottling for organic realistic fabric transition
      const patches: Array<[number, number, number, string]> = [
        [80, 90, 120, '#5a6144'],
        [260, 110, 145, '#a89c78'],
        [430, 80, 130, '#494e35'],
        [150, 260, 150, '#6c5a42'],
        [360, 290, 135, '#596144'],
        [90, 420, 140, '#b5a882'],
        [280, 440, 150, '#4c4f37'],
        [450, 400, 125, '#7c6b4e'],
      ];
      for (const [x, y, r, col] of patches) {
        const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(139,129,100,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp irregular camo blobs (olive, deep brown, dark earth, cream highlights)
      const blobColors = ['#3d422c', '#584834', '#c9bc96', '#4c5938', '#2f281f'];
      for (let i = 0; i < 42; i++) {
        const bx = (i * 83 + 27) % size;
        const by = (i * 61 + 19) % size;
        const rx = 18 + (i % 5) * 14;
        const ry = 10 + (i % 4) * 11;
        const rot = (i * 0.7) % Math.PI;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.fillStyle = blobColors[i % blobColors.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle Cerakote grit speckles & edge wear
      for (let i = 0; i < 1800; i++) {
        const gx = (i * 71 + 13) % size;
        const gy = (i * 113 + 7) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,230,0.06)' : 'rgba(20,18,12,0.09)';
        ctx.fillRect(gx, gy, 2, 2);
      }
      break;
    }

    case 'walnut_blued': {
      // Rich hand-rubbed American walnut base
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, '#6e4228');
      grad.addColorStop(0.5, '#4d2b18');
      grad.addColorStop(1, '#3b2012');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Organic flowing wood grain rings & pores
      for (let y = 0; y < size; y += 2) {
        const wave = Math.sin(y * 0.045) * 18;
        ctx.strokeStyle =
          y % 6 === 0
            ? 'rgba(26, 12, 6, 0.42)'
            : y % 4 === 0
            ? 'rgba(138, 88, 52, 0.28)'
            : 'rgba(65, 36, 20, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 24) {
          const dy = Math.sin(x * 0.025 + wave * 0.08) * 6 + Math.cos(x * 0.012 + y * 0.02) * 5;
          if (x === 0) ctx.moveTo(x, y + dy);
          else ctx.lineTo(x, y + dy);
        }
        ctx.stroke();
      }

      // Upper blued-steel receiver band overlay
      const steelGrad = ctx.createLinearGradient(0, 0, 0, size * 0.36);
      steelGrad.addColorStop(0, '#2a384d');
      steelGrad.addColorStop(0.55, '#192230');
      steelGrad.addColorStop(1, '#0f1620');
      ctx.fillStyle = steelGrad;
      ctx.fillRect(0, 0, size, size * 0.35);

      // Brass inlay trim divider & pins
      ctx.fillStyle = '#c59d45';
      ctx.fillRect(0, size * 0.35 - 3, size, 6);
      for (let i = 0; i < 6; i++) {
        const px = 44 + i * 84;
        ctx.fillStyle = '#d4af55';
        ctx.beginPath();
        ctx.arc(px, size * 0.35, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine checkering diamond pattern on lower stock band
      ctx.strokeStyle = 'rgba(20, 10, 4, 0.42)';
      ctx.lineWidth = 1.2;
      for (let i = -size; i < size * 2; i += 14) {
        ctx.beginPath();
        ctx.moveTo(i, size * 0.72);
        ctx.lineTo(i + 120, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i + 120, size * 0.72);
        ctx.lineTo(i, size);
        ctx.stroke();
      }
      break;
    }

    case 'dark_matter': {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 160);
      grad.addColorStop(0, '#a855f7');
      grad.addColorStop(0.45, '#3b0764');
      grad.addColorStop(1, '#090414');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Nebula wisps
      for (let i = 0; i < 18; i++) {
        const x = (i * 47) % size;
        const y = (i * 73) % size;
        const r = 24 + (i % 5) * 14;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? 'rgba(217, 70, 239, 0.7)' : 'rgba(139, 92, 246, 0.65)');
        g.addColorStop(1, 'rgba(9, 4, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Stars
      ctx.fillStyle = '#fdf4ff';
      for (let i = 0; i < 65; i++) {
        const sx = (i * 89 + 17) % size;
        const sy = (i * 53 + 29) % size;
        ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }
      break;
    }

    case 'morningstar': {
      ctx.fillStyle = '#141417';
      ctx.fillRect(0, 0, size, size);
      // Carbon hex weave
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let y = 0; y < size; y += 16) {
        for (let x = 0; x < size; x += 16) {
          ctx.strokeRect(x, y, 14, 14);
        }
      }
      // Molten veins
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 10;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        let px = (i * 41) % size;
        let py = 0;
        ctx.moveTo(px, py);
        while (py < size) {
          py += 26;
          px += Math.sin(py * 0.08 + i * 2) * 24;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        let px = (i * 41) % size;
        let py = 0;
        ctx.moveTo(px, py);
        while (py < size) {
          py += 26;
          px += Math.sin(py * 0.08 + i * 2) * 24;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      break;
    }

    case 'diamond': {
      const cell = 24;
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          const shade = 218 + ((x * 7 + y * 13) % 36);
          ctx.fillStyle = `rgb(${shade}, ${shade + 2}, 255)`;
          ctx.beginPath();
          ctx.moveTo(x + cell / 2, y);
          ctx.lineTo(x + cell, y + cell / 2);
          ctx.lineTo(x + cell / 2, y + cell);
          ctx.lineTo(x, y + cell / 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
          // Sparkle facet
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.beginPath();
          ctx.moveTo(x + cell / 2, y + 2);
          ctx.lineTo(x + cell * 0.72, y + cell * 0.42);
          ctx.lineTo(x + cell / 2, y + cell * 0.5);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }

    case 'damascus': {
      for (let y = 0; y < size; y += 2) {
        for (let x = 0; x < size; x += 2) {
          const v =
            Math.sin(x * 0.065 + Math.sin(y * 0.045) * 3.2) +
            Math.cos(y * 0.055 + Math.cos(x * 0.04) * 2.5);
          const band = Math.sin(v * 5.2);
          if (band > 0.55) {
            ctx.fillStyle = '#dc2626';
          } else if (band > 0.05) {
            ctx.fillStyle = '#1d4ed8';
          } else if (band > -0.45) {
            ctx.fillStyle = '#0f172a';
          } else {
            ctx.fillStyle = '#38bdf8';
          }
          ctx.fillRect(x, y, 2, 2);
        }
      }
      break;
    }

    case 'gold':
    case 'platinum': {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      if (skin.pattern === 'gold') {
        grad.addColorStop(0, '#facc15');
        grad.addColorStop(0.5, '#eab308');
        grad.addColorStop(1, '#ca8a04');
      } else {
        grad.addColorStop(0, '#f8fafc');
        grad.addColorStop(0.5, '#cbd5e1');
        grad.addColorStop(1, '#94a3b8');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      // Anisotropic fine brush lines
      for (let y = 0; y < size; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, size, 1);
      }
      // Subtle filigree engraving
      ctx.strokeStyle = skin.pattern === 'gold' ? 'rgba(120,53,15,0.22)' : 'rgba(51,65,85,0.18)';
      ctx.lineWidth = 1.5;
      for (let i = -size; i < size * 2; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
      }
      break;
    }

    case 'cyber_circuit': {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const x = (i * 23) % size;
        const y = (i * 31) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 40, y);
        ctx.lineTo(x + 56, y + 16);
        ctx.lineTo(x + 90, y + 16);
        ctx.stroke();
        ctx.fillStyle = i % 3 === 0 ? '#f59e0b' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'jade_dragon': {
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, '#047857');
      grad.addColorStop(1, '#064e3b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      // Scales
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 10; col++) {
          const cx = col * 28 + (row % 2) * 14;
          const cy = row * 28;
          ctx.beginPath();
          ctx.arc(cx, cy, 14, 0, Math.PI);
          ctx.stroke();
        }
      }
      break;
    }

    case 'red_action': {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(size * 0.65, 0);
      ctx.lineTo(size * 0.25, size);
      ctx.lineTo(0, size);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(size * 0.68, 0);
      ctx.lineTo(size * 0.28, size);
      ctx.stroke();
      break;
    }

    case 'glacier': {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(0.5, '#7dd3fc');
      grad.addColorStop(1, '#0284c7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 24; i++) {
        const x = (i * 59) % size;
        const y = (i * 37) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(14,165,233,0.35)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 38, y + 12);
        ctx.lineTo(x + 14, y + 46);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'neon_tiger': {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#111827';
      for (let i = 0; i < 12; i++) {
        const y = i * 24;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + 16, size * 0.7, y - 14, size, y + 8);
        ctx.lineTo(size, y + 18);
        ctx.bezierCurveTo(size * 0.65, y - 2, size * 0.3, y + 26, 0, y + 10);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'desert_digi':
    case 'woodland': {
      const palette =
        skin.pattern === 'desert_digi'
          ? ['#cbb087', '#a68961', '#786043', '#4e3f2d', '#dfd0b5']
          : ['#3b5234', '#263821', '#5a4934', '#1b2419', '#4f6944'];
      const step = 16;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const idx = Math.abs((x * 13 + y * 31 + (x ^ y) * 7) % palette.length);
          ctx.fillStyle = palette[idx];
          ctx.fillRect(x, y, step, step);
        }
      }
      break;
    }

    default: {
      // Standard matte tactical grain
      ctx.fillStyle = '#2c333f';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 400; i++) {
        const x = (i * 43) % size;
        const y = (i * 97) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, y, 3, 3);
      }
      break;
    }
  }

  const tex = finalizeTexture(canvas, 1, 1, anisotropy);
  skinTextureCache.set(skin.id, tex);
  return tex;
}

export function getWeaponSkinBumpMap(skin: WeaponSkinDef, anisotropy = 4): THREE.CanvasTexture {
  const cached = skinBumpCache.get(skin.id);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (skin.pattern === 'gunmetal_real' || skin.pattern === 'gold' || skin.pattern === 'platinum') {
    // Horizontal brushed metal grooves + recessed seams + micro scratches
    for (let y = 0; y < size; y += 2) {
      const shade = 116 + Math.floor((Math.sin(y * 1.4) + 1) * 14);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 12, size - 20, size - 24);
    for (let i = 0; i < 45; i++) {
      const sx = (i * 59) % size;
      const sy = (i * 41) % size;
      ctx.strokeStyle = '#4a4a4a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18, sy + 2);
      ctx.stroke();
    }
  } else if (skin.pattern === 'walnut_blued') {
    for (let y = 0; y < size; y += 2) {
      ctx.fillStyle = y % 6 === 0 ? '#555555' : '#969696';
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = -size; i < size * 2; i += 10) {
      ctx.strokeStyle = '#404040';
      ctx.beginPath();
      ctx.moveTo(i, size * 0.72);
      ctx.lineTo(i + 70, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 70, size * 0.72);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
  } else {
    // Fine Cerakote / anodized grit
    for (let i = 0; i < 1400; i++) {
      const x = (i * 67) % size;
      const y = (i * 101) % size;
      const v = i % 2 === 0 ? 150 : 108;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  skinBumpCache.set(skin.id, tex);
  return tex;
}

export function getWeaponSkinRoughnessMap(skin: WeaponSkinDef, anisotropy = 4): THREE.CanvasTexture {
  const cached = skinRoughCache.get(skin.id);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  const base =
    skin.pattern === 'gunmetal_real'
      ? 92
      : skin.pattern === 'walnut_blued'
      ? 110
      : skin.pattern === 'multicam_real'
      ? 198
      : Math.round(skin.roughness * 255);
  ctx.fillStyle = `rgb(${base},${base},${base})`;
  ctx.fillRect(0, 0, size, size);

  if (skin.pattern === 'gunmetal_real') {
    // Shiny worn edge scratches & darker oil-matte pockets
    for (let i = 0; i < 60; i++) {
      const sx = (i * 73) % size;
      const sy = (i * 47) % size;
      ctx.strokeStyle = '#303030';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 16, sy + 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3d3d3d';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 12, size - 20, size - 24);
  } else if (skin.pattern === 'walnut_blued') {
    // Top blued steel is glossier than lower oiled wood
    ctx.fillStyle = '#484848';
    ctx.fillRect(0, 0, size, size * 0.35);
    ctx.fillStyle = '#d0d0d0';
    ctx.fillRect(0, size * 0.72, size, size * 0.28);
  } else {
    for (let i = 0; i < 900; i++) {
      const x = (i * 53) % size;
      const y = (i * 89) % size;
      const delta = Math.max(0, Math.min(255, base + (i % 2 === 0 ? 18 : -18)));
      ctx.fillStyle = `rgb(${delta},${delta},${delta})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  skinRoughCache.set(skin.id, tex);
  return tex;
}

export function getFabricTexture(
  hexColor: string,
  pattern: 'solid' | 'multicam' = 'solid',
  anisotropy = 4
): THREE.CanvasTexture {
  const key = `${hexColor}_${pattern}`;
  const cached = fabricTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'multicam') {
    const blobs = ['#4b5239', '#8c8162', '#5b4c37', '#aba07c', '#3c422c'];
    for (let i = 0; i < 28; i++) {
      const x = (i * 57 + 13) % size;
      const y = (i * 43 + 17) % size;
      ctx.fillStyle = blobs[i % blobs.length];
      ctx.beginPath();
      ctx.ellipse(x, y, 22 + (i % 4) * 9, 12 + (i % 3) * 8, i * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Woven ripstop grid
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect((i * 47) % size, (i * 83) % size, 3, 3);
  }

  const tex = finalizeTexture(canvas, 2, 2, anisotropy);
  fabricTextureCache.set(key, tex);
  return tex;
}

export type EnvTextureKind =
  | 'asphalt'
  | 'sand'
  | 'gravel'
  | 'sandbag'
  | 'corrugated_steel'
  | 'range_target'
  | 'grass'
  | 'concrete'
  | 'container_red'
  | 'container_blue'
  | 'container_yellow'
  | 'container_rust'
  | 'wood'
  | 'swamp'
  | 'sandstone';

export function getEnvTexture(
  kind: EnvTextureKind,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const key = `${kind}_${repeatX}_${repeatY}`;
  const cached = envTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  if (kind === 'asphalt') {
    ctx.fillStyle = '#333840';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const x = (i * 71) % size;
      const y = (i * 113) % size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'gravel') {
    ctx.fillStyle = '#9e8b6f';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const x = (i * 59 + 17) % size;
      const y = (i * 97 + 23) % size;
      ctx.fillStyle =
        i % 4 === 0 ? '#bca98c' : i % 4 === 1 ? '#7c6b54' : i % 4 === 2 ? '#615443' : '#b29d7f';
      ctx.fillRect(x, y, 3 + (i % 3), 2 + (i % 2));
    }
  } else if (kind === 'sandbag') {
    ctx.fillStyle = '#a8926d';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 6; row++) {
      const y = row * 44;
      const offset = (row % 2) * 38;
      for (let col = -1; col < 5; col++) {
        const x = col * 78 + offset;
        const g = ctx.createLinearGradient(x, y, x, y + 40);
        g.addColorStop(0, '#c2ad87');
        g.addColorStop(0.55, '#a18c67');
        g.addColorStop(1, '#6b5a40');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, 74, 38, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(48, 38, 26, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  } else if (kind === 'corrugated_steel') {
    ctx.fillStyle = '#5e656e';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 14) {
      ctx.fillStyle = '#3c424a';
      ctx.fillRect(x, 0, 5, size);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 5, 0, 3, size);
    }
    // Weathering rust drips
    for (let i = 0; i < 18; i++) {
      const rx = (i * 47) % size;
      ctx.fillStyle = 'rgba(110, 62, 34, 0.25)';
      ctx.fillRect(rx, 0, 8, 40 + (i % 5) * 30);
    }
  } else if (kind === 'range_target') {
    ctx.fillStyle = '#d8c9a8';
    ctx.fillRect(0, 0, size, size);
    // Black military E-silhouette
    ctx.fillStyle = '#1f2328';
    ctx.fillRect(size * 0.28, size * 0.34, size * 0.44, size * 0.58);
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.22, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Concentric scoring rings
    ctx.strokeStyle = 'rgba(245, 240, 225, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.54, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.54, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.54, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'sand' || kind === 'sandstone') {
    ctx.fillStyle = kind === 'sand' ? '#c9ae82' : '#c6a273';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 700; i++) {
      const x = (i * 61) % size;
      const y = (i * 83) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120,85,40,0.14)' : 'rgba(255,245,220,0.14)';
      ctx.fillRect(x, y, 4, 2);
    }
    if (kind === 'sandstone') {
      ctx.strokeStyle = 'rgba(90, 62, 32, 0.25)';
      ctx.lineWidth = 2;
      for (let y = 0; y < size; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    }
  } else if (kind === 'grass') {
    ctx.fillStyle = '#47663a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const x = (i * 53) % size;
      const y = (i * 97) % size;
      ctx.fillStyle = i % 3 === 0 ? '#5b7c49' : '#38522d';
      ctx.fillRect(x, y, 3, 5);
    }
  } else if (kind === 'swamp') {
    ctx.fillStyle = '#1e2c26';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 500; i++) {
      const x = (i * 47) % size;
      const y = (i * 89) % size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(34, 65, 52, 0.45)' : 'rgba(12, 20, 18, 0.45)';
      ctx.fillRect(x, y, 8, 5);
    }
  } else if (kind === 'concrete') {
    ctx.fillStyle = '#7b828a';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(30, 35, 42, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.beginPath();
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
    for (let i = 0; i < 550; i++) {
      const x = (i * 67) % size;
      const y = (i * 101) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 3, 3);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#6f5138';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#78583d' : '#634730';
      ctx.fillRect(0, y, size, 30);
      ctx.fillStyle = '#3b291a';
      ctx.fillRect(0, y + 30, size, 2);
    }
  } else {
    // Shipping containers (corrugated steel ribs)
    const colorMap: Record<string, [string, string]> = {
      container_red: ['#9e2a2b', '#7a1f20'],
      container_blue: ['#255482', '#1b3f63'],
      container_yellow: ['#c99220', '#9e7014'],
      container_rust: ['#7f4f24', '#5c3818'],
    };
    const [base, shadow] = colorMap[kind] || ['#64748b', '#475569'];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 16) {
      ctx.fillStyle = shadow;
      ctx.fillRect(x, 0, 6, size);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 6, 0, 3, size);
    }
    // Frame border
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, size, size);
  }

  const tex = finalizeTexture(canvas, repeatX, repeatY, anisotropy);
  envTextureCache.set(key, tex);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
