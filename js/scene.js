/* =====================================================================
   Ultra-Smooth Alpine Mountain Night Landscape Renderer
   Uses offscreen cached static layers + pre-rendered glow sprites
   for silky 60fps playback across desktop and mobile
   ===================================================================== */

export const SKY_MOODS = {
  midnight: {
    skyTop: '#040716',
    skyMid: '#0d193d',
    skyLow: '#1d315c',
    moonColor: '#f8fafc',
    moonHalo: 'rgba(147, 197, 253, 0.24)',
    farMtn: '#0f1c3d',
    midMtn: '#0b142e',
    nearMtn: '#070d20',
    snowRim: 'rgba(191, 219, 254, 0.36)',
    lakeTop: '#0d1d42',
    lakeBot: '#050a18',
    ground: '#050916',
    groundRim: 'rgba(148, 163, 184, 0.3)',
    aurora: false,
  },
  aurora: {
    skyTop: '#030a18',
    skyMid: '#072438',
    skyLow: '#103b4a',
    moonColor: '#ecfdf5',
    moonHalo: 'rgba(52, 211, 153, 0.24)',
    farMtn: '#0b2533',
    midMtn: '#071a26',
    nearMtn: '#04101a',
    snowRim: 'rgba(110, 231, 183, 0.36)',
    lakeTop: '#0a2b38',
    lakeBot: '#030c14',
    ground: '#030a12',
    groundRim: 'rgba(94, 234, 212, 0.28)',
    aurora: true,
  },
  rose: {
    skyTop: '#12081c',
    skyMid: '#311437',
    skyLow: '#662849',
    moonColor: '#fff1f2',
    moonHalo: 'rgba(251, 113, 133, 0.28)',
    farMtn: '#2a1632',
    midMtn: '#1b0e24',
    nearMtn: '#110918',
    snowRim: 'rgba(253, 164, 175, 0.36)',
    lakeTop: '#331736',
    lakeBot: '#110718',
    ground: '#0b0612',
    groundRim: 'rgba(253, 164, 175, 0.3)',
    aurora: false,
  },
  golden: {
    skyTop: '#0c0d26',
    skyMid: '#24214d',
    skyLow: '#6b3a4a',
    moonColor: '#fef3c7',
    moonHalo: 'rgba(251, 191, 36, 0.25)',
    farMtn: '#241e3c',
    midMtn: '#18142b',
    nearMtn: '#0e0c1d',
    snowRim: 'rgba(253, 230, 138, 0.4)',
    lakeTop: '#2b2242',
    lakeBot: '#0c0a19',
    ground: '#090814',
    groundRim: 'rgba(253, 224, 71, 0.28)',
    aurora: false,
  },
};

function createStars(count = 140) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random() * 0.6,
      r: 0.6 + Math.random() * 1.4,
      alpha: 0.35 + Math.random() * 0.65,
      twinkleSpd: 0.9 + Math.random() * 2.0,
      phase: Math.random() * Math.PI * 2,
      tint: Math.random() < 0.16 ? '#fde68a' : Math.random() < 0.2 ? '#bae6fd' : '#ffffff',
    });
  }
  return stars;
}

function createMotes(count = 28) {
  const motes = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 1.6,
      vx: -0.008 + Math.random() * 0.016,
      vy: 0.012 + Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() < 0.35,
    });
  }
  return motes;
}

function createPines() {
  const pines = [];
  [0.02, 0.055, 0.088, 0.125, 0.16].forEach((x, i) => {
    pines.push({ x, h: 0.072 + ((i * 37) % 5) * 0.014, w: 0.017 + (i % 2) * 0.005 });
  });
  [0.845, 0.885, 0.918, 0.952, 0.985].forEach((x, i) => {
    pines.push({ x, h: 0.068 + ((i * 29) % 5) * 0.016, w: 0.017 + (i % 2) * 0.005 });
  });
  return pines;
}

