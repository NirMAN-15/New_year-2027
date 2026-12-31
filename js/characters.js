/* =====================================================================
   Clean Stylized Interactive Mountain Characters
   Supports walking, strolling, looking up at fireworks, sparklers,
   sky lanterns, cheering, toasting, and Couple / Friends / Family casts
   ===================================================================== */

export const OUTFIT_ACCENTS = {
  rose:    { scarf: '#fb7185', trim: '#ffe4e6', beanie: '#be123c' },
  gold:    { scarf: '#fbbf24', trim: '#fef3c7', beanie: '#b45309' },
  cyan:    { scarf: '#38bdf8', trim: '#e0f2fe', beanie: '#0369a1' },
  emerald: { scarf: '#34d399', trim: '#d1fae5', beanie: '#047857' },
  violet:  { scarf: '#a78bfa', trim: '#ede9fe', beanie: '#6d28d9' },
};

const COMPLEMENT_LIST = ['gold', 'cyan', 'rose', 'emerald', 'violet'];

export class CharacterGroup {
  constructor(fireworks) {
    this.fireworks = fireworks;
    this.cast = 'friends'; // 'couple' | 'friends' | 'family'
    this.groupCount = 3;
    this.activity = 'stargaze'; // 'stargaze' | 'sparkler' | 'lantern' | 'cheer' | 'toast'
    this.outfitKey = 'rose';
    this.autoWalk = false;
    this.anchorX = 0.5;
    this.targetX = 0.5;
    this.facing = 1;
    this.strollTimer = 2.5;
    this.lanternCooldown = 0;
    this.toastCooldown = 0;
    this.heartCooldown = 0;
    this.time = 0;
    this.members = [];
    this.rebuildCast();
  }

  setCast(cast, count = this.groupCount) {
    this.cast = cast;
    this.groupCount = cast === 'couple' ? 2 : Math.max(2, Math.min(4, count));
    this.rebuildCast();
  }

  setOutfit(key) {
    if (OUTFIT_ACCENTS[key]) {
      this.outfitKey = key;
      this.rebuildCast();
    }
  }

  setActivity(activity, triggerImmediate = true) {
    this.activity = activity;
    if (triggerImmediate && activity === 'lantern') {
      this.lanternCooldown = 0;
    }
    if (triggerImmediate && activity === 'toast') {
      this.toastCooldown = 0;
    }
  }

  setAutoWalk(flag) {
    this.autoWalk = Boolean(flag);
    if (this.autoWalk) {
      this.strollTimer = 0.2;
    }
  }

  walkTo(normX) {
    const margin = this.cast === 'couple' ? 0.14 : 0.18;
    this.targetX = Math.max(margin, Math.min(1 - margin, normX));
    if (Math.abs(this.targetX - this.anchorX) > 0.008) {
      this.facing = this.targetX > this.anchorX ? 1 : -1;
    }
  }

  nudge(dir) {
    this.walkTo(this.targetX + dir * 0.075);
  }

