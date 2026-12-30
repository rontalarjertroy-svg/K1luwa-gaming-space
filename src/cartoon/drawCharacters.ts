const INK = '#1B1412';
const SKIN_HERO = '#B07246';
const SKIN_BUDDY_1 = '#A96D43';
const SKIN_BUDDY_2 = '#9E6139';
const SKIN_NENA = '#BA7E53';

export interface JoseDrawOptions {
  x: number;
  y: number;
  scale?: number;
  t: number;
  walkPhase?: number;
  speaking?: boolean;
  mood?: 'sleepy' | 'amazed' | 'laughing' | 'diving' | 'shocked';
  hasHairUpgrade?: boolean;
  hasShades?: boolean;
  hasGoldChain?: boolean;
  hasBowTie?: boolean;
  facing?: 1 | -1;
}

export function drawSariBuddies(ctx: CanvasRenderingContext2D, t: number): void {
  // Blue monoblock table
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;

  // Buddy 1 (left, white sando, waving laugh)
  ctx.save();
  ctx.translate(92, 745);
  const b1Bob = Math.sin(t * 4.5) * 4;
  ctx.translate(0, b1Bob);
  // Chair back
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(-52, -8, 96, 130);
  ctx.strokeRect(-52, -8, 96, 130);
  // Torso
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(-42, 4, 84, 108, 30);
  ctx.fill();
  ctx.stroke();
  // Head
  ctx.fillStyle = SKIN_BUDDY_1;
  ctx.beginPath();
  ctx.arc(0, -48, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cap/hair
  ctx.fillStyle = '#1E1B18';
  ctx.beginPath();
  ctx.arc(0, -64, 52, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Happy squinting eyes
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-18, -48, 9, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(18, -48, 9, Math.PI, 0);
  ctx.stroke();
  // Big laugh smile
  ctx.beginPath();
  ctx.arc(0, -34, 16, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Buddy 2 (middle-left, red beret cap, waving hand)
  ctx.save();
  ctx.translate(226, 756);
  const b2Bob = Math.cos(t * 5.1) * 4;
  ctx.translate(0, b2Bob);
  // Waving arm
  ctx.save();
  ctx.translate(34, 24);
  ctx.rotate(-0.9 + Math.sin(t * 8) * 0.25);
  ctx.fillStyle = SKIN_BUDDY_2;
  ctx.fillRect(-8, -78, 16, 82);
  ctx.strokeRect(-8, -78, 16, 82);
  ctx.restore();
  // Torso (brown tee)
  ctx.fillStyle = '#85583A';
  ctx.beginPath();
  ctx.roundRect(-38, 8, 76, 102, 26);
  ctx.fill();
  ctx.stroke();
  // Head
  ctx.fillStyle = SKIN_BUDDY_2;
  ctx.beginPath();
  ctx.arc(0, -42, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Red cap
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.ellipse(0, -82, 54, 18, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Eyes & goofy grin
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-14, -44, 8, 0, Math.PI * 2);
  ctx.arc(14, -44, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-12, -44, 4, 0, Math.PI * 2);
  ctx.arc(16, -44, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7F1D1D';
  ctx.beginPath();
  ctx.arc(0, -24, 14, 0, Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Blue plastic table + legs in front
  ctx.fillStyle = '#2563EB';
  ctx.fillRect(28, 818, 250, 26);
  ctx.strokeRect(28, 818, 250, 26);
  ctx.fillRect(48, 844, 18, 128);
  ctx.strokeRect(48, 844, 18, 128);
  ctx.fillRect(236, 844, 18, 128);
  ctx.strokeRect(236, 844, 18, 128);

  // Red soda bottles on table
  const bottleXs = [72, 110, 188, 224];
  for (const bx of bottleXs) {
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(bx, 768, 18, 50);
    ctx.strokeRect(bx, 768, 18, 50);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(bx + 2, 788, 14, 16);
  }
}

export function drawMangJose(ctx: CanvasRenderingContext2D, opts: JoseDrawOptions): void {
  const {
    x,
    y,
    scale = 1,
    t,
    walkPhase = 0,
    speaking = false,
    mood = 'sleepy',
    hasHairUpgrade = false,
    hasShades = false,
    hasGoldChain = false,
    hasBowTie = false,
    facing = 1,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // Diving horizontal pose for Scene 5 / Reality Twist
  if (mood === 'diving') {
    ctx.rotate(0.82);
  }

  // Soft bounce & sleepy sway
  const bobY =
    mood === 'laughing'
      ? Math.abs(Math.sin(t * 14)) * -18
      : mood === 'shocked'
        ? Math.sin(t * 36) * 4
        : Math.abs(Math.sin(walkPhase)) * -10;
  const sway = mood === 'sleepy' ? Math.sin(t * 2.8) * 0.08 : mood === 'laughing' ? Math.sin(t * 9) * 0.05 : 0;

  ctx.translate(0, bobY);
  ctx.rotate(sway);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ground shadow (skip when diving rotated)
  if (mood !== 'diving') {
    ctx.save();
    ctx.translate(0, -bobY);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 142, 68, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Legs (animated walk swing)
  const legSwing = Math.sin(walkPhase) * 0.42;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 24, 62);
    ctx.rotate(side * legSwing);
    ctx.fillStyle = SKIN_HERO;
    ctx.fillRect(-10, 0, 20, 68);
    ctx.strokeRect(-10, 0, 20, 68);
    // Slipper / bare foot
    ctx.fillStyle = side === -1 ? '#16A34A' : '#EAB308';
    ctx.beginPath();
    ctx.roundRect(-14, 62, 34, 15, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Arms
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 46, -12);
    const armAngle =
      mood === 'laughing'
        ? side * (-2.35 + Math.sin(t * 15) * 0.25)
        : mood === 'shocked'
          ? side * -1.8
          : mood === 'diving'
            ? -2.4
            : side * (0.28 + Math.sin(walkPhase + side) * 0.35);
    ctx.rotate(armAngle);
    ctx.fillStyle = SKIN_HERO;
    ctx.beginPath();
    ctx.roundRect(-9, 0, 18, 72, 9);
    ctx.fill();
    ctx.stroke();
    // Round cartoon hand
    ctx.beginPath();
    ctx.arc(0, 74, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Torso (white/cream sando tank top)
  ctx.fillStyle = '#FAF8F5';
  ctx.beginPath();
  ctx.roundRect(-48, -32, 96, 98, 28);
  ctx.fill();
  ctx.stroke();

  // Sando shoulder straps cutout detail
  ctx.fillStyle = SKIN_HERO;
  ctx.beginPath();
  ctx.arc(0, -30, 24, 0, Math.PI);
  ctx.fill();
  ctx.stroke();

  // Green pambahay shorts with white trim
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.roundRect(-48, 42, 96, 46, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-46, 42, 92, 9);
  ctx.strokeRect(-46, 42, 92, 9);

  // Upgrade: Tuxedo crimson bow tie
  if (hasBowTie) {
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-24, -36);
    ctx.lineTo(-24, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(24, -36);
    ctx.lineTo(24, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, -24, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Upgrade: Chunky shiny gold chain
  if (hasGoldChain) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, -28, 30, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 6, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.fillStyle = SKIN_HERO;
  ctx.beginPath();
  ctx.ellipse(0, -98, 72, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 72, -96, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rosy blush cheeks
  ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-42, -82, 16, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(42, -82, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair (normal short bowl cut vs GIANT artista pompadour!)
  ctx.fillStyle = '#231A16';
  if (hasHairUpgrade) {
    ctx.beginPath();
    ctx.moveTo(-76, -104);
    ctx.quadraticCurveTo(-96, -214, 10, -214);
    ctx.quadraticCurveTo(106, -212, 82, -118);
    ctx.quadraticCurveTo(64, -148, 22, -142);
    ctx.quadraticCurveTo(-22, -138, -76, -104);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glossy anime sheen on pompadour
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(-6, -162, 54, Math.PI * 1.12, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
  } else {
    ctx.beginPath();
    ctx.arc(0, -106, 72, Math.PI, 0);
    ctx.lineTo(72, -98);
    ctx.quadraticCurveTo(28, -132, -8, -124);
    ctx.quadraticCurveTo(-40, -132, -72, -98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Eyes / sunglasses
  if (hasShades) {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-56, -118, 48, 30, 8);
    ctx.roundRect(8, -118, 48, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-8, -112, 16, 8);
    // White glint lines
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-44, -96);
    ctx.lineTo(-26, -114);
    ctx.moveTo(20, -96);
    ctx.lineTo(38, -114);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
  } else {
    for (const side of [-1, 1]) {
      const ex = side * 24;
      const ey = -102;
      if (mood === 'laughing') {
        ctx.beginPath();
        ctx.arc(ex, ey + 6, 13, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        const ry = mood === 'sleepy' ? 11 : mood === 'shocked' ? 18 : 15;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 14, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Pupil
        ctx.fillStyle = INK;
        const px = mood === 'sleepy' ? side * -2 : 0;
        const py = mood === 'sleepy' ? 3 : 0;
        ctx.beginPath();
        ctx.arc(ex + px, ey + py, mood === 'shocked' ? 4.5 : 7, 0, Math.PI * 2);
        ctx.fill();
        // Heavy sleepy eyelids
        if (mood === 'sleepy') {
          ctx.fillStyle = SKIN_HERO;
          ctx.beginPath();
          ctx.arc(ex, ey, 14, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  // Eyebrows
  ctx.lineWidth = 5.5;
  const browLift = mood === 'shocked' ? -18 : mood === 'amazed' ? -12 : 0;
  ctx.beginPath();
  ctx.moveTo(-40, -124 + browLift);
  ctx.lineTo(-10, -128 + browLift);
  ctx.moveTo(10, -128 + browLift);
  ctx.lineTo(40, -124 + browLift);
  ctx.stroke();

  // Funny red round nose
  ctx.fillStyle = '#DC2626';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -84, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Classic mustache
  ctx.fillStyle = '#231A16';
  ctx.beginPath();
  ctx.ellipse(-15, -72, 16, 7, -0.18, 0, Math.PI * 2);
  ctx.ellipse(15, -72, 16, 7, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Animated mouth
  const talkOpen = speaking ? 8 + Math.abs(Math.sin(t * 18)) * 14 : 0;
  ctx.lineWidth = 4;
  if (mood === 'laughing') {
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.arc(0, -64, 24, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-18, -64, 36, 7);
  } else if (mood === 'shocked') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-24, -64, 48, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-24, -53);
    ctx.lineTo(24, -53);
    for (let tx = -12; tx <= 12; tx += 12) {
      ctx.moveTo(tx, -64);
      ctx.lineTo(tx, -42);
    }
    ctx.stroke();
  } else if (talkOpen > 2) {
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.ellipse(0, -56, 14, talkOpen * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -58, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Sweat drops when shocked
  if (mood === 'shocked') {
    ctx.fillStyle = '#7DD3FC';
    ctx.lineWidth = 2.5;
    const dropY = ((t * 48) % 24);
    ctx.beginPath();
    ctx.arc(-62, -135 + dropY, 7, 0, Math.PI * 2);
    ctx.arc(64, -125 + dropY * 0.7, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawDiwataSpirit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  scale = 1,
  cheering = false
): void {
  const floatY = Math.sin(t * 2.8) * 14;
  ctx.save();
  ctx.translate(x, y + floatY);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;

  // Rotating golden aura halo behind head
  const haloGlow = ctx.createRadialGradient(0, -76, 18, 0, -76, 138);
  haloGlow.addColorStop(0, 'rgba(255, 240, 150, 0.88)');
  haloGlow.addColorStop(0.55, 'rgba(250, 204, 21, 0.35)');
  haloGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = haloGlow;
  ctx.beginPath();
  ctx.arc(0, -76, 138, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, -76, 94, 0, Math.PI * 2);
  ctx.stroke();

  // Flowing lavender hair back
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillStyle = '#C4B5FD';
  ctx.beginPath();
  ctx.moveTo(-66, -78);
  ctx.quadraticCurveTo(-96, 20, -68, 92);
  ctx.lineTo(68, 92);
  ctx.quadraticCurveTo(96, 20, 66, -78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Leaf shell wings
  ctx.fillStyle = '#FEF3C7';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 66, -24, 30, 56, side * -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Arms
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 42, -16);
    const wave = cheering ? -2.2 + Math.sin(t * 10 + side) * 0.25 : side * (-1.1 + Math.sin(t * 3 + side) * 0.14);
    ctx.rotate(wave);
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.roundRect(-8, 0, 16, 62, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Mint sampaguita dress
  ctx.fillStyle = '#6EE7B7';
  ctx.beginPath();
  ctx.moveTo(-36, -24);
  ctx.lineTo(36, -24);
  ctx.lineTo(68, 108);
  ctx.lineTo(-68, 108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold belt & white flower hem
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(-44, 18, 88, 13);
  ctx.strokeRect(-44, 18, 88, 13);
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(i * 22, 92, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head + radiant glowing starburst face!
  ctx.fillStyle = '#FFFDF5';
  ctx.beginPath();
  ctx.arc(0, -76, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden crown
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(-42, -118);
  ctx.lineTo(-28, -152);
  ctx.lineTo(-10, -128);
  ctx.lineTo(0, -162);
  ctx.lineTo(10, -128);
  ctx.lineTo(28, -152);
  ctx.lineTo(42, -118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rotating starburst flare covering face (classic folklore mystique!)
  ctx.save();
  ctx.translate(0, -76);
  ctx.rotate(t * 0.6);
  ctx.fillStyle = '#FFF7C2';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(i % 2 === 0 ? 78 : 52, 0);
    ctx.lineTo(0, 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawAlingNena(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  speaking = false
): void {
  const shake = speaking ? Math.sin(t * 28) * 3 : 0;
  ctx.save();
  ctx.translate(x + shake, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 200, 74, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Purple floral daster dress
  ctx.fillStyle = '#6D28D9';
  ctx.beginPath();
  ctx.moveTo(-64, -22);
  ctx.lineTo(64, -22);
  ctx.lineTo(86, 174);
  ctx.lineTo(-86, 174);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Yellow floral polka pattern
  ctx.fillStyle = '#FACC15';
  for (let r = 0; r < 3; r++) {
    for (let c = -2; c <= 2; c++) {
      ctx.beginPath();
      ctx.arc(c * 28 + (r % 2) * 10, 28 + r * 48, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Feet
  ctx.fillStyle = SKIN_NENA;
  ctx.fillRect(-38, 174, 24, 26);
  ctx.strokeRect(-38, 174, 24, 26);
  ctx.fillRect(14, 174, 24, 26);
  ctx.strokeRect(14, 174, 24, 26);

  // Arms — right hand holding walis tambo broom raised!
  ctx.save();
  ctx.translate(64, 0);
  ctx.rotate(-0.45 + Math.sin(t * 14) * 0.16);
  ctx.fillStyle = SKIN_NENA;
  ctx.fillRect(-10, -8, 20, 76);
  ctx.strokeRect(-10, -8, 20, 76);
  // Walis broom stick & bristles
  ctx.fillStyle = '#92400E';
  ctx.fillRect(-6, -155, 12, 230);
  ctx.strokeRect(-6, -155, 12, 230);
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.moveTo(-28, -205);
  ctx.lineTo(28, -205);
  ctx.lineTo(14, -148);
  ctx.lineTo(-14, -148);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Left arm on hip
  ctx.fillStyle = SKIN_NENA;
  ctx.beginPath();
  ctx.moveTo(-64, 0);
  ctx.lineTo(-96, 48);
  ctx.lineTo(-64, 92);
  ctx.lineTo(-50, 78);
  ctx.lineTo(-74, 48);
  ctx.lineTo(-48, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Angry round head
  ctx.fillStyle = SKIN_NENA;
  ctx.beginPath();
  ctx.ellipse(0, -84, 70, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair bun + turquoise headband
  ctx.fillStyle = '#231A16';
  ctx.beginPath();
  ctx.arc(0, -146, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -96, 70, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#14B8A6';
  ctx.fillRect(-70, -112, 140, 18);
  ctx.strokeRect(-70, -112, 140, 18);

  // Fierce eyes & slanted angry eyebrows
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(side * 24, -84, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(side * 24, -84, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-46, -104);
  ctx.lineTo(-8, -90);
  ctx.moveTo(46, -104);
  ctx.lineTo(8, -90);
  ctx.stroke();

  // Shouting teeth mouth
  const mouthH = speaking ? 24 + Math.abs(Math.sin(t * 22)) * 10 : 22;
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-30, -64, 60, mouthH, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-30, -64 + mouthH / 2);
  ctx.lineTo(30, -64 + mouthH / 2);
  ctx.stroke();

  // Throbbing comic anger vein mark (💢)
  const pulse = 1 + Math.sin(t * 16) * 0.14;
  ctx.save();
  ctx.translate(64, -138);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-12, 4);
  ctx.moveTo(12, -12);
  ctx.lineTo(4, -4);
  ctx.lineTo(12, 4);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function drawGoldenSlippers(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Pedestal mossy stone ring
  ctx.fillStyle = '#78716C';
  ctx.beginPath();
  ctx.ellipse(0, 42, 118, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#A8A29E';
  ctx.beginPath();
  ctx.ellipse(0, 26, 98, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Radiant golden pool
  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 145);
  glow.addColorStop(0, 'rgba(255, 244, 150, 0.92)');
  glow.addColorStop(0.5, 'rgba(250, 204, 21, 0.38)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 145, 0, Math.PI * 2);
  ctx.fill();

  // Pair of gleaming hovering golden tsinelas!
  const hover = Math.sin(t * 3.4) * 8;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 34, -12 + hover);
    ctx.rotate(side * 0.2);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing ruby strap
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.lineTo(0, -24);
    ctx.lineTo(18, 12);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.restore();
  }

  ctx.restore();
}

export function drawOldBootsLaundry(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Big plastic wash basin overflowing with laundry
  ctx.fillStyle = '#14B8A6';
  ctx.beginPath();
  ctx.moveTo(-110, 0);
  ctx.lineTo(110, 0);
  ctx.lineTo(86, 86);
  ctx.lineTo(-86, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rim
  ctx.fillStyle = '#2DD4BF';
  ctx.beginPath();
  ctx.ellipse(0, 0, 114, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Messy colorful laundry mound
  const clothes = [
    { cx: -38, cy: -16, rx: 42, ry: 22, color: '#EC4899' },
    { cx: 34, cy: -18, rx: 44, ry: 24, color: '#60A5FA' },
    { cx: 0, cy: -24, rx: 38, ry: 20, color: '#FDE047' },
  ];
  for (const c of clothes) {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.ellipse(c.cx, c.cy, c.rx, c.ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Pair of soggy ugly green rubber cleaning boots sticking out!
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 28, -58);
    ctx.rotate(side * 0.28);
    ctx.fillStyle = '#3F6212';
    ctx.fillRect(-18, -32, 36, 68);
    ctx.strokeRect(-18, -32, 36, 68);
    ctx.beginPath();
    ctx.roundRect(-22, 22, 54, 24, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Funny stink wavy lines
  ctx.strokeStyle = 'rgba(101, 163, 13, 0.85)';
  ctx.lineWidth = 4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 42, -108);
    ctx.bezierCurveTo(i * 42 - 12, -126, i * 42 + 12, -142, i * 42, -162);
    ctx.stroke();
  }

  ctx.restore();
}