function makeWarmBulbSprite() {
  const s = document.createElement('canvas');
  s.width = 32;
  s.height = 32;
  const gctx = s.getContext('2d');
  const g = gctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
  g.addColorStop(0.32, 'rgba(251, 191, 36, 0.36)');
  g.addColorStop(1, 'rgba(251, 191, 36, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 32, 32);
  return s;
}

const FAR_PEAKS = [
  [0, 0.61], [0.09, 0.49], [0.18, 0.56], [0.29, 0.43], [0.38, 0.53],
  [0.48, 0.46], [0.58, 0.55], [0.69, 0.41], [0.79, 0.51], [0.9, 0.45], [1, 0.58],
];
const MID_PEAKS = [
  [0, 0.66], [0.11, 0.56], [0.22, 0.62], [0.35, 0.52], [0.45, 0.61],
  [0.57, 0.53], [0.67, 0.62], [0.78, 0.5], [0.91, 0.59], [1, 0.65],
];
const NEAR_PEAKS = [
  [0, 0.72], [0.14, 0.65], [0.27, 0.71], [0.41, 0.66], [0.54, 0.73],
  [0.68, 0.67], [0.82, 0.72], [0.93, 0.64], [1, 0.71],
];

export class MountainScene {
  constructor(canvas, fireworks, characters) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.fireworks = fireworks;
    this.characters = characters;
    this.mood = 'midnight';
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    // Cap DPR at 1.5 for silky 60fps even on dense 4K / retina screens
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.time = 0;

    this.stars = createStars(140);
    this.motes = createMotes(28);
    this.pines = createPines();
    this.bulbSprite = makeWarmBulbSprite();

    // Offscreen static layer caches (sky & mountains/lake base)
    this.skyCache = document.createElement('canvas');
    this.mtnCache = document.createElement('canvas');
    this.ridgeCache = document.createElement('canvas');

    this.shootingStar = null;
    this.shootTimer = 6.5;
    this.walkRipple = null;
    this.resize();
  }

  setMood(mood) {
    if (SKY_MOODS[mood] && mood !== this.mood) {
      this.mood = mood;
      this.fireworks.setMood(mood);
      this.rebuildCaches();
    }
  }

  showWalkRipple(normX) {
    this.walkRipple = { x: normX, age: 0 };
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.rebuildCaches();
  }

  traceMountain(ctx, peaks, bottomY, width, height) {
    ctx.beginPath();
    ctx.moveTo(0, bottomY);
    for (let i = 0; i < peaks.length; i++) {
      ctx.lineTo(peaks[i][0] * width, peaks[i][1] * height);
    }
    ctx.lineTo(width, bottomY);
    ctx.closePath();
  }

  drawSnowRim(ctx, peaks, width, height, color, lineWidth = 1.8) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < peaks.length; i++) {
      const px = peaks[i][0] * width;
      const py = peaks[i][1] * height;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  rebuildCaches() {
    const w = this.width;
    const h = this.height;
    const dpr = this.dpr;
    const pal = SKY_MOODS[this.mood] || SKY_MOODS.midnight;

    // 1. Static Sky + Moon Cache
    this.skyCache.width = Math.round(w * dpr);
    this.skyCache.height = Math.round(h * dpr);
    const sctx = this.skyCache.getContext('2d');
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const skyGrad = sctx.createLinearGradient(0, 0, 0, h * 0.78);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(0.55, pal.skyMid);
    skyGrad.addColorStop(1, pal.skyLow);
    sctx.fillStyle = skyGrad;
    sctx.fillRect(0, 0, w, h);

    // Subtle organic ambient horizon glow baked in (no harsh horizontal ovals)
    const glowBand = sctx.createLinearGradient(0, h * 0.42, 0, h * 0.72);
    glowBand.addColorStop(0, 'rgba(255, 255, 255, 0)');
    glowBand.addColorStop(1, 'rgba(200, 220, 255, 0.055)');
    sctx.fillStyle = glowBand;
    sctx.fillRect(0, h * 0.42, w, h * 0.3);

    // Luminous full moon with soft natural surface shading
    const moonX = w * 0.8;
    const moonY = h * 0.17;
    const moonR = Math.max(18, Math.min(34, Math.min(w, h) * 0.042));
    const halo = sctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.8);
    halo.addColorStop(0, pal.moonHalo);
    halo.addColorStop(0.45, 'rgba(226, 232, 240, 0.06)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = halo;
    sctx.beginPath();
    sctx.arc(moonX, moonY, moonR * 4.8, 0, Math.PI * 2);
    sctx.fill();

    const moonGrad = sctx.createRadialGradient(
      moonX - moonR * 0.28,
      moonY - moonR * 0.28,
      moonR * 0.1,
      moonX,
      moonY,
      moonR
    );
    moonGrad.addColorStop(0, '#ffffff');
    moonGrad.addColorStop(0.7, pal.moonColor);
    moonGrad.addColorStop(1, 'rgba(203, 213, 225, 0.82)');
    sctx.fillStyle = moonGrad;
    sctx.beginPath();
    sctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    sctx.fill();

    // 2. Static Layered Mountains + Mist + Cabin + Lake Base Cache
    this.mtnCache.width = Math.round(w * dpr);
    this.mtnCache.height = Math.round(h * dpr);
    const mctx = this.mtnCache.getContext('2d');
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lakeTop = h * 0.71;
    const lakeBottom = h * 0.87;

    this.traceMountain(mctx, FAR_PEAKS, lakeTop + 20, w, h);
    mctx.fillStyle = pal.farMtn;
    mctx.fill();
    this.drawSnowRim(mctx, FAR_PEAKS, w, h, pal.snowRim, 1.7);

    const mist = mctx.createLinearGradient(0, h * 0.5, 0, lakeTop);
    mist.addColorStop(0, 'rgba(255,255,255,0)');
    mist.addColorStop(1, 'rgba(226, 232, 240, 0.08)');
    mctx.fillStyle = mist;
    mctx.fillRect(0, h * 0.5, w, lakeTop - h * 0.5);

    this.traceMountain(mctx, MID_PEAKS, lakeTop + 16, w, h);
    mctx.fillStyle = pal.midMtn;
    mctx.fill();
    this.drawSnowRim(mctx, MID_PEAKS, w, h, pal.snowRim, 1.3);

    this.traceMountain(mctx, NEAR_PEAKS, lakeTop + 12, w, h);
    mctx.fillStyle = pal.nearMtn;
    mctx.fill();

    // Cozy tiny distant alpine cabin + village lights nestled in the valley
    const cabX = w * 0.245;
    const cabY = h * 0.692;
    mctx.drawImage(this.bulbSprite, cabX - 16, cabY - 16, 32, 32);
    mctx.fillStyle = '#fef08a';
    mctx.fillRect(cabX - 3, cabY - 2, 2.5, 2.5);
    mctx.fillRect(cabX + 2, cabY - 2, 2.5, 2.5);

    const villageDots = [
      [0.215, 0.702], [0.228, 0.699], [0.268, 0.704], [0.281, 0.699],
      [0.642, 0.701], [0.654, 0.697], [0.668, 0.703], [0.684, 0.702], [0.695, 0.699],
      [0.742, 0.703], [0.758, 0.701],
    ];
    villageDots.forEach(([vx, vy], idx) => {
      const px = vx * w;
      const py = vy * h;
      mctx.globalAlpha = 0.55 + (idx % 3) * 0.14;
      mctx.drawImage(this.bulbSprite, px - 6, py - 6, 12, 12);
      mctx.fillStyle = idx % 2 === 0 ? '#fde68a' : '#fed7aa';
      mctx.fillRect(px - 1, py - 1, 2, 1.8);
    });
    mctx.globalAlpha = 1;

    // Lake Gradient Base
    const lakeGrad = mctx.createLinearGradient(0, lakeTop, 0, lakeBottom);
    lakeGrad.addColorStop(0, pal.lakeTop);
    lakeGrad.addColorStop(1, pal.lakeBot);
    mctx.fillStyle = lakeGrad;
    mctx.fillRect(0, lakeTop, w, lakeBottom - lakeTop);

    // 3. Foreground Ridge + Fairy Light Posts Cache
    this.ridgeCache.width = Math.round(w * dpr);
    this.ridgeCache.height = Math.round(h * dpr);
    const rctx = this.ridgeCache.getContext('2d');
    rctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    rctx.beginPath();
    rctx.moveTo(0, h);
    const segs = 48;
    for (let i = 0; i <= segs; i++) {
      const nx = i / segs;
      rctx.lineTo(nx * w, this.characters.getRidgeY(nx, w, h));
    }
    rctx.lineTo(w, h);
    rctx.closePath();
    rctx.fillStyle = pal.ground;
    rctx.fill();

    rctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const nx = i / segs;
      const ry = this.characters.getRidgeY(nx, w, h);
      if (i === 0) rctx.moveTo(nx * w, ry);
      else rctx.lineTo(nx * w, ry);
    }
    rctx.strokeStyle = pal.groundRim;
    rctx.lineWidth = 2;
    rctx.stroke();

    // Lookout fairy light posts & cables
    const posts = [0.07, 0.16, 0.84, 0.93];
    rctx.strokeStyle = '#0c1224';
    rctx.lineWidth = 3;
    posts.forEach((p) => {
      const px = p * w;
      const py = this.characters.getRidgeY(p, w, h);
      rctx.beginPath();
      rctx.moveTo(px, py + 8);
      rctx.lineTo(px, py - 34);
      rctx.stroke();
    });

    rctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
    rctx.lineWidth = 1.1;
    [[0.07, 0.16], [0.84, 0.93]].forEach(([x1, x2]) => {
      const ax = x1 * w, ay = this.characters.getRidgeY(x1, w, h) - 31;
      const bx = x2 * w, by = this.characters.getRidgeY(x2, w, h) - 31;
      rctx.beginPath();
      rctx.moveTo(ax, ay);
      rctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 12, bx, by);
      rctx.stroke();
    });
  }

  drawPine(ctx, x, baseY, h, w, sway) {
    const tiers = 4;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = '#060c1b';
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const tipY = -h * (0.42 + t * 0.58);
      const botY = -h * (0.1 + t * 0.52);
      const halfW = w * (1.05 - t * 0.58);
      const sw = sway * (t + 0.2);
      ctx.beginPath();
      ctx.moveTo(sw, tipY);
      ctx.lineTo(-halfW + sw * 0.3, botY);
      ctx.lineTo(halfW + sw * 0.3, botY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawAurora(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 2; band++) {
      const baseY = h * (0.19 + band * 0.085);
      const amp = h * 0.042;
      ctx.fillStyle = band === 0 ? 'rgba(52, 211, 153, 0.075)' : 'rgba(129, 140, 248, 0.065)';
      ctx.beginPath();
      const steps = 22;
      for (let i = 0; i <= steps; i++) {
        const nx = i / steps;
        const y = baseY + Math.sin(nx * 5.2 + this.time * (0.28 + band * 0.12) + band) * amp;
        if (i === 0) ctx.moveTo(nx * w, y - h * 0.065);
        else ctx.lineTo(nx * w, y - h * 0.065);
      }
      for (let i = steps; i >= 0; i--) {
        const nx = i / steps;
        const y = baseY + Math.sin(nx * 5.2 + this.time * (0.28 + band * 0.12) + band) * amp;
        ctx.lineTo(nx * w, y + h * 0.075);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawFairyBulbs(ctx, w, h) {
    const drawBulbs = (x1, x2) => {
      const ax = x1 * w, ay = this.characters.getRidgeY(x1, w, h) - 31;
      const bx = x2 * w, by = this.characters.getRidgeY(x2, w, h) - 31;
      const midX = (ax + bx) / 2;
      const midY = (ay + by) / 2 + 12;
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const px = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * midX + t * t * bx;
        const py = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * midY + t * t * by;
        ctx.globalAlpha = 0.72 + Math.sin(this.time * 2.2 + i * 1.3) * 0.28;
        ctx.drawImage(this.bulbSprite, px - 10, py - 10, 20, 20);
      }
    };
    drawBulbs(0.07, 0.16);
    drawBulbs(0.84, 0.93);
    ctx.globalAlpha = 1;
  }

  update(dt) {
    this.time += dt;
    this.fireworks.update(dt, this.width, this.height);
    this.characters.update(dt, this.width, this.height);

    // Ambient snow / firefly motes
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.x += (m.vx + Math.sin(this.time * 0.7 + m.phase) * 0.005) * dt;
      m.y += m.vy * dt;
      if (m.y > 1.02) { m.y = -0.02; m.x = Math.random(); }
      if (m.x < -0.02) m.x = 1.02;
      if (m.x > 1.02) m.x = -0.02;
    }

    // Shooting star
    this.shootTimer -= dt;
    if (this.shootTimer <= 0 && !this.shootingStar) {
      this.shootTimer = 9 + Math.random() * 11;
      this.shootingStar = {
        x: 0.18 + Math.random() * 0.52,
        y: 0.06 + Math.random() * 0.18,
        vx: 0.28 + Math.random() * 0.12,
        vy: 0.1 + Math.random() * 0.05,
        life: 0,
        maxLife: 0.9,
      };
    }
    if (this.shootingStar) {
      this.shootingStar.life += dt;
      this.shootingStar.x += this.shootingStar.vx * dt;
      this.shootingStar.y += this.shootingStar.vy * dt;
      if (this.shootingStar.life >= this.shootingStar.maxLife) this.shootingStar = null;
    }

    if (this.walkRipple) {
      this.walkRipple.age += dt;
      if (this.walkRipple.age > 0.85) this.walkRipple = null;
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const pal = SKY_MOODS[this.mood] || SKY_MOODS.midnight;
    const ambient = this.fireworks.getAmbientLight();

    // 1. Cached sky + clouds + moon (1 fast GPU blit!)
    ctx.drawImage(this.skyCache, 0, 0, w, h);

    // 2. Twinkling stars
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      ctx.globalAlpha = s.alpha * (0.58 + 0.42 * Math.sin(this.time * s.twinkleSpd + s.phase));
      ctx.fillStyle = s.tint;
      ctx.fillRect(s.x * w, s.y * h, s.r * 1.4, s.r * 1.4);
    }
    ctx.globalAlpha = 1;

    // 3. Shooting star
    if (this.shootingStar) {
      const st = this.shootingStar;
      const alpha = Math.sin((st.life / st.maxLife) * Math.PI) * 0.85;
      const x1 = st.x * w, y1 = st.y * h;
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x1 - 74, y1 - 26);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // 4. Optional smooth Aurora
    if (pal.aurora) {
      this.drawAurora(ctx, w, h);
    }

    // 5. Live Fireworks & Sky Lanterns
    this.fireworks.render(ctx, w, h);

    // 6. Cached mountains + cabin + lake base (1 fast GPU blit!)
    ctx.drawImage(this.mtnCache, 0, 0, w, h);

    // Subtle live firework rim tint along far peaks
    if (ambient.intensity > 0.14) {
      const fireRim = `rgba(${Math.round(ambient.r)},${Math.round(ambient.g)},${Math.round(ambient.b)},${ambient.intensity * 0.42})`;
      this.drawSnowRim(ctx, FAR_PEAKS, w, h, fireRim, 1.8);
    }

    // 7. Soft natural moon shimmer & firework reflections on the valley lake
    const lakeTop = h * 0.71;
    const lakeBottom = h * 0.87;
    const moonX = w * 0.8;
    const moonRefSprite = this.bulbSprite;
    ctx.globalAlpha = 0.18;
    ctx.drawImage(moonRefSprite, moonX - 58, lakeTop - 8, 116, (lakeBottom - lakeTop) * 0.9);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.11)';
    for (let i = 0; i < 6; i++) {
      const ry = lakeTop + 14 + i * ((lakeBottom - lakeTop) / 8);
      const waveOff = Math.sin(this.time * 1.6 + i * 1.4) * 5;
      const rw = 14 + i * 6 + Math.sin(this.time * 2.1 + i) * 4;
      ctx.globalAlpha = 0.14 - i * 0.017;
      ctx.beginPath();
      ctx.ellipse(moonX + waveOff, ry, rw * 0.55, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.fireworks.renderLakeReflections(ctx, w, h, lakeTop, lakeBottom, this.time);

    // 8. Cached Foreground Ridge + Posts (1 fast GPU blit!)
    ctx.drawImage(this.ridgeCache, 0, 0, w, h);

    // Walk destination ripple
    if (this.walkRipple) {
      const p = this.walkRipple.age / 0.85;
      const rx = this.walkRipple.x * w;
      const ry = this.characters.getRidgeY(this.walkRipple.x, w, h);
      ctx.strokeStyle = `rgba(255, 244, 214, ${(1 - p) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rx, ry + 2, 8 + p * 26, 2.5 + p * 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 9. Swaying pines
    for (let i = 0; i < this.pines.length; i++) {
      const pine = this.pines[i];
      const sway = Math.sin(this.time * 1.1 + i * 0.9) * 2.2;
      this.drawPine(ctx, pine.x * w, this.characters.getRidgeY(pine.x, w, h) + 6, pine.h * h, pine.w * w, sway);
    }

    // 10. Pre-rendered warm fairy light bulbs
    this.drawFairyBulbs(ctx, w, h);

    // 11. Interactive Clean Stylized Characters
    this.characters.render(ctx, w, h, ambient);

    // 12. Ambient snow / warm motes
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      ctx.globalAlpha = m.warm
        ? 0.28 + 0.26 * Math.sin(this.time * 2.6 + m.phase)
        : 0.24 + 0.14 * Math.sin(this.time * 1.5 + m.phase);
      ctx.fillStyle = m.warm ? '#ffe096' : '#e2e8f0';
      ctx.fillRect(m.x * w, m.y * h, m.r * 1.4, m.r * 1.4);
    }
    ctx.globalAlpha = 1;
  }
}