  rebuildCast() {
    const prevX = this.members.length > 0 ? this.anchorX : 0.5;
    const primary = OUTFIT_ACCENTS[this.outfitKey] || OUTFIT_ACCENTS.rose;
    const others = COMPLEMENT_LIST.filter((k) => k !== this.outfitKey).map((k) => OUTFIT_ACCENTS[k]);

    const defs = [];
    if (this.cast === 'couple') {
      defs.push({ offset: -0.024, scale: 1.04, coat: '#18223d', accent: primary, hair: 'short', hat: false, jumpPhase: 0 });
      defs.push({ offset: 0.024, scale: 0.96, coat: '#241b35', accent: OUTFIT_ACCENTS.gold, hair: 'long', hat: false, jumpPhase: 1.1 });
    } else if (this.cast === 'family') {
      const layout = {
        2: [{ o: -0.036, s: 1.06, c: '#1b2642', h: 'short', hat: false }, { o: 0.036, s: 0.98, c: '#26203d', h: 'long', hat: true }],
        3: [{ o: -0.056, s: 1.06, c: '#1b2642', h: 'short', hat: false }, { o: 0.0, s: 0.72, c: '#2b2440', h: 'bob', hat: true }, { o: 0.056, s: 0.98, c: '#26203d', h: 'long', hat: false }],
        4: [{ o: -0.084, s: 1.06, c: '#1b2642', h: 'short', hat: false }, { o: -0.026, s: 0.72, c: '#2b2440', h: 'bob', hat: true }, { o: 0.026, s: 0.64, c: '#1e304a', h: 'short', hat: true }, { o: 0.084, s: 0.98, c: '#26203d', h: 'long', hat: false }],
      };
      (layout[this.groupCount] || layout[3]).forEach((d, idx) => {
        defs.push({
          offset: d.o,
          scale: d.s,
          coat: d.c,
          accent: idx === 0 ? primary : others[(idx - 1) % others.length],
          hair: d.h,
          hat: d.hat,
          jumpPhase: idx * 0.9,
        });
      });
    } else {
      const layout = {
        2: [-0.036, 0.036],
        3: [-0.058, 0.0, 0.058],
        4: [-0.082, -0.027, 0.027, 0.082],
      };
      const offsets = layout[this.groupCount] || layout[3];
      offsets.forEach((o, idx) => {
        defs.push({
          offset: o,
          scale: idx % 2 === 0 ? 1.02 : 0.96,
          coat: ['#192440', '#231f3b', '#182c3f', '#281f38'][idx % 4],
          accent: idx === 0 ? primary : others[(idx - 1) % others.length],
          hair: idx % 2 === 1 ? 'long' : 'short',
          hat: idx === 1 || idx === 3,
          jumpPhase: idx * 0.85,
        });
      });
    }

    this.members = defs.map((d, i) => ({
      ...d,
      x: prevX + d.offset,
      vx: 0,
      walkCycle: i * 1.4,
      jumpY: 0,
      lookAngle: -0.35,
      sparklerPhase: i * 2.1,
    }));
  }

  getRidgeY(normX, width, height) {
    // Gentle scenic mountain overlook crest matching scene.js foreground ridge
    const base = height * 0.862;
    const wave =
      Math.sin(normX * Math.PI) * -height * 0.022 +
      Math.sin(normX * Math.PI * 2.6 + 0.5) * height * 0.008;
    return base + wave;
  }

  releaseLanternFromGroup(width, height) {
    const lead = this.members[0];
    if (!lead) return;
    const lx = lead.x;
    const ly = (this.getRidgeY(lx, width, height) - 68 * lead.scale) / height;
    this.fireworks.releaseLantern(lx, ly);
    if (this.cast === 'couple' && this.members[1]) {
      this.fireworks.releaseLantern(this.members[1].x, ly - 0.012, '#ffb3c6');
    }
  }

