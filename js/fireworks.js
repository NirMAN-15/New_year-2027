/* =====================================================================
   Mountain Fireworks, Glow Flashes, Sparklers & Floating Sky Lanterns
   High-craft 2D Canvas particle system with additive light blooms
   ===================================================================== */

const PALETTES = {
  midnight: [
    ['#ffd166', '#fff3b0', '#ff9f1c'],
    ['#7dd3fc', '#e0f2fe', '#38bdf8'],
    ['#f472b6', '#fbcfe8', '#c084fc'],
    ['#fef08a', '#ffffff', '#60a5fa'],
    ['#a78bfa', '#ddd6fe', '#38bdf8'],
  ],
  aurora: [
    ['#34d399', '#d1fae5', '#2dd4bf'],
    ['#38bdf8', '#e0f2fe', '#818cf8'],
    ['#a7f3d0', '#fef9c3', '#34d399'],
    ['#c084fc', '#e9d5ff', '#2dd4bf'],
    ['#fef08a', '#ffffff', '#6ee7b7'],
  ],
  rose: [
    ['#fb7185', '#ffe4e6', '#f43f5e'],
    ['#fda4af', '#fff1f2', '#fbbf24'],
    ['#f472b6', '#fce7f3', '#e879f9'],
    ['#fde68a', '#ffffff', '#fb7185'],
    ['#fb923c', '#ffedd5', '#f43f5e'],
  ],
  golden: [
    ['#fbbf24', '#fef3c7', '#f97316'],
    ['#fde68a', '#ffffff', '#fb923c'],
    ['#f472b6', '#fbcfe8', '#fbbf24'],
    ['#fef08a', '#fde047', '#38bdf8'],
    ['#fed7aa', '#fff7ed', '#f59e0b'],
  ],
};

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class FireworksEngine {
  constructor(sound) {
    this.sound = sound;
    this.rockets = [];
    this.particles = [];
    this.lanterns = [];
    this.hearts = [];
    this.flashes = [];
    this.mood = 'midnight';
    this.relationBias = null; // 'lover' | 'family' | 'friend' | null
    this.intensity = 'festive'; // 'calm' | 'festive' | 'finale'
    this.autoTimer = 0.8;
    this.finaleQueue = [];
    this.showQueue = [];
    this.lastBurst = { x: 0.5, y: 0.28, color: '#fbbf24', age: 99 };
    this.maxParticles = window.innerWidth < 640 ? 780 : 1050;
    this.glowSprites = new Map();
    this.textCanvas = document.createElement('canvas');
  }

  getGlowSprite(hexColor) {
    let sp = this.glowSprites.get(hexColor);
    if (sp) return sp;
    sp = document.createElement('canvas');
    sp.width = 96;
    sp.height = 96;
    const gctx = sp.getContext('2d');
    const [r, g, b] = this.hexToRgb(hexColor);
    const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.62)`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},0.16)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 96, 96);
    this.glowSprites.set(hexColor, sp);
    return sp;
  }

  setMood(mood) {
    if (PALETTES[mood]) this.mood = mood;
  }

  setIntensity(level) {
    this.intensity = level;
  }

  setRelationBias(relation) {
    this.relationBias = relation;
  }

  getLatestBurstNorm() {
    return this.lastBurst;
  }

  getAmbientLight() {
    let r = 0, g = 0, b = 0, power = 0;
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      const w = f.alpha * f.radius;
      r += f.rgb[0] * w;
      g += f.rgb[1] * w;
      b += f.rgb[2] * w;
      power += w;
    }
    if (power <= 0.001) return { r: 255, g: 220, b: 170, intensity: 0 };
    return {
      r: Math.min(255, r / power),
      g: Math.min(255, g / power),
      b: Math.min(255, b / power),
      intensity: Math.min(1, power * 0.65),
    };
  }

  hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  chooseType() {
    if (this.relationBias === 'lover' && Math.random() < 0.42) {
      return 'heart';
    }
    if (this.relationBias === 'family' && Math.random() < 0.45) {
      return 'willow';
    }
    const r = Math.random();
    if (r < 0.24) return 'chrysanthemum';
    if (r < 0.42) return 'willow';
    if (r < 0.58) return 'peony';
    if (r < 0.70) return 'ring';
    if (r < 0.80) return 'crosette';
    if (r < 0.90) return 'palm';
    if (r < 0.95 && this.mood === 'rose') return 'heart';
    return 'doubleRing';
  }

  launchAt(normX, normY, options = {}) {
    const x = Math.max(0.08, Math.min(0.92, normX));
    const y = Math.max(0.11, Math.min(0.46, normY));
    const palette = options.palette || pick(PALETTES[this.mood]);
    const type = options.type || this.chooseType();
    const startX = x + rand(-0.04, 0.04);
    const startY = 0.76; // Behind mountain valley ridge
    const duration = rand(0.68, 0.98);

    this.rockets.push({
      x: startX,
      y: startY,
      startX,
      startY,
      targetX: x,
      targetY: y,
      t: 0,
      duration,
      color: palette[0],
      palette,
      type,
      scale: options.scale || rand(0.88, 1.24),
      trail: [],
    });

    if (this.sound && !options.silent) {
      this.sound.playLaunch(rand(0.85, 1.2));
    }
  }

  triggerFinale(isLover = false) {
    const shots = isLover ? 15 : 16;
    for (let i = 0; i < shots; i++) {
      const delay = i * 0.26 + rand(0, 0.14);
      const x = 0.16 + ((i * 0.6180339) % 1) * 0.68;
      const y = rand(0.14, 0.36);
      let type = this.chooseType();
      if (isLover && (i === 4 || i === 9 || i === 14)) type = 'heart';
      if (i === shots - 1) type = isLover ? 'heart' : 'willow';
      this.finaleQueue.push({
        delay,
        x,
        y,
        type,
        scale: i >= shots - 2 ? 1.48 : rand(0.95, 1.32),
      });
    }
    // Simultaneous sweeping pair immediately
    this.launchAt(0.32, 0.24, { type: isLover ? 'heart' : 'willow', scale: 1.28 });
    this.launchAt(0.68, 0.24, { type: isLover ? 'heart' : 'chrysanthemum', scale: 1.28 });
  }

  /* ---------- Sky Firework Text / Countdown Digits (3 → 2 → 1 → HAPPY NEW YEAR 2027) ---------- */
  burstText(lines, width, height, opts = {}) {
    const {
      yNorm = 0.29,
      color = '#ffd166',
      sparkColor = '#fff9db',
      fontScale = 1,
      life = 1.65,
      size = 2.6,
      gravity = 16,
      maxPts = 320,
    } = opts;

    const c = this.textCanvas;
    const cw = Math.max(320, Math.min(920, Math.round(width * 0.92)));
    const isNarrow = width < 640;
    const baseFont = Math.round(
      (lines.length > 1
        ? (isNarrow ? Math.min(width * 0.125, 58) : Math.min(width * 0.088, 92))
        : (isNarrow ? Math.min(width * 0.42, 165) : Math.min(height * 0.28, 210))) * fontScale
    );
    const lineH = baseFont * 1.18;
    const ch = Math.max(120, Math.round(lines.length * lineH + baseFont * 0.65));

    c.width = cw;
    c.height = ch;
    const tctx = c.getContext('2d');
    tctx.clearRect(0, 0, cw, ch);
    tctx.fillStyle = '#ffffff';
    tctx.font = `700 ${baseFont}px "Outfit", system-ui, sans-serif`;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';

    const startY = ch / 2 - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      tctx.fillText(line, cw / 2, startY + idx * lineH);
    });

    const data = tctx.getImageData(0, 0, cw, ch).data;
    const pts = [];
    const step = isNarrow ? 5 : 6;
    for (let y = 0; y < ch; y += step) {
      for (let x = 0; x < cw; x += step) {
        if (data[(y * cw + x) * 4 + 3] > 140) {
          pts.push({ x, y });
        }
      }
    }

    // Evenly thin points if dense so every device stays silky 60fps
    const stride = pts.length > maxPts ? Math.ceil(pts.length / maxPts) : 1;
    const cx = width * 0.5;
    const cy = height * yNorm;
    const ox = cx - cw / 2;
    const oy = cy - ch / 2;

    this.lastBurst = { x: 0.5, y: yNorm, color, age: 0 };
    this.flashes.push({
      x: 0.5,
      y: yNorm,
      rgb: this.hexToRgb(color),
      color,
      radius: 0.44,
      alpha: 0.52,
      decay: 1.25,
    });
    if (this.sound) this.sound.playBurst(1.15, true);

    for (let i = 0; i < pts.length; i += stride) {
      if (this.particles.length >= this.maxParticles + 180) break;
      const p = pts[i];
      const tx = ox + p.x;
      const ty = oy + p.y;
      this.particles.push({
        x: tx,
        y: ty,
        vx: rand(-8, 8),
        vy: rand(-10, 6),
        life: 0,
        maxLife: life + rand(-0.18, 0.35),
        size: size + rand(-0.3, 0.5),
        color: i % 4 === 0 ? sparkColor : color,
        drag: 0.96,
        gravity,
        twinkle: true,
        isScreenSpace: false,
        trail: [],
        maxTrail: 0,
      });
    }
  }

  startCountdownShow(onStep, onComplete, isLover = false) {
    // Clear any stale show items
    this.showQueue = [];
    this.finaleQueue = [];

    const steps = [
      { delay: 0.05, label: '3', color: '#ffd166', sideType: 'ring' },
      { delay: 1.25, label: '2', color: '#38bdf8', sideType: 'willow' },
      { delay: 2.45, label: '1', color: '#fb7185', sideType: 'chrysanthemum' },
      { delay: 3.7, label: '2027', color: '#fde047', isFinale: true },
    ];

    steps.forEach((s) => {
      this.showQueue.push({
        delay: s.delay,
        run: (w, h) => {
          if (s.isFinale) {
            const lines = w < 700 ? ['HAPPY', 'NEW YEAR', '2027'] : ['HAPPY NEW YEAR', '2027'];
            this.burstText(lines, w, h, {
              yNorm: w < 700 ? 0.28 : 0.27,
              color: isLover ? '#fb7185' : '#ffd166',
              sparkColor: '#ffffff',
              fontScale: 1.0,
              life: 2.65,
              size: w < 700 ? 2.5 : 3.0,
              gravity: 10,
              maxPts: w < 700 ? 320 : 420,
            });
            this.launchAt(0.16, 0.22, { type: isLover ? 'heart' : 'willow', scale: 1.25 });
            this.launchAt(0.84, 0.22, { type: isLover ? 'heart' : 'willow', scale: 1.25 });
            this.triggerFinale(isLover);
            if (onComplete) onComplete();
          } else {
            this.burstText([s.label], w, h, {
              yNorm: 0.29,
              color: s.color,
              sparkColor: '#ffffff',
              fontScale: 1.0,
              life: 1.05,
              size: w < 700 ? 2.8 : 3.4,
              gravity: 20,
              maxPts: 200,
            });
            this.launchAt(0.18, 0.34, { type: s.sideType, scale: 0.85, silent: true });
            this.launchAt(0.82, 0.34, { type: s.sideType, scale: 0.85, silent: true });
            if (onStep) onStep(s.label, s.color);
          }
        },
      });
    });

    // Quick bonus encore willow shimmer 3s later
    this.showQueue.push({
      delay: 6.4,
      run: () => {
        this.launchAt(0.28, 0.2, { type: 'willow', scale: 1.3 });
        this.launchAt(0.72, 0.2, { type: isLover ? 'heart' : 'chrysanthemum', scale: 1.3 });
      },
    });
  }

  releaseLantern(normX, normY, tint = null) {
    const color = tint || (this.relationBias === 'lover' ? '#ff9ebb' : '#ffb86c');
    this.lanterns.push({
      x: normX,
      y: normY,
      vx: rand(-0.008, 0.008),
      vy: rand(0.022, 0.036),
      phase: rand(0, Math.PI * 2),
      sway: rand(0.006, 0.015),
      scale: rand(0.85, 1.18),
      life: 0,
      maxLife: rand(22, 34),
      color,
      heartGlow: this.relationBias === 'lover',
    });
    if (this.sound) this.sound.playLanternRelease();
  }

  spawnSparklerBurst(px, py, color = '#ffe599', count = 2) {
    if (this.particles.length > this.maxParticles) return;
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(28, 120);
      this.particles.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0,
        maxLife: rand(0.18, 0.42),
        size: rand(1.1, 2.3),
        color: Math.random() < 0.4 ? '#ffffff' : color,
        drag: 0.94,
        gravity: 120,
        twinkle: true,
        isScreenSpace: true,
        trail: [],
      });
    }
  }

  spawnFloatingHeart(px, py, color = '#fb7185') {
    this.hearts.push({
      x: px + rand(-14, 14),
      y: py + rand(-10, 0),
      vx: rand(-14, 14),
      vy: rand(-34, -56),
      life: 0,
      maxLife: rand(1.6, 2.6),
      size: rand(5, 9),
      color,
      phase: rand(0, Math.PI * 2),
    });
  }

  spawnToastSparkles(px, py) {
    for (let i = 0; i < 12; i++) {
      const ang = rand(-Math.PI, 0);
      const spd = rand(30, 88);
      this.particles.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        life: 0,
        maxLife: rand(0.45, 0.9),
        size: rand(1.5, 2.8),
        color: i % 2 === 0 ? '#fef08a' : '#ffffff',
        drag: 0.96,
        gravity: 85,
        twinkle: true,
        isScreenSpace: true,
        trail: [],
      });
    }
  }

  explode(rocket, width, height) {
    const cx = rocket.targetX * width;
    const cy = rocket.targetY * height;
    const baseRadius = Math.min(width, height) * 0.165 * rocket.scale;
    const [c1, c2, c3] = rocket.palette;
    const hasCrackle = rocket.type === 'crosette' || rocket.type === 'willow' || Math.random() < 0.35;

    this.lastBurst = { x: rocket.targetX, y: rocket.targetY, color: c1, age: 0 };

    this.flashes.push({
      x: rocket.targetX,
      y: rocket.targetY,
      rgb: this.hexToRgb(c1),
      color: c1,
      radius: 0.38 * rocket.scale,
      alpha: 0.58,
      decay: 1.5,
    });

    if (this.sound) {
      this.sound.playBurst(rocket.scale, hasCrackle);
    }

    const addP = (vx, vy, color, opts = {}) => {
      if (this.particles.length >= this.maxParticles) return;
      this.particles.push({
        x: cx,
        y: cy,
        vx,
        vy,
        life: 0,
        maxLife: opts.life ?? rand(1.2, 2.0),
        size: opts.size ?? rand(1.6, 2.8),
        color,
        drag: opts.drag ?? 0.962,
        gravity: opts.gravity ?? 62,
        twinkle: opts.twinkle ?? (Math.random() < 0.35),
        split: opts.split ?? false,
        hasSplit: false,
        trail: [],
        maxTrail: opts.trail ?? 6,
      });
    };

    if (rocket.type === 'heart') {
      const count = 68;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const speed = baseRadius * 0.145;
        addP(hx * speed * rand(0.95, 1.04), hy * speed * rand(0.95, 1.04), i % 3 === 0 ? c2 : c1, {
          life: rand(1.45, 2.25),
          size: rand(2.2, 3.3),
          drag: 0.955,
          gravity: 34,
          twinkle: true,
          trail: 8,
        });
      }
      // Subtle inner warm glow core
      for (let i = 0; i < 20; i++) {
        const a = rand(0, Math.PI * 2);
        const s = rand(18, baseRadius * 0.72);
        addP(Math.cos(a) * s, Math.sin(a) * s, '#fff5f7', {
          life: rand(0.7, 1.25),
          size: rand(1.4, 2.2),
          drag: 0.94,
          gravity: 28,
          trail: 3,
        });
      }
    } else if (rocket.type === 'willow') {
      const count = 78;
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const s = baseRadius * rand(0.65, 1.48);
        addP(Math.cos(a) * s, Math.sin(a) * s, i % 4 === 0 ? '#ffffff' : '#ffd166', {
          life: rand(2.1, 3.2),
          size: rand(1.6, 2.4),
          drag: 0.952,
          gravity: 96,
          twinkle: true,
          trail: 11,
        });
      }
    } else if (rocket.type === 'ring' || rocket.type === 'doubleRing') {
      const rings = rocket.type === 'doubleRing' ? 2 : 1;
      for (let rIdx = 0; rIdx < rings; rIdx++) {
        const count = rIdx === 0 ? 52 : 34;
        const speed = baseRadius * (rIdx === 0 ? 1.55 : 0.92);
        const col = rIdx === 0 ? c1 : c2;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          addP(Math.cos(a) * speed, Math.sin(a) * speed, col, {
            life: rand(1.25, 1.85),
            size: rand(2.0, 2.9),
            drag: 0.958,
            gravity: 48,
            trail: 6,
          });
        }
      }
    } else if (rocket.type === 'palm') {
      const arms = 12;
      for (let k = 0; k < arms; k++) {
        const baseA = (k / arms) * Math.PI * 2 + rand(-0.08, 0.08);
        for (let j = 0; j < 6; j++) {
          const spd = baseRadius * (0.65 + j * 0.19);
          addP(
            Math.cos(baseA + rand(-0.06, 0.06)) * spd,
            Math.sin(baseA + rand(-0.06, 0.06)) * spd,
            j > 3 ? c2 : c1,
            { life: rand(1.4, 2.2), size: rand(2.1, 3.2), drag: 0.956, gravity: 76, trail: 10 }
          );
        }
      }
    } else if (rocket.type === 'crosette') {
      const count = 18;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rand(-0.1, 0.1);
        const s = baseRadius * rand(1.1, 1.4);
        addP(Math.cos(a) * s, Math.sin(a) * s, i % 2 === 0 ? c1 : c3, {
          life: rand(0.95, 1.3),
          size: 3.1,
          drag: 0.96,
          gravity: 54,
          split: true,
          trail: 8,
        });
      }
    } else if (rocket.type === 'chrysanthemum') {
      const count = 84;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rand(-0.05, 0.05);
        const shell = i % 3 === 0 ? 1.55 : rand(0.75, 1.4);
        const s = baseRadius * shell;
        const col = i % 5 === 0 ? c2 : i % 2 === 0 ? c1 : c3;
        addP(Math.cos(a) * s, Math.sin(a) * s, col, {
          life: rand(1.3, 2.15),
          size: rand(1.7, 2.9),
          drag: 0.958,
          gravity: 58,
          twinkle: Math.random() < 0.35,
          trail: 9,
        });
      }
    } else {
      // Peony
      const count = 72;
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const s = baseRadius * Math.sqrt(rand(0.15, 1.0)) * 1.48;
        addP(Math.cos(a) * s, Math.sin(a) * s, pick(rocket.palette), {
          life: rand(1.1, 1.9),
          size: rand(1.8, 3.0),
          drag: 0.955,
          gravity: 52,
          twinkle: true,
          trail: 5,
        });
      }
    }
  }

  update(dt, width, height) {
    this.lastBurst.age += dt;

    // 3 -> 2 -> 1 -> HAPPY NEW YEAR 2027 show queue
    for (let i = this.showQueue.length - 1; i >= 0; i--) {
      const item = this.showQueue[i];
      item.delay -= dt;
      if (item.delay <= 0) {
        this.showQueue.splice(i, 1);
        item.run(width, height);
      }
    }

    // Finale choreographed queue
    for (let i = this.finaleQueue.length - 1; i >= 0; i--) {
      const item = this.finaleQueue[i];
      item.delay -= dt;
      if (item.delay <= 0) {
        this.launchAt(item.x, item.y, { type: item.type, scale: item.scale });
        this.finaleQueue.splice(i, 1);
      }
    }

    // Auto ambient launches
    this.autoTimer -= dt;
    if (this.autoTimer <= 0) {
      const intervals = {
        calm: [2.2, 3.8],
        festive: [0.95, 2.0],
        finale: [0.35, 0.78],
      };
      const [lo, hi] = intervals[this.intensity] || intervals.festive;
      this.autoTimer = rand(lo, hi);
      this.launchAt(rand(0.12, 0.88), rand(0.12, 0.38));
      if (this.intensity === 'finale' && Math.random() < 0.45) {
        this.launchAt(rand(0.14, 0.86), rand(0.14, 0.36));
      }
    }

    // Update rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      const p = Math.min(1, r.t / r.duration);
      const ease = 1 - Math.pow(1 - p, 2.2);
      const prevX = r.x * width;
      const prevY = r.y * height;

      r.x = r.startX + (r.targetX - r.startX) * ease + Math.sin(p * Math.PI) * 0.008;
      r.y = r.startY + (r.targetY - r.startY) * ease;

      const curX = r.x * width;
      const curY = r.y * height;
      r.trail.push({ x: curX, y: curY });
      if (r.trail.length > 14) r.trail.shift();

      // Rising ember trail spark
      if (Math.random() < 0.55 && this.particles.length < this.maxParticles) {
        this.particles.push({
          x: prevX,
          y: prevY,
          vx: rand(-12, 12),
          vy: rand(10, 32),
          life: 0,
          maxLife: rand(0.18, 0.34),
          size: rand(1.0, 1.8),
          color: '#fde68a',
          drag: 0.94,
          gravity: 40,
          twinkle: false,
          trail: [],
        });
      }

      if (p >= 1) {
        this.explode(r, width, height);
        this.rockets.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.maxTrail > 0) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > p.maxTrail) p.trail.shift();
      }
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy *= dragPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Crosette secondary pops
      if (p.split && !p.hasSplit && p.life > p.maxLife * 0.58) {
        p.hasSplit = true;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + rand(-0.2, 0.2);
          const s = rand(48, 86);
          if (this.particles.length < this.maxParticles) {
            this.particles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(a) * s,
              vy: Math.sin(a) * s,
              life: 0,
              maxLife: rand(0.55, 0.95),
              size: rand(1.4, 2.2),
              color: k % 2 === 0 ? '#ffffff' : p.color,
              drag: 0.95,
              gravity: 60,
              twinkle: true,
              trail: [],
              maxTrail: 5,
            });
          }
        }
      }
    }

    // Update sky flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.alpha -= f.decay * dt;
      if (f.alpha <= 0) this.flashes.splice(i, 1);
    }

    // Update sky lanterns
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.life += dt;
      if (l.life >= l.maxLife || l.y < -0.08) {
        this.lanterns.splice(i, 1);
        continue;
      }
      l.y -= l.vy * dt;
      l.x += (l.vx + Math.sin(l.life * 1.1 + l.phase) * l.sway) * dt;
    }

    // Update floating love hearts
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i];
      h.life += dt;
      if (h.life >= h.maxLife) {
        this.hearts.splice(i, 1);
        continue;
      }
      h.x += (h.vx + Math.sin(h.life * 3.5 + h.phase) * 14) * dt;
      h.y += h.vy * dt;
    }
  }

  renderLanterns(ctx, width, height, reflectionMode = false, lakeTop = 0) {
    ctx.save();
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const px = l.x * width;
      let py = l.y * height;
      let alpha = Math.min(1, l.life * 1.4) * Math.min(1, (l.maxLife - l.life) * 0.5);

      if (reflectionMode) {
        const dist = lakeTop - py;
        if (dist <= 0) continue;
        py = lakeTop + dist * 0.42;
        alpha *= 0.28;
      }

      const depthScale = Math.max(0.45, 1 - l.life * 0.018) * l.scale;
      const w = 13 * depthScale;
      const h = 17 * depthScale;
      const flicker = 0.9 + Math.sin(l.life * 9 + l.phase) * 0.1;
      const glowR = w * 2.8;
      const sp = this.getGlowSprite(l.heartGlow ? '#ff9ebb' : '#ffc86e');
      ctx.globalAlpha = Math.min(1, alpha * 0.85 * flicker);
      ctx.drawImage(sp, px - glowR, py - glowR, glowR * 2, glowR * 2);

      ctx.globalAlpha = Math.min(1, alpha * 0.92 * flicker);
      ctx.fillStyle = '#ffd27d';
      ctx.beginPath();
      ctx.roundRect(px - w / 2, py - h / 2, w, h, w * 0.34);
      ctx.fill();

      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      ctx.ellipse(px, py + h * 0.12, w * 0.25, h * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  render(ctx, width, height) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Sky glow flashes using cached sprites (zero per-frame gradient allocations!)
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      const fx = f.x * width;
      const fy = f.y * height;
      const rad = Math.min(width, height) * f.radius;
      const sp = this.getGlowSprite(f.color || '#ffd166');
      ctx.globalAlpha = Math.min(1, f.alpha * 0.45);
      ctx.drawImage(sp, fx - rad, fy - rad, rad * 2, rad * 2);
    }

    // Rockets
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255, 232, 165, 0.52)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < this.rockets.length; i++) {
      const r = this.rockets[i];
      if (r.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(r.trail[0].x, r.trail[0].y);
        for (let j = 1; j < r.trail.length; j++) {
          ctx.lineTo(r.trail[j].x, r.trail[j].y);
        }
        ctx.stroke();
      }
      const head = r.trail[r.trail.length - 1];
      if (head) {
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(head.x - 2, head.y - 2, 4, 4);
      }
    }

    // Burst particles + trails (crisp fast strokes & squares for locked 60fps)
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const progress = p.life / p.maxLife;
      let alpha = Math.max(0, 1 - progress * progress);
      if (p.twinkle && progress > 0.35) {
        alpha *= 0.45 + 0.55 * Math.sin(p.life * 32 + i * 1.7);
      }
      if (alpha <= 0.02) continue;

      if (p.trail && p.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        ctx.lineTo(p.x, p.y);
        ctx.globalAlpha = alpha * 0.42;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.85);
        ctx.stroke();
      }

      const d = Math.max(1.6, p.size * (1.8 - progress * 0.6));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - d * 0.5, p.y - d * 0.5, d, d);

      if (progress < 0.4 && p.size > 1.8) {
        ctx.globalAlpha = alpha * 0.82;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - d * 0.25, p.y - d * 0.25, d * 0.5, d * 0.5);
      }
    }

    ctx.restore();

    this.renderLanterns(ctx, width, height, false, 0);

    // Floating mini hearts (Couple mode)
    if (this.hearts.length > 0) {
      ctx.save();
      for (let i = 0; i < this.hearts.length; i++) {
        const h = this.hearts[i];
        const p = h.life / h.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.9;
        const s = h.size * (0.8 + p * 0.4);
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s, -s * 0.4, -s * 0.85, -s * 1.15, 0, -s * 0.45);
        ctx.bezierCurveTo(s * 0.85, -s * 1.15, s, -s * 0.4, 0, s * 0.35);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  renderLakeReflections(ctx, width, height, lakeTop, lakeBottom, time) {
    if (this.flashes.length === 0 && this.particles.length === 0) {
      this.renderLanterns(ctx, width, height, true, lakeTop);
      return;
    }

    const lakeH = lakeBottom - lakeTop;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, lakeTop, width, lakeH);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      const fx = f.x * width;
      const w = width * f.radius * 0.42;
      const sp = this.getGlowSprite(f.color || '#ffd166');
      ctx.globalAlpha = Math.min(1, f.alpha * 0.42);
      ctx.drawImage(sp, fx - w, lakeTop - lakeH * 0.35, w * 2, lakeH * 1.6);
    }

    for (let i = 0; i < this.particles.length; i += 4) {
      const p = this.particles[i];
      if (p.isScreenSpace || p.y > lakeTop) continue;
      const progress = p.life / p.maxLife;
      const alpha = (1 - progress) * 0.24;
      if (alpha < 0.04) continue;
      const dist = lakeTop - p.y;
      const ry = lakeTop + dist * 0.4;
      if (ry > lakeBottom) continue;
      const ripple = Math.sin(time * 4 + ry * 0.15 + i) * 5;
      const stretch = 3 + ((ry - lakeTop) / lakeH) * 10;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x + ripple - stretch * 0.5, ry, stretch, 1.8);
    }

    ctx.restore();

    this.renderLanterns(ctx, width, height, true, lakeTop);
  }
}
