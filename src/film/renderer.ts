import { FILM_ARTWORK } from './assets';
import {
  FILM_DURATION_SECONDS,
  getActiveJumpScare,
  isInDeadSilence,
} from './timeline';

export interface LoadedFilmImages {
  apartment: HTMLImageElement | null;
  hotelExterior: HTMLImageElement | null;
  hotelManager: HTMLImageElement | null;
  corridorGirl: HTMLImageElement | null;
  room309: HTMLImageElement | null;
  mirrorGhost: HTMLImageElement | null;
}

export const LOGICAL_WIDTH = 1920;
export const LOGICAL_HEIGHT = 1080;
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

function loadSingleImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function preloadFilmArtwork(): Promise<LoadedFilmImages> {
  const [
    apartment,
    hotelExterior,
    hotelManager,
    corridorGirl,
    room309,
    mirrorGhost,
  ] = await Promise.all([
    loadSingleImage(FILM_ARTWORK.apartment),
    loadSingleImage(FILM_ARTWORK.hotelExterior),
    loadSingleImage(FILM_ARTWORK.hotelManager),
    loadSingleImage(FILM_ARTWORK.corridorGirl),
    loadSingleImage(FILM_ARTWORK.room309),
    loadSingleImage(FILM_ARTWORK.mirrorGhost),
  ]);
  return {
    apartment,
    hotelExterior,
    hotelManager,
    corridorGirl,
    room309,
    mirrorGhost,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeInOut(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  zoom = 1,
  panX = 0,
  panY = 0,
  rotation = 0,
  fallbackColor = '#09090b'
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;
  ctx.save();
  ctx.translate(W / 2 + panX, H / 2 + panY);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.scale(zoom, zoom);

  if (img && img.naturalWidth > 0) {
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = W / H;
    let drawW = W;
    let drawH = H;
    if (imgAspect > canvasAspect) {
      drawW = H * imgAspect;
    } else {
      drawH = W / imgAspect;
    }
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  } else {
    const grad = ctx.createRadialGradient(0, 0, 80, 0, 0, W * 0.7);
    grad.addColorStop(0, '#18181b');
    grad.addColorStop(1, fallbackColor);
    ctx.fillStyle = grad;
    ctx.fillRect(-W / 2, -H / 2, W, H);
  }
  ctx.restore();
}

function drawRain(
  ctx: CanvasRenderingContext2D,
  t: number,
  density: number,
  slant: number,
  alpha: number,
  bounds?: { x: number; y: number; w: number; h: number }
): void {
  const bx = bounds ? bounds.x : 0;
  const by = bounds ? bounds.y : 0;
  const bw = bounds ? bounds.w : LOGICAL_WIDTH;
  const bh = bounds ? bounds.h : LOGICAL_HEIGHT;

  ctx.save();
  if (bounds) {
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();
  }
  ctx.strokeStyle = `rgba(186, 212, 240, ${alpha})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < density; i++) {
    const rx = pseudoRandom(i * 3.17);
    const ry = pseudoRandom(i * 7.91);
    const speed = 780 + pseudoRandom(i * 11.3) * 620;
    const len = 24 + pseudoRandom(i * 5.7) * 38;
    const y = by + ((ry * bh + t * speed) % (bh + 80)) - 40;
    const x = bx + ((rx * bw + (y - by) * slant) % (bw + 160)) - 80;
    ctx.moveTo(x, y);
    ctx.lineTo(x + len * slant, y + len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDustMotes(
  ctx: CanvasRenderingContext2D,
  t: number,
  count: number,
  color = 'rgba(220,225,235,0.28)'
): void {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x0 = pseudoRandom(i * 19.1) * LOGICAL_WIDTH;
    const y0 = pseudoRandom(i * 23.7) * LOGICAL_HEIGHT;
    const r = 1.2 + pseudoRandom(i * 31.3) * 2.8;
    const x = (x0 + Math.sin(t * 0.45 + i) * 36 + t * 8) % LOGICAL_WIDTH;
    const y = (y0 + Math.cos(t * 0.35 + i * 1.4) * 24 - t * 6 + LOGICAL_HEIGHT) % LOGICAL_HEIGHT;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette(
  ctx: CanvasRenderingContext2D,
  strength = 0.78,
  tint = 'rgba(0,0,0,'
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;
  const grad = ctx.createRadialGradient(
    W / 2,
    H / 2,
    H * 0.25,
    W / 2,
    H / 2,
    W * 0.68
  );
  grad.addColorStop(0, `${tint}0)`);
  grad.addColorStop(0.65, `${tint}${strength * 0.4})`);
  grad.addColorStop(1, `${tint}${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

function drawFilmGrainAndBars(
  ctx: CanvasRenderingContext2D,
  t: number,
  grainAlpha = 0.055
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;
  ctx.save();
  // Subtle animated scanlines / film specks (lightweight for 60fps CPU rendering)
  const frameSeed = Math.floor(t * 24);
  ctx.fillStyle = `rgba(255,255,255,${grainAlpha})`;
  for (let i = 0; i < 65; i++) {
    const gx = pseudoRandom(frameSeed * 13 + i * 17.3) * W;
    const gy = pseudoRandom(frameSeed * 29 + i * 23.1) * H;
    const gw = 1.5 + pseudoRandom(i * 4.1) * 2.5;
    ctx.fillRect(gx, gy, gw, gw);
  }
  if (pseudoRandom(frameSeed * 7.7) > 0.78) {
    const sx = pseudoRandom(frameSeed * 3.3) * W;
    ctx.strokeStyle = `rgba(255,255,255,${grainAlpha * 0.9})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + (pseudoRandom(frameSeed) - 0.5) * 8, H);
    ctx.stroke();
  }
  // Subtle anamorphic cinema letterbox framing
  ctx.fillStyle = '#030304';
  ctx.fillRect(0, 0, W, 42);
  ctx.fillRect(0, H - 42, W, 42);
  ctx.restore();
}

function drawHandprint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  alpha: number,
  dripProgress: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#09070a';

  // Palm
  ctx.beginPath();
  ctx.ellipse(0, 12, 28, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Five unnaturally elongated fingers
  const fingers = [
    { x: -30, y: 12, ang: -0.68, len: 38, w: 7 },
    { x: -20, y: -16, ang: -0.22, len: 56, w: 6.5 },
    { x: -3, y: -22, ang: -0.02, len: 64, w: 6.5 },
    { x: 14, y: -18, ang: 0.16, len: 58, w: 6.5 },
    { x: 27, y: -6, ang: 0.36, len: 46, w: 5.5 },
  ];
  for (const f of fingers) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.ang);
    ctx.beginPath();
    ctx.roundRect(-f.w / 2, -f.len, f.w, f.len + 6, 4);
    ctx.fill();
    ctx.restore();
  }

  // Wet ink drips running downward
  if (dripProgress > 0) {
    ctx.fillRect(-10, 42, 3.5, 48 * dripProgress);
    ctx.fillRect(8, 38, 2.8, 65 * dripProgress);
    ctx.fillRect(-22, 32, 2.2, 34 * dripProgress);
  }
  ctx.restore();
}

function drawFireFlames(
  ctx: CanvasRenderingContext2D,
  t: number,
  intensity: number
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const baseGrad = ctx.createLinearGradient(0, H, 0, H * 0.2);
  baseGrad.addColorStop(0, `rgba(255, 92, 18, ${0.75 * intensity})`);
  baseGrad.addColorStop(0.45, `rgba(214, 38, 12, ${0.42 * intensity})`);
  baseGrad.addColorStop(1, 'rgba(120, 12, 0, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 24; i++) {
    const fx = (i / 23) * W + Math.sin(t * 6 + i * 2.1) * 35;
    const fh = (240 + pseudoRandom(i * 9.3) * 340) * intensity * (0.8 + 0.25 * Math.sin(t * 11 + i));
    const fw = 95 + pseudoRandom(i * 4.7) * 90;
    const g = ctx.createRadialGradient(fx, H - fh * 0.25, 10, fx, H - fh * 0.4, fh);
    g.addColorStop(0, `rgba(255, 224, 130, ${0.65 * intensity})`);
    g.addColorStop(0.35, `rgba(255, 95, 20, ${0.45 * intensity})`);
    g.addColorStop(1, 'rgba(180, 20, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(fx, H - fh * 0.3, fw, fh * 0.7, Math.sin(t * 5 + i) * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising glowing embers
  for (let i = 0; i < 55; i++) {
    const ex = (pseudoRandom(i * 14.3) * W + Math.sin(t * 2.4 + i) * 90 + W) % W;
    const ey = H - ((t * (160 + pseudoRandom(i * 6.7) * 240) + pseudoRandom(i * 3.1) * H) % (H + 60));
    const er = 2 + pseudoRandom(i * 8.9) * 3.5;
    ctx.fillStyle = `rgba(255, 195, 95, ${0.85 * intensity})`;
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGhostSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  headTilt = 0,
  mouthOpen = 0,
  glowEyes = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Tattered soiled white nightdress body
  const sway = Math.sin(t * 2.2) * 4;
  ctx.fillStyle = '#c8cdd4';
  ctx.beginPath();
  ctx.moveTo(-26, -42);
  ctx.lineTo(26, -42);
  ctx.lineTo(44 + sway, 132);
  ctx.lineTo(18 + sway, 122);
  ctx.lineTo(4 + sway, 138);
  ctx.lineTo(-14 + sway, 124);
  ctx.lineTo(-42 + sway, 135);
  ctx.closePath();
  ctx.fill();

  // Shading on dress folds
  ctx.fillStyle = 'rgba(18, 22, 28, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-12, -38);
  ctx.lineTo(6, -38);
  ctx.lineTo(18 + sway, 130);
  ctx.lineTo(-22 + sway, 130);
  ctx.closePath();
  ctx.fill();

  // Unnaturally long pale arms & skeletal clawed fingers
  ctx.strokeStyle = '#d7dce3';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-25, -34);
  ctx.lineTo(-42, 46);
  ctx.lineTo(-47, 108);
  ctx.moveTo(25, -34);
  ctx.lineTo(42, 46);
  ctx.lineTo(47, 108);
  ctx.stroke();

  // Long thin clawed fingers
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    const bx = side * 47;
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(bx, 106);
      ctx.lineTo(bx + f * 3.8 + side * 2, 132 + Math.abs(f) * 2);
      ctx.stroke();
    }
  }

  // Head + unnatural neck tilt
  ctx.save();
  ctx.translate(0, -56);
  ctx.rotate(headTilt);

  // Pale face oval
  ctx.fillStyle = '#d2d8de';
  ctx.beginPath();
  ctx.ellipse(0, -16, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hollow sunken eyes
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.ellipse(-8, -18, 5.5, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(8, -18, 5.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (glowEyes) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-8, -18, 1.8, 0, Math.PI * 2);
    ctx.arc(8, -18, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Unnaturally stretched dark mouth when lunging/smiling
  if (mouthOpen > 0.05) {
    ctx.fillStyle = '#070305';
    ctx.beginPath();
    ctx.ellipse(0, 1 + mouthOpen * 8, 9 + mouthOpen * 7, 3 + mouthOpen * 19, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Long messy tangled black hair hanging over face & shoulders
  ctx.fillStyle = '#070709';
  ctx.beginPath();
  ctx.moveTo(-26, -34);
  ctx.quadraticCurveTo(0, -56, 26, -34);
  ctx.lineTo(35, 36);
  ctx.lineTo(19, 14);
  ctx.lineTo(15, -24);
  ctx.lineTo(7, 22);
  ctx.lineTo(2, -22);
  ctx.lineTo(-9, 18);
  ctx.lineTo(-14, -24);
  ctx.lineTo(-22, 28);
  ctx.lineTo(-34, 34);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// SCENE 1 (00:00 - 00:50): THE MYSTERIOUS CALL
// ============================================================================
function renderScene1(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;

  // 00:00 - 00:08.2: Pitch black screen with eerie female whisper & subtle crimson dread pulse
  if (t < 8.2) {
    ctx.fillStyle = '#020203';
    ctx.fillRect(0, 0, W, H);
    const pulse = 0.06 + 0.05 * Math.sin(t * 2.8);
    const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 540);
    g.addColorStop(0, `rgba(145, 18, 32, ${pulse})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    drawDustMotes(ctx, t, 28, 'rgba(200,210,225,0.12)');
    return;
  }

  // 00:08.2 - 00:50: Arjun waking up in rain-drenched apartment at 2:17 AM
  const localT = t - 8.2;
  const isScreaming = t >= 32.2 && t <= 36.2;
  const shakeX = isScreaming
    ? (pseudoRandom(Math.floor(t * 60) * 3.1) - 0.5) * 34
    : Math.sin(t * 0.9) * 5;
  const shakeY = isScreaming
    ? (pseudoRandom(Math.floor(t * 60) * 7.3) - 0.5) * 26
    : Math.cos(t * 0.7) * 4;

  // Camera choreography: snap-in on phone ring, slow push toward Arjun, then slow pull-out during narrator
  let zoom = 1.04;
  let panX = 0;
  let panY = 0;
  if (t < 15.5) {
    zoom = lerp(1.16, 1.05, easeInOut((t - 8.2) / 7.3));
  } else if (t < 32.2) {
    zoom = lerp(1.05, 1.24, easeInOut((t - 15.5) / 16.7));
    panX = lerp(0, -110, easeInOut((t - 15.5) / 16.7));
    panY = lerp(0, -35, easeInOut((t - 15.5) / 16.7));
  } else if (t < 36.5) {
    zoom = 1.38;
    panX = -190;
    panY = -45;
  } else {
    zoom = lerp(1.26, 1.03, easeInOut((t - 36.5) / 13.5));
    panX = lerp(-120, 0, easeInOut((t - 36.5) / 13.5));
  }

  drawCoverImage(ctx, images.apartment, zoom, panX + shakeX, panY + shakeY);

  // Cold blue smartphone pulsing light on Arjun
  const phoneGlow = 0.14 + 0.08 * Math.sin(t * 6.5);
  const pg = ctx.createRadialGradient(W * 0.62, H * 0.64, 15, W * 0.62, H * 0.58, 420);
  pg.addColorStop(0, `rgba(140, 210, 255, ${phoneGlow})`);
  pg.addColorStop(1, 'rgba(30, 80, 140, 0)');
  ctx.fillStyle = pg;
  ctx.fillRect(0, 0, W, H);

  // Rain streaking outside the apartment window
  drawRain(ctx, t, 140, -0.14, 0.34, { x: W * 0.25, y: 40, w: W * 0.38, h: H * 0.52 });

  // Periodic lightning flash outside
  if ((t > 12.2 && t < 12.42) || (t > 27.4 && t < 27.58) || (t > 43.1 && t < 43.3)) {
    ctx.fillStyle = 'rgba(215, 232, 255, 0.32)';
    ctx.fillRect(0, 0, W, H);
  }

  // Glowing bedside digital alarm clock showing 02:17 AM
  if (t < 36) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 6, 9, 0.85)';
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(110, H - 270, 200, 74, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = '600 40px "JetBrains Mono", monospace';
    const colon = Math.floor(t * 2) % 2 === 0 ? ':' : ' ';
    ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.fillText(`02${colon}17`, 144, H - 218);
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`02${colon}17`, 144, H - 218);
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(248, 113, 113, 0.8)';
    ctx.fillText('AM', 268, H - 220);
    ctx.restore();
  }

  // Diegetic voice message phone screen inset (14.5s - 34.5s)
  if (t >= 14.5 && t <= 35.0) {
    const appear = clamp01((t - 14.5) / 0.8);
    const fadeOut = t > 33.8 ? clamp01((35.0 - t) / 1.2) : 1;
    ctx.save();
    ctx.globalAlpha = appear * fadeOut;
    const px = 116;
    const py = 128;
    const pw = 365;
    const ph = 204;

    ctx.fillStyle = 'rgba(8, 12, 20, 0.9)';
    ctx.strokeStyle = isScreaming ? 'rgba(239, 68, 68, 0.9)' : 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isScreaming ? '#f87171' : '#93c5fd';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(isScreaming ? 'SIGNAL DISTORTION // REC' : 'VOICE MESSAGE · 02:17 AM', px + 22, py + 38);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CHHOTI (SISTER)', px + 22, py + 72);

    ctx.fillStyle = 'rgba(244, 244, 245, 0.58)';
    ctx.font = '400 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Unknown Number · Last Active 7 Years Ago', px + 22, py + 96);

    // Animated voice waveform bars
    const barCount = 30;
    for (let i = 0; i < barCount; i++) {
      const wave = isScreaming
        ? 0.65 + 0.35 * pseudoRandom(Math.floor(t * 40) + i * 3.7)
        : 0.2 + 0.72 * Math.abs(Math.sin(t * 7.5 + i * 0.55) * Math.cos(t * 3.1 + i * 0.25));
      const bh = 8 + wave * 54;
      ctx.fillStyle = isScreaming ? '#ef4444' : '#38bdf8';
      ctx.fillRect(px + 22 + i * 10.6, py + 150 - bh / 2, 6, bh);
    }
    ctx.restore();
  }

  // Scream flash & distortion burst
  if (isScreaming) {
    const flash = pseudoRandom(Math.floor(t * 48));
    if (flash > 0.58) {
      ctx.fillStyle = `rgba(220, 24, 38, ${0.28 + flash * 0.2})`;
      ctx.fillRect(0, 0, W, H);
    }
    // Horizontal tear bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let i = 0; i < 6; i++) {
      const y = pseudoRandom(Math.floor(t * 30) + i * 11) * H;
      ctx.fillRect(0, y, W, 6 + pseudoRandom(i) * 18);
    }
  }

  // Initial wake-up ring flash
  if (localT < 0.7) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - localT / 0.7) * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Smooth fade to black at end of Scene 1 (48.8 - 50s)
  if (t > 48.6) {
    ctx.fillStyle = `rgba(0, 0, 0, ${clamp01((t - 48.6) / 1.4)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ============================================================================
// SCENE 2 (00:50 - 01:40): THE ABANDONED HOTEL
// ============================================================================
function renderScene2(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;

  // 50 - 61.5s: Arjun driving through isolated forest road in heavy rain
  if (t < 61.5) {
    const lt = t - 50;
    // Night stormy sky
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.58);
    sky.addColorStop(0, '#04070e');
    sky.addColorStop(1, '#101824');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Lightning crack at 55.2s and 59.5s
    const bolt = (t > 55.1 && t < 55.35) || (t > 59.4 && t < 59.65);
    if (bolt) {
      ctx.fillStyle = 'rgba(195, 222, 255, 0.35)';
      ctx.fillRect(0, 0, W, H * 0.62);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W * 0.62, 0);
      ctx.lineTo(W * 0.58, 160);
      ctx.lineTo(W * 0.63, 270);
      ctx.lineTo(W * 0.55, 430);
      ctx.stroke();
    }

    // Passing dark forest tree silhouettes on both sides
    const roadHorizonY = H * 0.52;
    ctx.fillStyle = '#05080d';
    ctx.fillRect(0, roadHorizonY, W, H - roadHorizonY);

    for (let side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const z = ((i / 9 + lt * 0.32) % 1);
        const depth = Math.pow(z, 2.2);
        const tx = W / 2 + side * (110 + depth * 920);
        const th = 90 + depth * 560;
        const tw = 22 + depth * 120;
        ctx.fillStyle = `rgba(5, 8, 12, ${0.45 + depth * 0.55})`;
        ctx.beginPath();
        ctx.moveTo(tx, roadHorizonY - th * 0.72);
        ctx.lineTo(tx - tw, roadHorizonY + th * 0.25);
        ctx.lineTo(tx + tw, roadHorizonY + th * 0.25);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Wet asphalt highway & rushing center road dashes
    ctx.fillStyle = '#0a0d13';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 58, roadHorizonY);
    ctx.lineTo(W / 2 + 58, roadHorizonY);
    ctx.lineTo(W * 0.88, H);
    ctx.lineTo(W * 0.12, H);
    ctx.closePath();
    ctx.fill();

    // Headlight cones slicing through mist
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beam = ctx.createRadialGradient(W / 2, H * 0.92, 40, W / 2, roadHorizonY + 40, 720);
    beam.addColorStop(0, 'rgba(240, 234, 200, 0.36)');
    beam.addColorStop(0.55, 'rgba(180, 202, 225, 0.14)');
    beam.addColorStop(1, 'rgba(100, 130, 170, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(W * 0.22, H);
    ctx.lineTo(W * 0.42, roadHorizonY - 20);
    ctx.lineTo(W * 0.58, roadHorizonY - 20);
    ctx.lineTo(W * 0.78, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Center dashed lane lines rushing toward car
    ctx.fillStyle = 'rgba(226, 214, 172, 0.45)';
    for (let i = 0; i < 8; i++) {
      const z = (i / 8 + lt * 0.85) % 1;
      const d = Math.pow(z, 2.5);
      const y = roadHorizonY + d * (H - roadHorizonY);
      const h = 8 + d * 72;
      const w = 3 + d * 16;
      ctx.fillRect(W / 2 - w / 2, y, w, h);
    }

    // Heavy diagonal rain across windshield
    drawRain(ctx, t, 320, -0.22, 0.42);

    // Sweeping windshield wipers
    const wiperAngle = Math.sin(t * 4.4) * 0.72 - 0.15;
    ctx.save();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    for (const pivotX of [W * 0.36, W * 0.68]) {
      ctx.beginPath();
      ctx.moveTo(pivotX, H - 110);
      ctx.lineTo(
        pivotX + Math.sin(wiperAngle) * 460,
        H - 110 - Math.cos(wiperAngle) * 460
      );
      ctx.stroke();
    }
    ctx.restore();

    // Car interior dashboard & steering wheel silhouette
    ctx.fillStyle = '#050507';
    ctx.beginPath();
    ctx.moveTo(0, H - 155);
    ctx.quadraticCurveTo(W * 0.35, H - 210, W * 0.5, H - 175);
    ctx.quadraticCurveTo(W * 0.72, H - 140, W, H - 165);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Steering wheel rim + amber dashboard dial glow
    ctx.strokeStyle = '#121318';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(W * 0.3, H - 65, 195, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();

    ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('02:48 AM · 92 KM/H', W * 0.22, H - 105);

    if (lt < 1.0) {
      ctx.fillStyle = `rgba(0,0,0,${1 - lt})`;
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }

  // 61.5 - 72.5s: Abandoned ROYAL CROWN HOTEL exterior with flickering neon signboard
  if (t < 72.5) {
    const lt = t - 61.5;
    const zoom = lerp(1.02, 1.15, easeInOut(lt / 11));
    drawCoverImage(ctx, images.hotelExterior, zoom, 0, lerp(14, -22, lt / 11));

    // Cover generated rooftop signboard region cleanly with weathered dark steel signboard reading "ROYAL CROWN HOTEL"
    ctx.save();
    const signX = W * 0.51;
    const signY = H * 0.11;
    ctx.translate(signX, signY);
    ctx.rotate(-0.12);

    ctx.fillStyle = '#090b10';
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-22, -26, 560, 152, 6);
    ctx.fill();
    ctx.stroke();

    // Flickering neon sign logic
    const flicker = pseudoRandom(Math.floor(t * 26)) > 0.16 ? 1 : 0.22;
    const brokenLetterFlicker = pseudoRandom(Math.floor(t * 17) + 9) > 0.45 ? 1 : 0.12;

    // Fast crimson neon halo behind signboard (zero CPU shadowBlur)
    const signGlow = ctx.createRadialGradient(255, 50, 20, 255, 50, 340);
    signGlow.addColorStop(0, `rgba(239, 32, 48, ${0.34 * flicker})`);
    signGlow.addColorStop(1, 'rgba(239, 32, 48, 0)');
    ctx.fillStyle = signGlow;
    ctx.fillRect(-90, -90, 700, 310);

    ctx.font = '700 44px "Cinzel", serif';
    ctx.textBaseline = 'middle';
    const text1 = 'ROYAL CROWN';
    let curX = 22;
    for (let i = 0; i < text1.length; i++) {
      const ch = text1[i];
      const on = ch === 'C' || ch === 'W' ? brokenLetterFlicker : flicker;
      ctx.lineWidth = 6;
      ctx.strokeStyle = `rgba(220, 26, 38, ${on * 0.35})`;
      ctx.strokeText(ch, curX, 26);
      ctx.fillStyle = `rgba(254, 92, 102, ${0.28 + on * 0.72})`;
      ctx.fillText(ch, curX, 26);
      curX += ctx.measureText(ch).width + 3;
    }

    ctx.font = '700 34px "Cinzel", serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = `rgba(220, 26, 38, ${flicker * 0.35})`;
    ctx.strokeText('H O T E L', 142, 86);
    ctx.fillStyle = `rgba(254, 110, 118, ${0.3 + flicker * 0.7})`;
    ctx.fillText('H O T E L', 142, 86);
    ctx.restore();

    // Torrential rain & lightning strike
    drawRain(ctx, t, 360, -0.16, 0.42);
    if ((t > 62.5 && t < 62.75) || (t > 68.4 && t < 68.62)) {
      ctx.fillStyle = 'rgba(210, 230, 255, 0.44)';
      ctx.fillRect(0, 0, W, H);
    }

    // Rolling ground mist
    const mist = ctx.createLinearGradient(0, H * 0.72, 0, H);
    mist.addColorStop(0, 'rgba(18, 24, 34, 0)');
    mist.addColorStop(1, 'rgba(12, 16, 22, 0.85)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    return;
  }

  // 72.5 - 100s: Reception desk with the creepy Old Hotel Manager
  const lt = t - 72.5;
  const grabActive = t >= 91.2;
  const grabProgress = clamp01((t - 91.2) / 0.35);

  const zoom = grabActive
    ? lerp(1.16, 1.32, easeInOut((t - 91.2) / 8.8))
    : lerp(1.03, 1.16, easeInOut(lt / 18.7));
  const panY = t >= 79.5 ? lerp(0, -28, clamp01((t - 79.5) / 2.5)) : 0;
  const microShakeX = grabActive && t < 92.2 ? (pseudoRandom(Math.floor(t * 50)) - 0.5) * 26 : 0;
  const microShakeY = grabActive && t < 92.2 ? (pseudoRandom(Math.floor(t * 50) + 5) - 0.5) * 20 : 0;

  drawCoverImage(ctx, images.hotelManager, zoom, microShakeX, panY + microShakeY);

  // Flickering amber desk lamp warmth
  const lampFlicker = pseudoRandom(Math.floor(t * 14)) > 0.1 ? 1 : 0.42;
  ctx.fillStyle = `rgba(0, 0, 0, ${(1 - lampFlicker) * 0.35})`;
  ctx.fillRect(0, 0, W, H);

  // Subtle chilling eye glint when manager slowly looks up (80s+)
  if (t >= 80.0) {
    const glint = 0.3 + 0.3 * Math.sin(t * 3.2);
    ctx.save();
    ctx.fillStyle = `rgba(255, 244, 214, ${glint})`;
    ctx.beginPath();
    ctx.arc(W * 0.478, H * 0.315 - (zoom - 1) * 90, 3.2, 0, Math.PI * 2);
    ctx.arc(W * 0.532, H * 0.315 - (zoom - 1) * 90, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Manager's skeletal pale hand suddenly grabbing Arjun's wrist in foreground (91.2 - 100s)
  if (grabActive) {
    ctx.save();
    const slideY = lerp(240, 0, easeInOut(grabProgress));
    ctx.translate(W * 0.5, H - 70 + slideY);

    // Arjun's jacket sleeve/wrist entering from bottom-left
    ctx.fillStyle = '#181a20';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-290, -45, 250, 90, 18);
    ctx.fill();
    ctx.stroke();

    // Pale wrist skin
    ctx.fillStyle = '#c9a38b';
    ctx.fillRect(-52, -32, 85, 64);

    // Manager's bony gnarled hand clamping down hard over Arjun's wrist
    ctx.fillStyle = '#c8bfb5';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3.5;
    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.roundRect(-45 + f * 26, -54, 21, 96, 10);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDustMotes(ctx, t, 45, 'rgba(245, 215, 165, 0.25)');
  if (t > 98.8) {
    ctx.fillStyle = `rgba(0,0,0,${clamp01((t - 98.8) / 1.2)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ============================================================================
// SCENE 3 (01:40 - 02:35): THE CORRIDOR + JUMP SCARE #1
// ============================================================================
function renderScene3(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;

  // 100 - 114.5s: Walking down dark corridor past doors 301, 302, 303, 304...
  if (t < 114.5) {
    const lt = t - 100;
    const stepBob = Math.abs(Math.sin(t * 4.4)) * 14;
    ctx.fillStyle = '#060708';
    ctx.fillRect(0, 0, W, H);

    // Vanishing point perspective corridor
    const vx = W / 2;
    const vy = H * 0.48 + stepBob * 0.5;

    // Ceiling & walls
    ctx.fillStyle = '#121516';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(vx - 110, vy - 130);
    ctx.lineTo(vx - 110, vy + 150);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W, 0);
    ctx.lineTo(vx + 110, vy - 130);
    ctx.lineTo(vx + 110, vy + 150);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Frayed crimson corridor carpet
    const floorGrad = ctx.createLinearGradient(0, vy + 150, 0, H);
    floorGrad.addColorStop(0, '#14080a');
    floorGrad.addColorStop(1, '#3b1016');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(vx - 110, vy + 150);
    ctx.lineTo(vx + 110, vy + 150);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Moving numbered hotel doors 301, 302, 303, 304, 305, 306
    for (let i = 0; i < 6; i++) {
      const z = (i / 6 + lt * 0.14) % 1;
      const d = Math.pow(z, 2.0);
      const roomLeft = 301 + ((Math.floor(lt * 0.8) + i * 2) % 6);
      const roomRight = roomLeft + 1;

      for (const side of [-1, 1]) {
        const doorX = vx + side * (125 + d * 780);
        const doorW = 36 + d * 190;
        const doorH = 140 + d * 520;
        const doorY = vy + 145 + d * 365 - doorH;

        ctx.fillStyle = '#1d1612';
        ctx.strokeStyle = '#090706';
        ctx.lineWidth = 3;
        ctx.fillRect(doorX - doorW / 2, doorY, doorW, doorH);
        ctx.strokeRect(doorX - doorW / 2, doorY, doorW, doorH);

        // Brass room number plate
        if (d > 0.14) {
          ctx.fillStyle = '#b48a46';
          const plateW = doorW * 0.44;
          const plateH = doorH * 0.08;
          ctx.fillRect(doorX - plateW / 2, doorY + doorH * 0.22, plateW, plateH);
          ctx.fillStyle = '#140f0a';
          ctx.font = `700 ${Math.max(10, Math.floor(plateH * 0.72))}px "Cinzel", serif`;
          ctx.textAlign = 'center';
          ctx.fillText(
            String(side === -1 ? roomLeft : roomRight),
            doorX,
            doorY + doorH * 0.22 + plateH * 0.76
          );
          ctx.textAlign = 'left';
        }
      }

      // Dim flickering overhead ceiling bulbs
      const bulbY = vy - 125 - d * 380;
      const bulbOn = pseudoRandom(Math.floor(t * 16) + i * 7) > 0.15;
      if (bulbOn) {
        const glow = ctx.createRadialGradient(vx, bulbY, 4, vx, bulbY, 90 + d * 180);
        glow.addColorStop(0, 'rgba(255, 232, 180, 0.55)');
        glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawDustMotes(ctx, t, 40);
    return;
  }

  // 114.5 - 122s: Every light shuts off sequentially into pitch dark + eerie girl's laughter
  if (t < 122.0) {
    const lt = t - 114.5;
    ctx.fillStyle = '#020203';
    ctx.fillRect(0, 0, W, H);
    // Cascading sparking pops during first 2.5s
    if (lt < 2.6 && pseudoRandom(Math.floor(t * 28)) > 0.55) {
      drawCoverImage(ctx, images.corridorGirl, 1.04);
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.fillRect(0, 0, W, H);
    }
    // Haunting ghostly distortion rings when child laughter echoes (118 - 122s)
    if (t >= 118.0) {
      const ringT = (t - 118.0) % 1.4;
      ctx.strokeStyle = `rgba(220, 38, 38, ${(1 - ringT / 1.4) * 0.22})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.48, 40 + ringT * 360, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }

  // 122 - 136s: Flashlight sweeps corridor, reveals The Girl standing motionless + Dead Silence (133-136s)
  if (t < 136.0) {
    const lt = t - 122.0;
    const inSilence = isInDeadSilence(t);
    const zoom = lerp(1.03, 1.32, easeInOut(lt / 14));
    drawCoverImage(ctx, images.corridorGirl, zoom, 0, lerp(0, -25, lt / 14));

    // Shaky handheld flashlight mask
    const aimX = W / 2 + Math.sin(t * 2.1) * (inSilence ? 12 : 95);
    const aimY = H * 0.48 + Math.cos(t * 1.7) * (inSilence ? 8 : 55);
    const flickerOff = inSilence && t > 135.25;

    ctx.save();
    const mask = ctx.createRadialGradient(aimX, aimY, 80, aimX, aimY, flickerOff ? 10 : 470);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.55, 'rgba(0,0,0,0.52)');
    mask.addColorStop(1, 'rgba(0,0,0,0.97)');
    ctx.fillStyle = flickerOff ? '#010102' : mask;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    if (!flickerOff) {
      drawDustMotes(ctx, t, 55, 'rgba(235, 245, 255, 0.32)');
    }
    return;
  }

  // 136 - 140.5s: JUMP SCARE #1 (CORRIDOR DISTORTED LUNGE — mouth unnaturally wide open)
  if (t < 140.5) {
    const st = t - 136.0;
    const shakeX = (pseudoRandom(Math.floor(t * 60) * 5.3) - 0.5) * 84;
    const shakeY = (pseudoRandom(Math.floor(t * 60) * 9.7) - 0.5) * 68;
    const lungeZoom = lerp(1.55, 2.35, clamp01(st / 0.28));

    // Base ghost portrait pushed violently into lens
    drawCoverImage(ctx, images.mirrorGhost, lungeZoom, shakeX, shakeY + 45);

    // Unnaturally wide unhinged black screaming jaw & bloodshot dilated eyes overlay
    ctx.save();
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);

    // Distorted stretched wide gaping black mouth
    const jawStretch = 1 + 0.2 * Math.sin(t * 44);
    ctx.fillStyle = '#040102';
    ctx.beginPath();
    ctx.ellipse(0, 175, 118, 172 * jawStretch, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged inner teeth shimmer
    ctx.strokeStyle = 'rgba(220, 210, 200, 0.55)';
    ctx.lineWidth = 4;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 19, 34);
      ctx.lineTo(i * 17, 72);
      ctx.stroke();
    }

    // Hyper-dilated pinpoint horror pupils + crimson veins
    for (const ex of [-135, 135]) {
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.82)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, -68, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#020203';
      ctx.beginPath();
      ctx.arc(ex + (pseudoRandom(Math.floor(t * 50)) - 0.5) * 14, -68, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, -68, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // High-contrast strobe horror flashes
    if (st < 1.2 && Math.floor(t * 32) % 2 === 0) {
      ctx.fillStyle = 'rgba(235, 28, 45, 0.34)';
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }

  // 140.5 - 155s: Arjun falls backwards, flashlight rolls, ghost gone, sees ROOM NO. 309 door
  const lt = t - 140.5;
  if (lt < 5.5) {
    // Disoriented tilted floor shot (empty corridor)
    const tilt = lerp(0.32, 0.04, easeInOut(lt / 5.5));
    drawCoverImage(ctx, images.corridorGirl, 1.12, 0, 120, tilt);
    // Mask out center where girl stood so she has vanished!
    ctx.fillStyle = '#07080a';
    ctx.fillRect(W * 0.42, H * 0.25, W * 0.16, H * 0.58);
    // Rolling flashlight beam sweeping wildly from floor
    const beamX = W * 0.5 + Math.sin(lt * 2.2) * 340;
    const mask = ctx.createRadialGradient(beamX, H * 0.58, 50, beamX, H * 0.58, 520);
    mask.addColorStop(0, 'rgba(0,0,0,0.08)');
    mask.addColorStop(1, 'rgba(0,0,0,0.96)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, W, H);
  } else {
    // Dramatic close-up reveal of decaying wooden door: ROOM NO. 309
    const dt = lt - 5.5;
    const zoom = lerp(0.96, 1.12, easeInOut(dt / 9));
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);

    // Dark peeling hallway wall surrounding door
    ctx.fillStyle = '#0b0c0f';
    ctx.fillRect(-W / 2, -H / 2, W, H);

    // Weathered heavy wooden door
    ctx.fillStyle = '#1b130e';
    ctx.strokeStyle = '#070504';
    ctx.lineWidth = 10;
    ctx.fillRect(-310, -470, 620, 960);
    ctx.strokeRect(-310, -470, 620, 960);

    // Recessed door panels
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 6;
    ctx.strokeRect(-235, -390, 470, 340);
    ctx.strokeRect(-235, 30, 470, 380);

    // Rusted brass Room 309 plaque
    const plateGrad = ctx.createLinearGradient(-155, -245, 155, -135);
    plateGrad.addColorStop(0, '#85602d');
    plateGrad.addColorStop(0.5, '#c79b52');
    plateGrad.addColorStop(1, '#5c3f1b');
    ctx.fillStyle = plateGrad;
    ctx.beginPath();
    ctx.roundRect(-165, -255, 330, 128, 8);
    ctx.fill();
    ctx.strokeStyle = '#291c0d';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#140c06';
    ctx.font = '700 22px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROOM NO.', 0, -214);
    ctx.font = '700 68px "Cinzel", serif';
    ctx.fillText('309', 0, -148);
    ctx.textAlign = 'left';

    // Flashlight beam landing on 309 plaque
    const spot = ctx.createRadialGradient(0, -180, 40, 0, -140, 560);
    spot.addColorStop(0, 'rgba(255, 248, 225, 0.14)');
    spot.addColorStop(0.55, 'rgba(0, 0, 0, 0.5)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
    ctx.fillStyle = spot;
    ctx.fillRect(-W / 2, -H / 2, W, H);
    ctx.restore();
  }
}

// ============================================================================
// SCENE 4 (02:35 - 03:35): THE ROOM THAT REMEMBERS + CRT TV + SHOULDER GRAB
// ============================================================================
function renderScene4(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;
  const lt = t - 155;

  // 155 - 176s: Opening Room 309, cracked doll, wall of hundreds of photos of Arjun
  if (t < 176.0) {
    const panX = lerp(90, -80, easeInOut(lt / 21));
    const zoom = lerp(1.06, 1.25, easeInOut(lt / 21));
    drawCoverImage(ctx, images.room309, zoom, panX, lerp(10, -25, lt / 21));

    // Creepy wall of surveillance photos of Arjun pinned with crimson thread (164 - 176s)
    if (t >= 163.5) {
      const alpha = clamp01((t - 163.5) / 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const photos = [
        { x: 180, y: 120, w: 230, h: 155, r: -0.06, label: '02:17 AM · SLEEPING' },
        { x: 455, y: 150, w: 220, h: 145, r: 0.05, label: 'HIGHWAY · RAIN' },
        { x: 250, y: 315, w: 245, h: 162, r: 0.03, label: 'LOBBY ENTRY' },
        { x: 545, y: 335, w: 215, h: 145, r: -0.07, label: 'CORRIDOR 3F' },
      ];
      // Red yarn connecting surveillance photos
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(295, 136);
      ctx.lineTo(565, 165);
      ctx.lineTo(372, 330);
      ctx.lineTo(652, 350);
      ctx.stroke();

      for (let i = 0; i < photos.length; i++) {
        const p = photos[i];
        ctx.save();
        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
        ctx.rotate(p.r);
        ctx.fillStyle = '#e4e4e7';
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h + 26);
        const srcImg = i % 2 === 0 ? images.apartment : images.hotelExterior;
        if (srcImg) {
          ctx.drawImage(srcImg, -p.w / 2 + 8, -p.h / 2 + 8, p.w - 16, p.h - 14);
        }
        ctx.fillStyle = 'rgba(24, 24, 27, 0.85)';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(p.label, -p.w / 2 + 10, p.h / 2 + 16);
        // Red thumbtack pin
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, -p.h / 2 + 10, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Door slowly swinging open in first 3s
    if (lt < 3.2) {
      const doorEdge = lerp(W * 0.92, -60, easeInOut(lt / 3.2));
      ctx.fillStyle = '#070505';
      ctx.fillRect(0, 0, Math.max(0, doorEdge), H);
    }
    drawDustMotes(ctx, t, 45);
    return;
  }

  // 176 - 208s: CRT TV switches on by itself showing Arjun + figure behind him -> looks back (empty) -> TV figure much closer
  if (t < 208.0) {
    const lookingBehind = t >= 191.0 && t < 199.0;
    const figureCloser = t >= 199.0;

    if (lookingBehind) {
      // Arjun slowly turns around: empty dark room behind him, moonlight through blinds
      const turnPan = lerp(-160, 120, easeInOut((t - 191.0) / 8.0));
      drawCoverImage(ctx, images.room309, 1.15, turnPan, 10);
      ctx.fillStyle = 'rgba(4, 6, 12, 0.42)';
      ctx.fillRect(0, 0, W, H);
      // Heartbeat crimson vignette pulse
      const hb = Math.pow(Math.abs(Math.sin(t * 5.2)), 4);
      drawVignette(ctx, 0.65 + hb * 0.25, 'rgba(130, 10, 20,');
      return;
    }

    // Focus closely onto the boxy CRT television playing live feed of Room 309
    drawCoverImage(ctx, images.room309, 1.32, -320, -40);
    ctx.fillStyle = 'rgba(2, 4, 8, 0.72)';
    ctx.fillRect(0, 0, W, H);

    // Large centered CRT Television frame
    const tvW = 980;
    const tvH = 680;
    const tvX = (W - tvW) / 2;
    const tvY = (H - tvH) / 2 - 18;

    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(tvX - 38, tvY - 34, tvW + 135, tvH + 74, 24);
    ctx.fill();
    ctx.stroke();

    // Knobs on right bezel
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(tvX + tvW + 46, tvY + 120, 26, 0, Math.PI * 2);
    ctx.arc(tvX + tvW + 46, tvY + 200, 26, 0, Math.PI * 2);
    ctx.fill();

    // Live Phosphor Screen clipped area
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tvX, tvY, tvW, tvH, 32);
    ctx.clip();

    // Cold cyan-green surveillance feed of Room 309
    if (images.room309) {
      ctx.drawImage(images.room309, tvX - 40, tvY - 20, tvW + 80, tvH + 40);
    }
    ctx.fillStyle = 'rgba(16, 48, 56, 0.56)';
    ctx.fillRect(tvX, tvY, tvW, tvH);

    // Arjun standing in foreground silhouette facing away from camera
    ctx.fillStyle = '#090c10';
    ctx.beginPath();
    ctx.ellipse(tvX + tvW * 0.45, tvY + tvH * 0.52, 54, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(tvX + tvW * 0.31, tvY + tvH * 0.61, 275, 290, 48);
    ctx.fill();

    // The pale figure standing behind him — MUCH closer & neck snapped sideways after 199s!
    if (figureCloser) {
      drawGhostSilhouette(
        ctx,
        tvX + tvW * 0.59,
        tvY + tvH * 0.54,
        2.45,
        t,
        0.58,
        0.18,
        true
      );
    } else {
      drawGhostSilhouette(
        ctx,
        tvX + tvW * 0.66,
        tvY + tvH * 0.52,
        1.15,
        t,
        0.08,
        0,
        false
      );
    }

    // CRT Scanlines & static flicker
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let y = tvY; y < tvY + tvH; y += 6) {
      ctx.fillRect(tvX, y, tvW, 2);
    }
    if (t < 178.2 || pseudoRandom(Math.floor(t * 24)) > 0.84) {
      ctx.fillStyle = 'rgba(180, 240, 255, 0.22)';
      for (let i = 0; i < 45; i++) {
        ctx.fillRect(
          tvX + pseudoRandom(i + t * 50) * tvW,
          tvY + pseudoRandom(i * 3 + t * 40) * tvH,
          120,
          4
        );
      }
    }

    ctx.fillStyle = '#67e8f9';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(figureCloser ? 'LIVE FEED // SIGNAL LOCK' : 'VIDEO-1 // ROOM 309', tvX + 34, tvY + 52);
    ctx.restore();
    return;
  }

  // 208 - 215s: Whisper behind his ear ("पीछे मत देखना...") -> JUMP SCARE #2 (SHOULDER GRAB!)
  const grabScare = getActiveJumpScare(t)?.variant === 'shoulder_grab';
  const shakeX = grabScare ? (pseudoRandom(Math.floor(t * 60) * 2.9) - 0.5) * 62 : 0;
  const shakeY = grabScare ? (pseudoRandom(Math.floor(t * 60) * 8.1) - 0.5) * 48 : 0;

  // Tight profile close-up on Arjun in darkness
  drawCoverImage(ctx, images.apartment, 1.48, -220 + shakeX, -40 + shakeY);
  ctx.fillStyle = 'rgba(2, 4, 8, 0.52)';
  ctx.fillRect(0, 0, W, H);

  // Icy breath mist curling right behind his ear (208 - 212s)
  if (!grabScare) {
    const mistA = 0.22 * Math.sin((t - 208) * 1.6);
    const mistG = ctx.createRadialGradient(W * 0.36, H * 0.44, 15, W * 0.42, H * 0.44, 240);
    mistG.addColorStop(0, `rgba(210, 232, 248, ${Math.max(0, mistA)})`);
    mistG.addColorStop(1, 'rgba(210, 232, 248, 0)');
    ctx.fillStyle = mistG;
    ctx.fillRect(0, 0, W, H);
  }

  // JUMP SCARE #2: Pale unnaturally long clawed fingers shoot in and clamp violently onto Arjun's shoulder!
  if (grabScare) {
    const st = clamp01((t - 212.0) / 0.14);
    ctx.save();
    ctx.translate(lerp(-420, 420, st) + shakeX, H * 0.58 + shakeY);
    ctx.rotate(-0.14);

    // Pale gaunt forearm entering from darkness
    ctx.fillStyle = '#cfd6dc';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-520, -48, 520, 96, 20);
    ctx.fill();
    ctx.stroke();

    // Five unnaturally long veined clawed fingers clamping down
    const clawOffsets = [
      { y: -88, ang: -0.25, len: 235 },
      { y: -44, ang: -0.09, len: 275 },
      { y: 2, ang: 0.04, len: 288 },
      { y: 46, ang: 0.16, len: 255 },
      { y: 88, ang: 0.34, len: 195 },
    ];
    for (const c of clawOffsets) {
      ctx.save();
      ctx.translate(-10, c.y);
      ctx.rotate(c.ang);
      ctx.fillStyle = '#d5dce2';
      ctx.beginPath();
      ctx.roundRect(0, -14, c.len, 28, 12);
      ctx.fill();
      ctx.stroke();
      // Dark cracked fingernail claw
      ctx.fillStyle = '#181014';
      ctx.beginPath();
      ctx.moveTo(c.len - 18, -10);
      ctx.lineTo(c.len + 34, 4);
      ctx.lineTo(c.len - 18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (t < 212.45) {
      ctx.fillStyle = 'rgba(230, 34, 48, 0.36)';
      ctx.fillRect(0, 0, W, H);
    }
  }
}

// ============================================================================
// SCENE 5 (03:35 - 04:45): THE TERRIFYING TRUTH (NEWSPAPER, CCTV, MIRROR, FIRE)
// ============================================================================
function renderScene5(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;

  // 215 - 234s: Old yellowed newspaper under the bed with Arjun's photo
  if (t < 234.0) {
    const lt = t - 215.0;
    const tremble = lt > 6 ? Math.sin(t * 28) * 3.5 : 0;
    const zoom = lerp(0.95, 1.15, easeInOut(lt / 19));

    drawCoverImage(ctx, images.room309, 1.05);
    ctx.fillStyle = 'rgba(4, 4, 6, 0.84)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2 + tremble, H / 2 + tremble * 0.7);
    ctx.rotate(-0.035);
    ctx.scale(zoom, zoom);

    // Aged yellowed charred newspaper sheet (fast drop shadow without shadowBlur)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-505, -352, 1040, 740);
    ctx.fillStyle = '#d6c7a1';
    ctx.fillRect(-520, -370, 1040, 740);

    // Charred soot edge stains
    const burn = ctx.createRadialGradient(480, 320, 40, 480, 320, 360);
    burn.addColorStop(0, 'rgba(24, 16, 12, 0.85)');
    burn.addColorStop(1, 'rgba(24, 16, 12, 0)');
    ctx.fillStyle = burn;
    ctx.fillRect(-520, -370, 1040, 740);

    // Newspaper masthead
    ctx.fillStyle = '#181410';
    ctx.font = '700 30px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE DAILY CHRONICLE  ·  ARCHIVE EDITION', 0, -305);
    ctx.fillRect(-470, -285, 940, 4);
    ctx.fillRect(-470, -276, 940, 1.5);

    // Shocking headline
    ctx.font = '700 50px "Cinzel", serif';
    ctx.fillText('SEVEN YEARS AGO:', 0, -210);
    ctx.fillStyle = '#7f1d1d';
    ctx.font = '700 44px "Cinzel", serif';
    ctx.fillText('YOUNG MAN DIES IN MYSTERIOUS', 0, -148);
    ctx.fillText('HOTEL FIRE', 0, -96);

    // Grainy monochrome photograph of Arjun
    ctx.save();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 4;
    ctx.strokeRect(-445, -52, 415, 340);
    ctx.beginPath();
    ctx.rect(-443, -50, 411, 336);
    ctx.clip();
    if (images.apartment) {
      ctx.drawImage(images.apartment, -770, -110, 960, 540);
      ctx.fillStyle = 'rgba(214, 199, 161, 0.35)';
      ctx.fillRect(-443, -50, 411, 336);
      ctx.fillStyle = 'rgba(20, 18, 16, 0.28)';
      ctx.fillRect(-443, -50, 411, 336);
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#26201a';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('VICTIM IDENTIFIED: ARJUN (26)', 10, -22);
    ctx.font = '400 19px "Plus Jakarta Sans", sans-serif';
    const bodyLines = [
      'ROYAL CROWN HOTEL — Firefighters',
      'recovered the body of a young',
      'journalist trapped inside Room 309',
      'after a sudden blaze consumed the',
      'third floor at 2:17 AM.',
      '',
      'Authorities sealed the floor after',
      'unexplained distress recordings',
      'continued echoing from the ruins.',
    ];
    bodyLines.forEach((line, idx) => {
      ctx.fillText(line, 10, 22 + idx * 31);
    });
    ctx.restore();
    return;
  }

  // 234 - 252s: Old laptop CCTV footage showing Arjun entering Room 309 seven years ago as fire erupts
  if (t < 252.0) {
    const lt = t - 234.0;
    const fireLevel = clamp01((lt - 6.0) / 8.0);

    ctx.fillStyle = '#060809';
    ctx.fillRect(0, 0, W, H);

    // Laptop screen bezel
    const sx = 190;
    const sy = 96;
    const sw = W - 380;
    const sh = H - 220;

    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(sx - 24, sy - 24, sw + 48, sh + 48, 16);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();

    if (images.corridorGirl) {
      ctx.drawImage(images.corridorGirl, sx - 20, sy - 20, sw + 40, sh + 40);
    }
    ctx.fillStyle = 'rgba(12, 34, 24, 0.45)';
    ctx.fillRect(sx, sy, sw, sh);

    // Animated fleeing/entering silhouette of Arjun in CCTV
    const arjunScale = lerp(1.4, 0.65, easeInOut(lt / 8));
    const arjunX = sx + sw * 0.5 + Math.sin(t * 9) * 8;
    const arjunY = sy + sh * lerp(0.84, 0.56, easeInOut(lt / 8));
    ctx.fillStyle = 'rgba(8, 12, 10, 0.92)';
    ctx.beginPath();
    ctx.ellipse(arjunX, arjunY - 88 * arjunScale, 26 * arjunScale, 32 * arjunScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(arjunX - 38 * arjunScale, arjunY - 52 * arjunScale, 76 * arjunScale, 145 * arjunScale);

    // Roaring fire erupting across the CCTV corridor!
    if (fireLevel > 0) {
      drawFireFlames(ctx, t, fireLevel * 0.92);
    }

    // CCTV scanlines & timestamp
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let y = sy; y < sy + sh; y += 5) {
      ctx.fillRect(sx, y, sw, 2);
    }
    ctx.fillStyle = '#86efac';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText('CCTV ARCHIVE // CAM-04 (ROOM 309)', sx + 32, sy + 50);
    ctx.fillText(`REC DATE: 07 YEARS AGO  ·  02:17:${String(Math.floor(lt + 12)).padStart(2, '0')}`, sx + 32, sy + sh - 34);

    if (Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sx + sw - 120, sy + 42, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f4f4f5';
    ctx.fillText('PLAY', sx + sw - 96, sy + 50);
    ctx.restore();
    return;
  }

  // 252 - 274s: The Girl appears clearly in the cracked mirror ("भैया... अब तुम्हें याद आया?")
  if (t < 274.0) {
    const lt = t - 252.0;
    const zoom = lerp(1.03, 1.24, easeInOut(lt / 22));
    drawCoverImage(ctx, images.mirrorGhost, zoom, Math.sin(t * 0.6) * 10, Math.cos(t * 0.5) * 6);

    // Subtle floating fire embers behind the mirror reflection
    drawFireFlames(ctx, t, 0.22 + 0.08 * Math.sin(t * 2));

    // Subtle shimmering tears running from her sorrowful eyes
    if (t > 264.0) {
      const tearProgress = ((t - 264.0) * 0.35) % 1;
      ctx.strokeStyle = 'rgba(215, 232, 250, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W * 0.445, H * 0.43);
      ctx.lineTo(W * 0.442, H * 0.43 + tearProgress * 120);
      ctx.moveTo(W * 0.555, H * 0.43);
      ctx.lineTo(W * 0.558, H * 0.43 + tearProgress * 120);
      ctx.stroke();
    }
    return;
  }

  // 274 - 285s: Fragmented burning fire flashbacks (Arjun running away, sister trapped inside)
  const lt = t - 274.0;
  const flashCut = Math.floor(lt / 2.2) % 3;
  const shakeX = (pseudoRandom(Math.floor(t * 36)) - 0.5) * 18;

  if (flashCut === 0) {
    drawCoverImage(ctx, images.room309, 1.22, shakeX, 0);
  } else if (flashCut === 1) {
    drawCoverImage(ctx, images.apartment, 1.32, -140 + shakeX, -20);
  } else {
    drawCoverImage(ctx, images.mirrorGhost, 1.18, shakeX, 0);
  }

  // Intense burning inferno flames & billowing smoke
  drawFireFlames(ctx, t, 1.0);
  ctx.fillStyle = 'rgba(180, 35, 10, 0.22)';
  ctx.fillRect(0, 0, W, H);

  // Quick white/black memory splice flashes between cuts
  const cutEdge = lt % 2.2;
  if (cutEdge < 0.12) {
    ctx.fillStyle = 'rgba(255, 235, 210, 0.65)';
    ctx.fillRect(0, 0, W, H);
  }
}

// ============================================================================
// SCENE 6 (04:45 - 05:35): THE FINAL NIGHTMARE (HANDPRINTS, ALL 309, ELEVATOR)
// ============================================================================
function renderScene6(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;

  // 285 - 301.5s: Room shakes, black handprints engulf walls, Girl glides closer
  if (t < 301.5) {
    const lt = t - 285.0;
    const quake = 10 + lt * 1.4;
    const sx = (pseudoRandom(Math.floor(t * 48) * 3.1) - 0.5) * quake;
    const sy = (pseudoRandom(Math.floor(t * 48) * 6.7) - 0.5) * quake;

    drawCoverImage(ctx, images.room309, 1.12, sx, sy);
    ctx.fillStyle = 'rgba(10, 4, 8, 0.44)';
    ctx.fillRect(0, 0, W, H);

    // 26 wet black handprints rapidly slapping onto walls!
    const count = Math.min(26, Math.floor(lt * 2.4) + 2);
    for (let i = 0; i < count; i++) {
      const appearT = i / 2.4;
      const age = Math.max(0, lt - appearT);
      const hx = 90 + pseudoRandom(i * 19.7) * (W - 180);
      const hy = 95 + pseudoRandom(i * 29.3) * (H - 190);
      const hScale = 0.85 + pseudoRandom(i * 11.1) * 1.15;
      const hAng = (pseudoRandom(i * 5.9) - 0.5) * 1.3;
      drawHandprint(ctx, hx + sx, hy + sy, hScale, hAng, Math.min(0.92, age * 4), clamp01(age / 3.5));
    }

    // The Girl gliding closer with unnatural jerky twitching head tilts
    const approach = easeInOut(lt / 16.5);
    const twitchTilt = pseudoRandom(Math.floor(t * 7)) > 0.72 ? (pseudoRandom(Math.floor(t * 13)) - 0.5) * 0.95 : 0.14;
    drawGhostSilhouette(
      ctx,
      W / 2 + sx * 0.5,
      H * 0.58 + sy * 0.5,
      lerp(1.45, 3.6, approach),
      t,
      twitchTilt,
      lt > 11.5 ? 0.35 : 0.08,
      true
    );
    return;
  }

  // 301.5 - 317s: Frantic sprint down corridor where EVERY DOOR now reads 309!
  if (t < 317.0) {
    const lt = t - 301.5;
    const runBob = Math.sin(t * 14.5) * 26;
    const runTilt = Math.sin(t * 7.2) * 0.04;

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(runTilt);
    ctx.translate(-W / 2, -H / 2 + runBob);

    ctx.fillStyle = '#070406';
    ctx.fillRect(-100, -100, W + 200, H + 200);

    const vx = W / 2;
    const vy = H * 0.48;

    // Crimson strobe corridor walls
    const strobe = Math.floor(t * 10) % 3 === 0 ? 0.28 : 0.09;
    ctx.fillStyle = `rgba(120, 14, 24, ${strobe})`;
    ctx.fillRect(0, 0, W, H);

    // Perspective racing corridor doors — EVERY SINGLE ONE LABELED "309"
    for (let i = 0; i < 7; i++) {
      const z = (i / 7 + lt * 0.62) % 1;
      const d = Math.pow(z, 1.9);
      for (const side of [-1, 1]) {
        const dx = vx + side * (120 + d * 820);
        const dw = 40 + d * 215;
        const dh = 150 + d * 550;
        const dy = vy + 150 + d * 390 - dh;

        ctx.fillStyle = '#190f0e';
        ctx.strokeStyle = '#090404';
        ctx.lineWidth = 4;
        ctx.fillRect(dx - dw / 2, dy, dw, dh);
        ctx.strokeRect(dx - dw / 2, dy, dw, dh);

        if (d > 0.12) {
          const pw = dw * 0.56;
          const ph = dh * 0.11;
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(dx - pw / 2, dy + dh * 0.22, pw, ph);
          ctx.fillStyle = '#fef2f2';
          ctx.font = `700 ${Math.max(12, Math.floor(ph * 0.72))}px "Cinzel", serif`;
          ctx.textAlign = 'center';
          ctx.fillText('309', dx, dy + dh * 0.22 + ph * 0.78);
          ctx.textAlign = 'left';
        }
      }
    }
    ctx.restore();
    return;
  }

  // 317 - 335s: Inside the elevator with the Old Hotel Manager -> Doors slam shut -> JUMP SCARE #3 (Metallic impact darkness)
  const lt = t - 317.0;
  const slamStart = 329.0;
  const doorClose = clamp01((t - slamStart) / 1.45);
  const slamImpact = t >= 330.45;

  if (slamImpact && t > 331.2) {
    // Complete pitch darkness after elevator slam impact
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    return;
  }

  const shakeX = slamImpact ? (pseudoRandom(Math.floor(t * 60)) - 0.5) * 90 : 0;
  const shakeY = slamImpact ? (pseudoRandom(Math.floor(t * 60) + 4) - 0.5) * 75 : 0;

  drawCoverImage(ctx, images.hotelManager, lerp(1.06, 1.24, lt / 13), shakeX, shakeY);

  // Brass metallic elevator cabin wall edges
  ctx.fillStyle = '#181410';
  ctx.fillRect(0, 0, 220, H);
  ctx.fillRect(W - 220, 0, 220, H);

  // Elevator floor dial above doors stuck on "3" -> "309"
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 140, 62, 280, 62, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FLOOR  309', W / 2, 104);
  ctx.textAlign = 'left';

  // Heavy sliding rusted iron elevator doors slamming together
  if (doorClose > 0) {
    const halfDoorW = (W / 2) * easeInOut(doorClose);
    const doorGradL = ctx.createLinearGradient(0, 0, halfDoorW, 0);
    doorGradL.addColorStop(0, '#141416');
    doorGradL.addColorStop(1, '#27272a');
    ctx.fillStyle = doorGradL;
    ctx.fillRect(0, 0, halfDoorW, H);

    const doorGradR = ctx.createLinearGradient(W - halfDoorW, 0, W, 0);
    doorGradR.addColorStop(0, '#27272a');
    doorGradR.addColorStop(1, '#141416');
    ctx.fillStyle = doorGradR;
    ctx.fillRect(W - halfDoorW, 0, halfDoorW, H);

    // Metallic collision flash & sparks at 330.5s
    if (slamImpact) {
      ctx.fillStyle = 'rgba(255, 240, 215, 0.78)';
      ctx.fillRect(W / 2 - 16, 0, 32, H);
    }
  }
}

// ============================================================================
// SCENE 7 (05:35 - 06:00): THE FINAL TWIST + EXTREME JUMP SCARE #4 + TITLE CARD
// ============================================================================
function renderScene7(
  ctx: CanvasRenderingContext2D,
  t: number,
  images: LoadedFilmImages
): void {
  const W = LOGICAL_WIDTH;
  const H = LOGICAL_HEIGHT;

  // 335 - 342s: Cold pale morning sunlight in abandoned Room 309; Police enter & pick up phone
  if (t < 342.0) {
    const lt = t - 335.0;
    drawCoverImage(ctx, images.room309, lerp(1.04, 1.14, lt / 7), lerp(-25, 25, lt / 7), 0);

    // Re-grade into stark cold morning daylight
    ctx.fillStyle = 'rgba(180, 206, 232, 0.24)';
    ctx.fillRect(0, 0, W, H);

    // Volumetric morning sunbeams streaming through broken blinds
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sun = ctx.createLinearGradient(W * 0.78, 0, W * 0.28, H);
    sun.addColorStop(0, 'rgba(245, 248, 255, 0.36)');
    sun.addColorStop(0.6, 'rgba(210, 226, 245, 0.12)');
    sun.addColorStop(1, 'rgba(180, 200, 220, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.moveTo(W * 0.65, 0);
    ctx.lineTo(W * 0.92, 0);
    ctx.lineTo(W * 0.56, H);
    ctx.lineTo(W * 0.12, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Foreground silhouette of Indian police officer's khaki shoulder & badge entering frame
    ctx.fillStyle = '#2e271d';
    ctx.beginPath();
    ctx.roundRect(120, H - 360, 360, 420, 90);
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(195, H - 332, 86, 16); // Officer shoulder insignia stripe

    drawDustMotes(ctx, t, 65, 'rgba(255, 250, 235, 0.42)');
    return;
  }

  // 342 - 354.3s: Close-up of cracked smartphone: OUTGOING CALL - ARJUN -> LIVE VIDEO with The Girl behind Officer!
  if (t < 354.3) {
    const liveVideo = t >= 349.5;
    const inFinalSilence = isInDeadSilence(t);

    drawCoverImage(ctx, images.room309, 1.1);
    ctx.fillStyle = 'rgba(12, 16, 22, 0.74)';
    ctx.fillRect(0, 0, W, H);

    // Cracked smartphone held center-screen
    const pw = 450;
    const ph = 810;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;

    // Phone vibration jolt while ringing (342 - 344.5s)
    const ringShake = t < 344.5 ? Math.sin(t * 58) * 7 : 0;

    ctx.save();
    ctx.translate(ringShake, 0);
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 46);
    ctx.fill();
    ctx.stroke();

    // Inner phone display clip
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px + 16, py + 18, pw - 32, ph - 36, 34);
    ctx.clip();

    if (!liveVideo) {
      // Call Screen: OUTGOING CALL – ARJUN
      const bg = ctx.createLinearGradient(px, py, px, py + ph);
      bg.addColorStop(0, '#18090c');
      bg.addColorStop(1, '#050507');
      ctx.fillStyle = bg;
      ctx.fillRect(px, py, pw, ph);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f87171';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('OUTGOING CALL', W / 2, py + 132);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 46px "Cinzel", serif';
      ctx.fillText('ARJUN', W / 2, py + 195);

      ctx.fillStyle = 'rgba(244, 244, 245, 0.65)';
      ctx.font = '500 22px "JetBrains Mono", monospace';
      const callSec = Math.max(0, Math.floor(t - 344.5));
      ctx.fillText(t < 344.5 ? 'RINGING...' : `00:0${callSec}`, W / 2, py + 245);

      // Pulsing caller ring / waveform
      const rad = 68 + 16 * Math.sin(t * 8);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W / 2, py + 430, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.arc(W / 2, py + 430, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('309', W / 2, py + 440);
      ctx.textAlign = 'left';
    } else {
      // Live front-camera video feed showing Police Officer + THE GIRL right behind him smiling!
      const vt = t - 349.5;
      if (images.room309) {
        ctx.drawImage(images.room309, px - 120, py, pw + 240, ph);
      }
      ctx.fillStyle = 'rgba(10, 18, 22, 0.35)';
      ctx.fillRect(px, py, pw, ph);

      // The Girl standing right behind the officer, slowly lifting her head & widening her chilling smile
      const lift = easeInOut(vt / 2.6);
      drawGhostSilhouette(
        ctx,
        W / 2 + 52,
        py + 355 - lift * 24,
        1.75 + (inFinalSilence ? 0.25 : 0),
        t,
        lerp(0.32, -0.06, lift),
        lerp(0.0, 0.42, clamp01((vt - 1.4) / 1.6)),
        true
      );

      // Police officer foreground silhouette
      ctx.fillStyle = '#181410';
      ctx.beginPath();
      ctx.ellipse(W / 2 - 48, py + 520, 62, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(W / 2 - 180, py + 595, 290, 260, 55);
      ctx.fill();

      // Live Camera UI chrome
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(px + 44, py + 54, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('LIVE VIDEO · ROOM 309', px + 62, py + 60);
    }

    // Glass cracks across smartphone screen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 42, py + 140);
    ctx.lineTo(px + 185, py + 280);
    ctx.lineTo(px + 145, py + 430);
    ctx.moveTo(px + 185, py + 280);
    ctx.lineTo(px + 370, py + 215);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return;
  }

  // 354.3 - 356.0s: EXTREME JUMP SCARE #4 (FINAL PHONE LUNGE + SHATTERING GLASS)
  if (t < 356.0) {
    const st = t - 354.3;
    const shakeX = (pseudoRandom(Math.floor(t * 60) * 4.7) - 0.5) * 110;
    const shakeY = (pseudoRandom(Math.floor(t * 60) * 8.9) - 0.5) * 90;
    const zoom = lerp(1.75, 2.85, clamp01(st / 0.25));

    // Rapid strobe terror flash frames (zero CPU filter)
    const invert = Math.floor(t * 36) % 3 === 0;
    ctx.save();
    drawCoverImage(ctx, images.mirrorGhost, zoom, shakeX, shakeY + 25);
    if (invert) {
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#e5e5e5';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Shattering glass spiderweb exploding outward across full cinema screen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.15;
      ctx.beginPath();
      ctx.moveTo(W / 2, H / 2);
      ctx.lineTo(W / 2 + Math.cos(ang) * 1200, H / 2 + Math.sin(ang) * 1200);
      ctx.stroke();
    }

    // Unhinged screaming horror face lunge overlay
    ctx.fillStyle = '#030001';
    ctx.beginPath();
    ctx.ellipse(W / 2 + shakeX, H / 2 + 190 + shakeY, 155, 225, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 20, 38, 0.34)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return;
  }

  // 356.0 - 360.0s: Cut to complete blackness -> Final Whisper -> Final Title Card
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  if (t >= 357.2) {
    const titleAlpha = clamp01((t - 357.2) / 1.1);
    const fadeEnd = t > 359.6 ? clamp01((360.0 - t) / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = titleAlpha * fadeEnd;
    ctx.textAlign = 'center';

    ctx.fillStyle = '#f4f4f5';
    ctx.font = '700 88px "Cinzel", serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.25)';
    ctx.strokeText('ROOM NO. 309', W / 2, H / 2 - 22);
    ctx.fillText('ROOM NO. 309', W / 2, H / 2 - 22);

    // Crimson hairline separator
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(W / 2 - 190, H / 2 + 16, 380, 2);

    ctx.fillStyle = '#d4d4d8';
    ctx.font = '500 30px "Cinzel", serif';
    ctx.fillText('THE LAST RECORDING', W / 2, H / 2 + 68);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

export function renderFilmFrame(
  ctx: CanvasRenderingContext2D,
  timeSeconds: number,
  images: LoadedFilmImages
): void {
  const t = Math.max(0, Math.min(FILM_DURATION_SECONDS, timeSeconds));
  const scaleX = ctx.canvas.width / LOGICAL_WIDTH;
  const scaleY = ctx.canvas.height / LOGICAL_HEIGHT;

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.fillStyle = '#020203';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  if (t < 50) {
    renderScene1(ctx, t, images);
  } else if (t < 100) {
    renderScene2(ctx, t, images);
  } else if (t < 155) {
    renderScene3(ctx, t, images);
  } else if (t < 215) {
    renderScene4(ctx, t, images);
  } else if (t < 285) {
    renderScene5(ctx, t, images);
  } else if (t < 335) {
    renderScene6(ctx, t, images);
  } else {
    renderScene7(ctx, t, images);
  }

  // Global cinematic vignette + 35mm film grain + anamorphic bars
  if (t >= 8.2 && t < 356.0) {
    drawVignette(ctx, 0.72);
  }
  drawFilmGrainAndBars(ctx, t, 0.045);
  ctx.restore();
}