  update(dt, width, height) {
    this.time += dt;

    // Auto stroll along scenic overlook
    if (this.autoWalk) {
      this.strollTimer -= dt;
      if (this.strollTimer <= 0 || Math.abs(this.targetX - this.anchorX) < 0.015) {
        this.strollTimer = 3.6 + Math.random() * 2.8;
        const next = 0.22 + Math.random() * 0.56;
        this.walkTo(next);
      }
    }

    // Move group anchor smoothly
    const dx = this.targetX - this.anchorX;
    const maxSpeed = 0.115;
    if (Math.abs(dx) > 0.002) {
      const step = Math.sign(dx) * Math.min(Math.abs(dx), maxSpeed * dt);
      this.anchorX += step;
      this.facing = dx > 0 ? 1 : -1;
    }

    const latest = this.fireworks.getLatestBurstNorm();
    const unitScale = Math.max(0.76, Math.min(1.22, Math.min(width, height) / 760));

    // Periodic sky lantern release while lantern activity is active
    if (this.activity === 'lantern') {
      this.lanternCooldown -= dt;
      if (this.lanternCooldown <= 0) {
        this.lanternCooldown = 4.6;
        this.releaseLanternFromGroup(width, height);
      }
    }

    // Periodic toast clink sparkles
    if (this.activity === 'toast') {
      this.toastCooldown -= dt;
      if (this.toastCooldown <= 0 && this.members.length >= 2) {
        this.toastCooldown = 2.6;
        const midX = ((this.members[0].x + this.members[this.members.length - 1].x) / 2) * width;
        const midY = this.getRidgeY(this.anchorX, width, height) - 52 * unitScale;
        this.fireworks.spawnToastSparkles(midX, midY);
      }
    }

    // Gentle floating hearts in Couple mode when admiring heart/bright bursts
    if (this.cast === 'couple' && latest.age < 1.2) {
      this.heartCooldown -= dt;
      if (this.heartCooldown <= 0) {
        this.heartCooldown = 0.65;
        const px = this.anchorX * width;
        const py = this.getRidgeY(this.anchorX, width, height) - 62 * unitScale;
        this.fireworks.spawnFloatingHeart(px, py, '#fb7185');
      }
    }

    // Individual member kinematics & live sparkler particles
    this.members.forEach((m, idx) => {
      const goalX = this.anchorX + m.offset;
      const mdx = goalX - m.x;
      const followRate = 5.4 - idx * 0.35;
      const move = mdx * Math.min(1, dt * followRate);
      m.x += move;
      m.vx = dt > 0 ? move / dt : 0;

      const isWalking = Math.abs(m.vx) > 0.01;
      if (isWalking) {
        m.walkCycle += dt * (7.2 + Math.abs(m.vx) * 24);
      } else {
        m.walkCycle *= 0.92;
      }

      // Cheer joyful hop
      if (this.activity === 'cheer' && !isWalking) {
        const wave = Math.sin(this.time * 5.6 + m.jumpPhase);
        m.jumpY = wave > 0 ? wave * 11 * unitScale * m.scale : 0;
      } else {
        m.jumpY *= 0.85;
      }

      // Head tracks active firework explosion gracefully
      const px = m.x * width;
      const py = this.getRidgeY(m.x, width, height) - 48 * unitScale * m.scale;
      const fx = latest.x * width;
      const fy = latest.y * height;
      const targetAngle = latest.age < 3.6
        ? Math.max(-0.62, Math.min(0.62, Math.atan2(fy - py, Math.abs(fx - px) + 80)))
        : -0.3;
      m.lookAngle += (targetAngle - m.lookAngle) * Math.min(1, dt * 3.5);

      // Subtle snow-step sparkle while walking along the mountain path
      if (isWalking && Math.random() < 0.14 && this.fireworks.particles.length < this.fireworks.maxParticles) {
        const gy = this.getRidgeY(m.x, width, height);
        this.fireworks.particles.push({
          x: px + (Math.random() - 0.5) * 8,
          y: gy - 1,
          vx: -Math.sign(m.vx) * (8 + Math.random() * 14),
          vy: -(8 + Math.random() * 14),
          life: 0,
          maxLife: 0.42,
          size: 1.3,
          color: 'rgba(226, 232, 240, 0.8)',
          drag: 0.94,
          gravity: 40,
          twinkle: false,
          isScreenSpace: true,
          trail: [],
          maxTrail: 0,
        });
      }

      // Sparkler tip emits real golden sparks
      if (this.activity === 'sparkler') {
        const s = unitScale * m.scale;
        const sway = Math.sin(this.time * 3.8 + m.sparklerPhase) * 10 * s;
        const dir = idx % 2 === 0 ? -1 : 1;
        const tipX = px + dir * 23 * s + sway * 0.55;
        const tipY = py - 18 * s + Math.cos(this.time * 4.2 + m.sparklerPhase) * 6 * s;
        if (Math.random() < 0.72) {
          this.fireworks.spawnSparklerBurst(tipX, tipY, '#ffe082', 2);
        }
      }
    });
  }

