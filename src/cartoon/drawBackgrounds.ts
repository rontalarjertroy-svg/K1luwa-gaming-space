const INK = '#1B1412';

export function drawSariSariStoreBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
): void {
  // Evening barrio sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  sky.addColorStop(0, '#1B1F3A');
  sky.addColorStop(0.65, '#343662');
  sky.addColorStop(1, '#58517B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.62);

  // Twinkling stars
  ctx.fillStyle = '#FFF9DB';
  for (let i = 0; i < 20; i++) {
    const sx = ((i * 137) % w) * 0.96 + 15;
    const sy = ((i * 73) % (h * 0.25)) + 28;
    const r = 1.5 + (i % 3) * 0.8 + Math.sin(t * 2.5 + i) * 0.6;
    ctx.globalAlpha = 0.5 + 0.45 * Math.sin(t * 2 + i * 1.4);
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.8, r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Power lines across night sky
  ctx.strokeStyle = 'rgba(20,16,28,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.quadraticCurveTo(w * 0.48, 260, w, 155);
  ctx.stroke();

  // Left neighbor house silhouette
  ctx.fillStyle = '#474C6B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(-10, 340, 290, 440);
  ctx.strokeRect(-10, 340, 290, 440);

  // Slanted tin roof left
  ctx.fillStyle = '#2F354D';
  ctx.beginPath();
  ctx.moveTo(-20, 355);
  ctx.lineTo(295, 290);
  ctx.lineTo(315, 340);
  ctx.lineTo(-20, 405);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left wooden window with warm glow
  ctx.fillStyle = '#F7C96E';
  ctx.fillRect(65, 430, 120, 145);
  ctx.strokeRect(65, 430, 120, 145);
  ctx.strokeRect(65, 430, 60, 145);
  ctx.strokeRect(65, 502, 120, 73);

  // Right Sari-Sari store building
  ctx.fillStyle = '#DFC498';
  ctx.fillRect(275, 360, 470, 430);
  ctx.strokeRect(275, 360, 470, 430);

  // Store interior dark recess
  ctx.fillStyle = '#33251E';
  ctx.fillRect(310, 520, 395, 195);
  ctx.strokeRect(310, 520, 395, 195);

  // Hanging colorful sachet strips (coffee, shampoo, chips!)
  const sachetColors = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#EC4899', '#FACC15'];
  for (let col = 0; col < 10; col++) {
    const sx = 328 + col * 36;
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = sachetColors[(col + row * 2) % sachetColors.length];
      ctx.fillRect(sx, 535 + row * 36, 26, 28);
      ctx.strokeStyle = 'rgba(27,20,18,0.6)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, 535 + row * 36, 26, 28);
    }
  }

  // Store wooden counter ledge
  ctx.fillStyle = '#9B6538';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(298, 695, 422, 28);
  ctx.strokeRect(298, 695, 422, 28);

  // Store signboard ("TINDAHAN")
  ctx.fillStyle = '#F6D365';
  ctx.fillRect(320, 378, 365, 86);
  ctx.strokeRect(320, 378, 365, 86);
  ctx.fillStyle = '#B91C1C';
  ctx.font = '800 36px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TINDAHAN NI TITA', 502, 422);

  // Striped green/orange store awning
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#15803D' : '#F97316';
    const ax = 285 + i * 54;
    ctx.beginPath();
    ctx.moveTo(ax, 466);
    ctx.lineTo(ax + 54, 466);
    ctx.lineTo(ax + 66, 526);
    ctx.lineTo(ax - 8, 526);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Swinging hanging bulb outside store
  const swing = Math.sin(t * 2.2) * 0.08;
  ctx.save();
  ctx.translate(225, 298);
  ctx.rotate(swing);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 96);
  ctx.stroke();

  const glow = ctx.createRadialGradient(0, 110, 6, 0, 110, 165);
  glow.addColorStop(0, 'rgba(255, 232, 130, 0.72)');
  glow.addColorStop(0.35, 'rgba(255, 200, 95, 0.25)');
  glow.addColorStop(1, 'rgba(255, 200, 95, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 110, 165, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF7C2';
  ctx.beginPath();
  ctx.arc(0, 108, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Dusty barrio street floor
  const floor = ctx.createLinearGradient(0, h * 0.61, 0, h);
  floor.addColorStop(0, '#8A7058');
  floor.addColorStop(0.45, '#6F5844');
  floor.addColorStop(1, '#4C3B2D');
  ctx.fillStyle = floor;
  ctx.fillRect(0, h * 0.61, w, h * 0.39);

  // Subtle ground edge line
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.61);
  ctx.lineTo(w, h * 0.61);
  ctx.stroke();

  // Scattered pebbles and bottle caps
  for (let i = 0; i < 18; i++) {
    const px = (i * 91 + 40) % (w - 40);
    const py = h * 0.66 + ((i * 53) % (h * 0.24));
    ctx.fillStyle = i % 3 === 0 ? '#D97706' : i % 3 === 1 ? '#CBD5E1' : '#574537';
    ctx.beginPath();
    ctx.ellipse(px, py, 8 + (i % 4) * 3, 4 + (i % 2) * 2, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red plastic soda crate on right
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(615, 760, 88, 72);
  ctx.strokeRect(615, 760, 88, 72);
  for (let b = 0; b < 3; b++) {
    ctx.fillStyle = '#78350F';
    ctx.fillRect(628 + b * 24, 724, 14, 38);
    ctx.strokeRect(628 + b * 24, 724, 14, 38);
  }
}

export function drawMangoGroveBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
): void {
  // Mystical twilight bamboo forest gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#1D1D3B');
  sky.addColorStop(0.5, '#3E3868');
  sky.addColorStop(1, '#5F6154');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.75);

  // Soft moonlight shaft behind tree
  const moonGlow = ctx.createRadialGradient(w * 0.62, h * 0.26, 20, w * 0.62, h * 0.26, 360);
  moonGlow.addColorStop(0, 'rgba(255, 240, 175, 0.42)');
  moonGlow.addColorStop(0.6, 'rgba(180, 210, 200, 0.14)');
  moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, w, h);

  // Distant bamboo stalks
  for (let i = 0; i < 12; i++) {
    const bx = 30 + i * 64 + Math.sin(i * 2.1) * 18;
    const bw = 16 + (i % 3) * 8;
    ctx.fillStyle = i % 2 === 0 ? '#3E4F3D' : '#2D3D30';
    ctx.fillRect(bx, 0, bw, h * 0.75);
    ctx.fillStyle = 'rgba(20, 30, 18, 0.45)';
    for (let j = 1; j < 7; j++) {
      ctx.fillRect(bx, j * 125, bw, 6);
    }
  }

  // Giant ancient mango tree trunk right & sweeping overhead branch
  ctx.fillStyle = '#523C2B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w + 20, 0);
  ctx.lineTo(w - 135, 0);
  ctx.quadraticCurveTo(w - 190, 310, w - 120, 560);
  ctx.lineTo(w - 175, h * 0.74);
  ctx.lineTo(w + 30, h * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal branch where Diwata hovers
  ctx.fillStyle = '#624834';
  ctx.beginPath();
  ctx.moveTo(w - 90, 520);
  ctx.quadraticCurveTo(w * 0.56, 465, -20, 515);
  ctx.lineTo(-20, 575);
  ctx.quadraticCurveTo(w * 0.56, 525, w - 70, 590);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hanging forest vines gently swaying
  ctx.strokeStyle = '#334E2E';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const vx = 75 + i * 95;
    const sway = Math.sin(t * 1.4 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(vx, 0);
    ctx.quadraticCurveTo(vx + sway, 220, vx + sway * 1.5, 420 + (i % 3) * 65);
    ctx.stroke();
  }

  // Forest clearing ground with leaf litter
  const ground = ctx.createLinearGradient(0, h * 0.72, 0, h);
  ground.addColorStop(0, '#4E3B28');
  ground.addColorStop(0.55, '#3E2D1E');
  ground.addColorStop(1, '#261B12');
  ctx.fillStyle = ground;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Scattered golden fallen leaves
  for (let i = 0; i < 24; i++) {
    const lx = ((i * 79) % (w - 40)) + 20;
    const ly = h * 0.75 + ((i * 47) % (h * 0.21));
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((i % 5) * 0.45);
    ctx.fillStyle = i % 2 === 0 ? '#A16207' : '#CA8A04';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating magical fireflies
  for (let i = 0; i < 18; i++) {
    const fx = ((i * 97 + Math.sin(t * 1.1 + i) * 35) % w + w) % w;
    const fy = (h * 0.16 + ((i * 63 - t * 22) % (h * 0.6) + h * 0.6) % (h * 0.6));
    const pulse = 0.45 + 0.55 * Math.sin(t * 3.8 + i * 2.1);
    const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 20);
    glow.addColorStop(0, `rgba(255, 248, 185, ${pulse})`);
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fx, fy, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawKitchenTwistBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
): void {
  // Bright fluorescent cream tiled Filipino house wall
  ctx.fillStyle = '#EFE9D8';
  ctx.fillRect(0, 0, w, h * 0.72);

  // Subtle tile grid lines
  ctx.strokeStyle = 'rgba(130, 120, 102, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 72) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h * 0.72);
    ctx.stroke();
  }
  for (let y = 0; y < h * 0.72; y += 72) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Decorative Filipino bathroom/kitchen floral tiles accent strip
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  for (let tx = 440; tx < 650; tx += 68) {
    for (let ty = 210; ty < 350; ty += 68) {
      ctx.fillStyle = '#E5DFD0';
      ctx.fillRect(tx, ty, 64, 64);
      ctx.strokeRect(tx, ty, 64, 64);
      ctx.fillStyle = '#6B8E9B';
      ctx.beginPath();
      ctx.arc(tx + 32, ty + 32, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Open wooden doorway on left (where Aling Nena catches Jose!)
  ctx.fillStyle = '#7C5332';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.fillRect(36, 260, 228, 660);
  ctx.strokeRect(36, 260, 228, 660);

  // Hallway behind doorway
  ctx.fillStyle = '#3B2F2A';
  ctx.fillRect(58, 282, 184, 638);
  ctx.fillStyle = '#D9B98B';
  ctx.fillRect(88, 380, 124, 540);
  ctx.strokeRect(88, 380, 124, 540);

  // Hanging wall mirror
  ctx.fillStyle = '#BCE0EE';
  ctx.fillRect(310, 250, 92, 180);
  ctx.strokeRect(310, 250, 92, 180);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(324, 290);
  ctx.lineTo(380, 265);
  ctx.moveTo(322, 330);
  ctx.lineTo(388, 295);
  ctx.stroke();

  // Blue plastic water drum on right
  ctx.fillStyle = '#2563EB';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.fillRect(625, 580, 120, 320);
  ctx.strokeRect(625, 580, 120, 320);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(625, 675, 120, 16);
  ctx.strokeRect(625, 675, 120, 16);

  // Hanging towel on wall bar
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(465, 520, 125, 14);
  ctx.strokeRect(465, 520, 125, 14);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(475, 534, 96, 120);
  ctx.strokeRect(475, 534, 96, 120);

  // Overhead fluorescent light bulb glow
  const flick = 0.92 + Math.sin(t * 24) * 0.05;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, 118);
  ctx.stroke();
  const light = ctx.createRadialGradient(w / 2, 132, 8, w / 2, 132, 260);
  light.addColorStop(0, `rgba(255, 255, 232, ${0.85 * flick})`);
  light.addColorStop(1, 'rgba(255, 255, 232, 0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(w / 2, 132, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(w / 2, 128, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Warm beige tiled floor
  ctx.fillStyle = '#C9B596';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.lineTo(w, h * 0.72);
  ctx.stroke();

  // Small yellow plastic tabo dipper
  ctx.fillStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(610, 945, 72, 58, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(570, 954, 42, 16);
  ctx.strokeRect(570, 954, 42, 16);
}

export function drawPunchlineBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
): void {
  const cx = w / 2;
  const cy = h * 0.44;
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, w, h);

  // Rotating bold comic sunburst stripes
  const rays = 16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.55);
  for (let i = 0; i < rays; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#FACC15';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const a1 = (i / rays) * Math.PI * 2;
    const a2 = ((i + 0.55) / rays) * Math.PI * 2;
    ctx.lineTo(Math.cos(a1) * 1100, Math.sin(a1) * 1100);
    ctx.lineTo(Math.cos(a2) * 1100, Math.sin(a2) * 1100);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Soft vignette frame
  const vig = ctx.createRadialGradient(cx, cy, 180, cx, cy, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(20,10,6,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}