  render(ctx, width, height, ambientLight) {
    const unitScale = Math.max(0.76, Math.min(1.22, Math.min(width, height) / 760));
    const rimAlpha = 0.25 + ambientLight.intensity * 0.55;
    const rimColor = `rgba(${Math.round(ambientLight.r)}, ${Math.round(ambientLight.g)}, ${Math.round(ambientLight.b)}, ${rimAlpha})`;

    ctx.save();

    // Subtle soft ground shadows first
    this.members.forEach((m) => {
      const px = m.x * width;
      const gy = this.getRidgeY(m.x, width, height);
      const s = unitScale * m.scale;
      const shScale = Math.max(0.65, 1 - m.jumpY / 42);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(px, gy + 2, 12 * s * shScale, 3.6 * s * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw holding hands between Couple when standing close together
    if (this.cast === 'couple' && this.members.length === 2 && this.activity !== 'sparkler' && this.activity !== 'cheer') {
      const a = this.members[0];
      const b = this.members[1];
      const gap = Math.abs(a.x - b.x) * width;
      if (gap < 84 * unitScale) {
        const ax = a.x * width + 6 * unitScale;
        const ay = this.getRidgeY(a.x, width, height) - 31 * unitScale - a.jumpY;
        const bx = b.x * width - 6 * unitScale;
        const by = this.getRidgeY(b.x, width, height) - 29 * unitScale - b.jumpY;
        ctx.strokeStyle = '#18223d';
        ctx.lineWidth = 4 * unitScale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 6 * unitScale, bx, by);
        ctx.stroke();

        // Warm joined-hands rim sparkle
        ctx.fillStyle = rimColor;
        ctx.beginPath();
        ctx.arc((ax + bx) / 2, (ay + by) / 2 + 3 * unitScale, 2.2 * unitScale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw each clean stylized character
    this.members.forEach((m, idx) => {
      const px = m.x * width;
      const gy = this.getRidgeY(m.x, width, height) - m.jumpY;
      const s = unitScale * m.scale;
      const isWalking = Math.abs(m.vx) > 0.01;
      const dir = isWalking ? (m.vx > 0 ? 1 : -1) : (idx % 2 === 0 ? 1 : -1);
      drawCharacterFigure(ctx, {
        x: px,
        y: gy,
        scale: s,
        coat: m.coat,
        accent: m.accent,
        hair: m.hair,
        hat: m.hat,
        facing: dir,
        walkCycle: isWalking ? m.walkCycle : 0,
        lookAngle: m.lookAngle,
        time: this.time + idx * 0.7,
        activity: this.activity,
        rimColor,
        armSide: idx % 2 === 0 ? -1 : 1,
        isCouple: this.cast === 'couple',
      });
    });

    ctx.restore();
  }
}

/* Reusable clean character renderer — also used by postCard.js for downloadable PNG posts! */
export function drawCharacterFigure(ctx, opts) {
  const {
    x,
    y,
    scale = 1,
    coat = '#18223d',
    accent = OUTFIT_ACCENTS.rose,
    hair = 'short',
    hat = false,
    facing = 1,
    walkCycle = 0,
    lookAngle = -0.35,
    time = 0,
    activity = 'stargaze',
    rimColor = 'rgba(255, 224, 178, 0.55)',
    armSide = 1,
  } = opts;

  const s = scale;
  const breathe = Math.sin(time * 2.1) * 1.1 * s;
  const swing = Math.sin(walkCycle) * 7.5 * s;

  ctx.save();
  ctx.translate(x, y);

  // Flowing animated scarf tail behind torso
  const wind = Math.sin(time * 3.2) * 4 * s - facing * (walkCycle !== 0 ? 9 * s : 5 * s);
  ctx.strokeStyle = accent.scarf;
  ctx.lineWidth = 4.6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -40 * s + breathe);
  ctx.bezierCurveTo(
    wind * 0.7,
    -35 * s + breathe,
    wind * 1.4,
    -31 * s + Math.cos(time * 4.1) * 2.5 * s,
    wind * 1.85,
    -26 * s + Math.sin(time * 3.6) * 3.5 * s
  );
  ctx.stroke();

  // Legs (clean tapered silhouette)
  ctx.strokeStyle = '#0e1426';
  ctx.lineWidth = 5.4 * s;
  ctx.lineCap = 'round';
  // Left leg
  ctx.beginPath();
  ctx.moveTo(-4.2 * s, -17 * s);
  ctx.lineTo(-4.5 * s + swing * 0.9, -1.5 * s);
  ctx.stroke();
  // Right leg
  ctx.beginPath();
  ctx.moveTo(4.2 * s, -17 * s);
  ctx.lineTo(4.5 * s - swing * 0.9, -1.5 * s);
  ctx.stroke();

  // Torso winter coat (sleek rounded trapezoid)
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-8.5 * s, -41 * s + breathe);
  ctx.quadraticCurveTo(0, -44 * s + breathe, 8.5 * s, -41 * s + breathe);
  ctx.lineTo(12.2 * s, -15 * s + breathe * 0.5);
  ctx.quadraticCurveTo(0, -11.5 * s + breathe * 0.5, -12.2 * s, -15 * s + breathe * 0.5);
  ctx.closePath();
  ctx.fill();

  // Delicate rim highlight along coat shoulders & side facing fireworks
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(-8.2 * s, -41 * s + breathe);
  ctx.quadraticCurveTo(0, -44 * s + breathe, 8.2 * s, -41 * s + breathe);
  ctx.stroke();

  // Cozy scarf wrap around neck
  ctx.fillStyle = accent.scarf;
  ctx.beginPath();
  ctx.roundRect(-8.8 * s, -43.5 * s + breathe, 17.6 * s, 6.2 * s, 3.2 * s);
  ctx.fill();

  // Arms based on activity
  ctx.strokeStyle = coat;
  ctx.lineWidth = 4.6 * s;
  ctx.lineCap = 'round';

  if (activity === 'cheer') {
    const wave = Math.sin(time * 8) * 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(-8.5 * s, -37 * s + breathe);
    ctx.quadraticCurveTo(-15 * s, -49 * s + breathe, -13 * s + wave, -62 * s + breathe);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8.5 * s, -37 * s + breathe);
    ctx.quadraticCurveTo(15 * s, -49 * s + breathe, 13 * s - wave, -62 * s + breathe);
    ctx.stroke();
  } else if (activity === 'sparkler') {
    const sway = Math.sin(time * 3.8) * 6 * s;
    const handX = armSide * 19 * s + sway * 0.4;
    const handY = -50 * s + breathe;
    ctx.beginPath();
    ctx.moveTo(armSide * 8 * s, -37 * s + breathe);
    ctx.quadraticCurveTo(armSide * 16 * s, -42 * s + breathe, handX, handY);
    ctx.stroke();

    // Sparkler stick & warm radiant tip
    const tipX = handX + armSide * 4 * s + sway * 0.25;
    const tipY = handY - 14 * s;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    const g = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 15 * s);
    g.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
    g.addColorStop(0.35, 'rgba(255, 214, 102, 0.65)');
    g.addColorStop(1, 'rgba(255, 160, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 15 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (activity === 'lantern') {
    const lift = Math.sin(time * 2.4) * 3 * s;
    ctx.beginPath();
    ctx.moveTo(-7.5 * s, -37 * s + breathe);
    ctx.lineTo(-4.5 * s, -55 * s + lift + breathe);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7.5 * s, -37 * s + breathe);
    ctx.lineTo(4.5 * s, -55 * s + lift + breathe);
    ctx.stroke();
  } else if (activity === 'toast') {
    const gx = armSide * 14 * s;
    const gy = -49 * s + Math.sin(time * 3.5) * 2 * s + breathe;
    ctx.beginPath();
    ctx.moveTo(armSide * 8 * s, -37 * s + breathe);
    ctx.lineTo(gx, gy);
    ctx.stroke();
    // Tiny warm glowing flute / cup
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.roundRect(gx - 2.6 * s, gy - 6.5 * s, 5.2 * s, 7.2 * s, 1.4 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();
  } else {
    // Stargaze: relaxed posture, one arm softly pointing up toward fireworks
    if (armSide > 0) {
      ctx.beginPath();
      ctx.moveTo(8 * s, -37 * s + breathe);
      ctx.lineTo(17 * s, -48 * s + breathe);
      ctx.stroke();
    }
  }

  // Head tilted gently upward to watch fireworks
  ctx.save();
  ctx.translate(0, -49.5 * s + breathe);
  ctx.rotate(lookAngle * 0.25 * facing);

  // Long hair silhouette behind head if applicable
  if (hair === 'long') {
    ctx.fillStyle = '#0d1324';
    ctx.beginPath();
    ctx.ellipse(-facing * 2.2 * s, 4 * s, 8.6 * s, 10.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (hair === 'bob') {
    ctx.fillStyle = '#121930';
    ctx.beginPath();
    ctx.arc(0, 1.2 * s, 8.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm soft head silhouette
  ctx.fillStyle = '#f5d7c4';
  ctx.beginPath();
  ctx.arc(0, 0, 7.4 * s, 0, Math.PI * 2);
  ctx.fill();

  // Dark hair cap from rear/side gaze angle
  ctx.fillStyle = '#11182c';
  ctx.beginPath();
  ctx.arc(-facing * 1.2 * s, -1 * s, 7.5 * s, Math.PI * 0.82, Math.PI * 2.18);
  ctx.fill();

  // Optional cozy knit beanie
  if (hat) {
    ctx.fillStyle = accent.beanie;
    ctx.beginPath();
    ctx.arc(0, -2.2 * s, 7.8 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent.trim;
    ctx.beginPath();
    ctx.arc(0, -11.2 * s, 2.7 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft rim light on upper edge of head from the glowing sky
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.arc(0, 0, 7.6 * s, Math.PI * 1.15, Math.PI * 1.88);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}
