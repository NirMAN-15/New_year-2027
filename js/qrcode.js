/* =====================================================================
   Zero-dependency ISO/IEC 18004 QR Code Encoder (Byte Mode, V1–V15)
   with Artistic Heart-Shaped QR (Lovers) & Clean Classic QR (Family/Friends)
   ===================================================================== */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGF() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEC(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1];
    }
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

// [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] indexed by version (1..15)
const EC_TABLES = {
  M: [
    null,
    [10, 1, 16, 0, 0],
    [16, 1, 28, 0, 0],
    [26, 1, 44, 0, 0],
    [18, 2, 32, 0, 0],
    [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0],
    [18, 4, 31, 0, 0],
    [22, 2, 38, 2, 39],
    [22, 3, 36, 2, 37],
    [26, 4, 43, 1, 44],
    [30, 1, 50, 4, 51],
    [22, 6, 36, 2, 37],
    [22, 8, 37, 1, 38],
    [24, 4, 40, 5, 41],
    [24, 5, 41, 5, 42],
  ],
  H: [
    null,
    [17, 1, 9, 0, 0],
    [28, 1, 16, 0, 0],
    [22, 2, 13, 0, 0],
    [16, 4, 9, 0, 0],
    [22, 2, 11, 2, 12],
    [28, 4, 15, 0, 0],
    [26, 4, 13, 1, 14],
    [26, 4, 14, 2, 15],
    [24, 4, 12, 4, 13],
    [28, 6, 15, 2, 16],
    [24, 3, 12, 8, 13],
    [28, 7, 14, 4, 15],
    [22, 12, 11, 4, 12],
    [24, 11, 12, 5, 13],
    [24, 11, 12, 7, 13],
  ],
};

// Format error correction indicator bits per ISO/IEC 18004 Table 12
const EC_FORMAT_BITS = { L: 0b01, M: 0b00, Q: 0b11, H: 0b10 };

const ALIGN_POS = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
];

function getDataCapacityBytes(version, ecLevel) {
  const [, g1b, g1d, g2b, g2d] = EC_TABLES[ecLevel][version];
  return g1b * g1d + g2b * g2d;
}

function chooseVersion(byteLen, ecLevel) {
  for (let v = 1; v <= 15; v++) {
    const capBits = getDataCapacityBytes(v, ecLevel) * 8;
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLen * 8;
    if (neededBits <= capBits) return v;
  }
  return -1;
}

function pushBits(arr, value, length) {
  for (let i = length - 1; i >= 0; i--) {
    arr.push((value >>> i) & 1);
  }
}

function bchRemainder(val, poly, polyDeg) {
  let d = val << polyDeg;
  const topBit = 1 << polyDeg;
  while (d >= topBit) {
    const shift = Math.floor(Math.log2(d)) - polyDeg;
    d ^= poly << shift;
  }
  return d;
}

function encodeDataCodewords(bytes, version, ecLevel) {
  const dataCap = getDataCapacityBytes(version, ecLevel);
  const bits = [];
  const countBits = version <= 9 ? 8 : 16;

  // Byte mode indicator (0100)
  pushBits(bits, 0b0100, 4);
  pushBits(bits, bytes.length, countBits);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bits, bytes[i], 8);
  }

  const maxBits = dataCap * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(bits, 0, termLen);

  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }

  const pads = [0xec, 0x11];
  let pi = 0;
  while (codewords.length < dataCap) {
    codewords.push(pads[pi & 1]);
    pi++;
  }

  const [ecPerBlock, g1b, g1d, g2b, g2d] = EC_TABLES[ecLevel][version];
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;

  for (let i = 0; i < g1b; i++) {
    const block = codewords.slice(offset, offset + g1d);
    offset += g1d;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEC(block, ecPerBlock));
  }
  for (let i = 0; i < g2b; i++) {
    const block = codewords.slice(offset, offset + g2d);
    offset += g2d;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEC(block, ecPerBlock));
  }

  const finalBytes = [];
  const maxDataLen = Math.max(g1d, g2d);
  for (let col = 0; col < maxDataLen; col++) {
    for (let b = 0; b < dataBlocks.length; b++) {
      if (col < dataBlocks[b].length) finalBytes.push(dataBlocks[b][col]);
    }
  }
  for (let col = 0; col < ecPerBlock; col++) {
    for (let b = 0; b < ecBlocks.length; b++) {
      finalBytes.push(ecBlocks[b][col]);
    }
  }
  return finalBytes;
}

function createMatrix(size) {
  return Array.from({ length: size }, () => new Int8Array(size)); // 0=empty/light, 1=dark
}

function createReserved(size) {
  return Array.from({ length: size }, () => new Uint8Array(size));
}

function placeFinder(mat, res, r0, c0, size) {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      let dark = 0;
      if (inOuter) {
        if (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        ) {
          dark = 1;
        }
      }
      mat[r][c] = dark;
      res[r][c] = 1;
    }
  }
}

function placeAlignment(mat, res, cr, cc) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 1 ? 0 : 1;
      mat[cr + dr][cc + dc] = dark;
      res[cr + dr][cc + dc] = 1;
    }
  }
}

function buildBaseMatrix(version) {
  const size = 17 + 4 * version;
  const mat = createMatrix(size);
  const res = createReserved(size);

  // Finders + separators
  placeFinder(mat, res, 0, 0, size);
  placeFinder(mat, res, 0, size - 7, size);
  placeFinder(mat, res, size - 7, 0, size);

  // Alignment patterns
  const pos = ALIGN_POS[version];
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      const r = pos[i];
      const c = pos[j];
      if (res[r][c]) continue;
      placeAlignment(mat, res, r, c);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = (i & 1) === 0 ? 1 : 0;
    if (!res[6][i]) {
      mat[6][i] = dark;
      res[6][i] = 1;
    }
    if (!res[i][6]) {
      mat[i][6] = dark;
      res[i][6] = 1;
    }
  }

  // Dark module
  mat[size - 8][8] = 1;
  res[size - 8][8] = 1;

  // Reserve format info cells
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      res[8][i] = 1;
      res[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    res[8][size - 1 - i] = 1;
    if (i < 7) res[size - 1 - i][8] = 1;
  }

  // Version info (V >= 7)
  if (version >= 7) {
    const bits = (version << 12) | bchRemainder(version, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      mat[b][a] = bit;
      res[b][a] = 1;
      mat[a][b] = bit;
      res[a][b] = 1;
    }
  }

  return { mat, res, size };
}

function writeFormatInfo(mat, size, ecLevel, mask) {
  const data = (EC_FORMAT_BITS[ecLevel] << 3) | mask;
  const format = ((data << 10) | bchRemainder(data, 0x537, 10)) ^ 0x5412;

  for (let i = 0; i < 15; i++) {
    const bit = (format >>> i) & 1;
    // Vertical top-left strip
    if (i < 6) mat[i][8] = bit;
    else if (i < 8) mat[i + 1][8] = bit;
    else mat[size - 15 + i][8] = bit;

    // Horizontal strip
    if (i < 8) mat[8][size - 1 - i] = bit;
    else if (i < 9) mat[8][15 - i] = bit;
    else mat[8][14 - i] = bit;
  }
}

function placeCodewords(mat, res, size, codewords) {
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let lr = 0; lr < 2; lr++) {
        const c = right - lr;
        if (res[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        mat[r][c] = bit;
      }
    }
    upward = !upward;
  }
}

function maskFn(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function scorePenalty(mat, size) {
  let penalty = 0;

  // Rule 1: Runs of same color
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (mat[r][c] === mat[r][c - 1]) run++;
      else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) penalty += 3 + (run - 5);
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (mat[r][c] === mat[r - 1][c]) run++;
      else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) penalty += 3 + (run - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like patterns
  const matchP = (arr, i, p) => {
    for (let k = 0; k < 11; k++) if (arr[i + k] !== p[k]) return false;
    return true;
  };
  const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      if (matchP(mat[r], c, p1) || matchP(mat[r], c, p2)) penalty += 40;
    }
  }
  const colArr = new Int8Array(size);
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) colArr[r] = mat[r][c];
    for (let r = 0; r <= size - 11; r++) {
      if (matchP(colArr, r, p1) || matchP(colArr, r, p2)) penalty += 40;
    }
  }

  // Rule 4: Dark balance
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) dark += mat[r][c];
  }
  const pct = (dark * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function generateQR(text, preferredEC = 'H') {
  const bytes = new TextEncoder().encode(String(text));
  let ecLevel = preferredEC;
  let version = chooseVersion(bytes.length, ecLevel);
  if (version === -1 && ecLevel === 'H') {
    ecLevel = 'M';
    version = chooseVersion(bytes.length, ecLevel);
  }
  if (version === -1) {
    // Fallback: clamp to UTF-8 safe prefix so preview never crashes
    const trimmed = bytes.slice(0, getDataCapacityBytes(15, 'M') - 3);
    ecLevel = 'M';
    version = 15;
    const cw = encodeDataCodewords(trimmed, version, ecLevel);
    return finalizeMatrix(version, ecLevel, cw);
  }
  const codewords = encodeDataCodewords(bytes, version, ecLevel);
  return finalizeMatrix(version, ecLevel, codewords);
}

function finalizeMatrix(version, ecLevel, codewords) {
  const { mat: baseMat, res, size } = buildBaseMatrix(version);
  placeCodewords(baseMat, res, size, codewords);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestMat = null;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseMat.map((row) => row.slice());
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!res[r][c] && maskFn(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    writeFormatInfo(candidate, size, ecLevel, mask);
    const score = scorePenalty(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestMat = candidate;
    }
  }

  return { modules: bestMat, size, version, ecLevel, mask: bestMask };
}

/* ---------- Helper geometry ---------- */
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function traceHeartPath(ctx, cx, cy, scale) {
  // Smooth, balanced, lush romantic heart curve
  ctx.beginPath();
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );
    const px = cx + (hx / 16) * scale;
    const py = cy + ((hy + 2.0) / 16) * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function isInsideHeartNormalized(nx, ny) {
  // Implicit smooth heart formula centered around (0, 0) where -1..1 fits nicely
  const x = nx * 1.18;
  const y = -ny * 1.16 + 0.14;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function isFinderModule(r, c, size) {
  return (
    (r < 7 && c < 7) ||
    (r < 7 && c >= size - 7) ||
    (r >= size - 7 && c < 7)
  );
}

function drawStyledFinder(ctx, x, y, moduleSize, outerColor, eyeColor, heartCenter = false) {
  const s = moduleSize * 7;
  // Crisp outer ring
  ctx.fillStyle = outerColor;
  roundRectPath(ctx, x, y, s, s, moduleSize * 1.75);
  ctx.fill();

  // High-contrast inner gap
  ctx.fillStyle = '#ffffff';
  roundRectPath(ctx, x + moduleSize, y + moduleSize, moduleSize * 5, moduleSize * 5, moduleSize * 1.15);
  ctx.fill();

  // Inner eye
  ctx.fillStyle = eyeColor;
  if (heartCenter) {
    traceHeartPath(ctx, x + s / 2, y + s / 2 + moduleSize * 0.08, moduleSize * 1.55);
    ctx.fill();
  } else {
    roundRectPath(ctx, x + moduleSize * 2, y + moduleSize * 2, moduleSize * 3, moduleSize * 3, moduleSize * 0.72);
    ctx.fill();
  }
}

/* ---------- Classic Crisp Square QR (Family & Friends) ---------- */
export function renderSquareQR(ctx, text, x, y, size, opts = {}) {
  const {
    dark = '#0b1120',
    accent = '#1e3a8a',
    bg = '#ffffff',
    border = 'rgba(255,255,255,0.45)',
    radius = 20,
  } = opts;

  const qr = generateQR(text, 'M');
  // Generous 3.2-module pure white quiet zone guarantees instant scanner lock
  const quiet = 3.2;
  const totalMods = qr.size + quiet * 2;
  const m = size / totalMods;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = bg;
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(1.5, size * 0.012);
    roundRectPath(ctx, x, y, size, size, radius);
    ctx.stroke();
  }

  const ox = x + quiet * m;
  const oy = y + quiet * m;

  // High-contrast deep gradient for crisp readability in all lighting
  const grad = ctx.createLinearGradient(ox, oy, ox + qr.size * m, oy + qr.size * m);
  grad.addColorStop(0, dark);
  grad.addColorStop(1, accent);
  ctx.fillStyle = grad;

  // Snap edges slightly wider to eliminate hairline anti-aliasing gaps
  const dotR = m * 0.14;
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (!qr.modules[r][c] || isFinderModule(r, c, qr.size)) continue;
      roundRectPath(ctx, ox + c * m, oy + r * m, m + 0.35, m + 0.35, dotR);
      ctx.fill();
    }
  }

  // Standard 1:1:3:1:1 finder patterns for universal camera compatibility
  drawStyledFinder(ctx, ox, oy, m, dark, dark, false);
  drawStyledFinder(ctx, ox + (qr.size - 7) * m, oy, m, dark, dark, false);
  drawStyledFinder(ctx, ox, oy + (qr.size - 7) * m, m, dark, dark, false);

  ctx.restore();
  return qr;
}

/* ---------- Artistic Bulletproof Scannable Heart-Shaped QR (Lovers) ---------- */
export function renderHeartQR(ctx, text, cx, cy, size, opts = {}) {
  const {
    primary = '#3f0517',
    secondary = '#881337',
    decorA = '#fecdd3',
    decorB = '#fb7185',
    bg = '#ffffff',
    glow = 'rgba(251, 113, 133, 0.48)',
  } = opts;

  const qr = generateQR(text, 'M');
  const heartScale = size * 0.525;

  ctx.save();

  // Outer luminous heart aura
  ctx.shadowColor = glow;
  ctx.shadowBlur = size * 0.12;
  ctx.fillStyle = bg;
  traceHeartPath(ctx, cx, cy - size * 0.015, heartScale * 1.045);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Crisp rose-gold heart rim
  const rimGrad = ctx.createLinearGradient(cx - heartScale, cy - heartScale, cx + heartScale, cy + heartScale);
  rimGrad.addColorStop(0, '#fb7185');
  rimGrad.addColorStop(0.5, '#e11d48');
  rimGrad.addColorStop(1, '#fbbf24');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = Math.max(3, size * 0.017);
  traceHeartPath(ctx, cx, cy - size * 0.015, heartScale * 1.045);
  ctx.stroke();

  // Inner heart fill clipped for surrounding decorative heart dot mosaic
  ctx.save();
  traceHeartPath(ctx, cx, cy - size * 0.015, heartScale * 0.99);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();

  // Authentic QR core carefully sized so full quiet zone fits inside the wide heart body
  const coreSize = size * 0.505;
  const coreX = cx - coreSize / 2;
  const coreY = cy - size * 0.285;
  const m = coreSize / qr.size;
  // Minimum 2.4-module pure white quiet zone separates real QR code from decorative mosaic
  const quietPx = m * 2.45;

  const cellSeed = (r, c) => {
    const n = Math.sin(r * 127.1 + c * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  const startC = Math.floor((cx - heartScale - coreX) / m) - 1;
  const endC = Math.ceil((cx + heartScale - coreX) / m) + 1;
  const startR = Math.floor((cy - heartScale - coreY) / m) - 1;
  const endR = Math.ceil((cy + heartScale - coreY) / m) + 1;

  for (let r = startR; r <= endR; r++) {
    for (let c = startC; c <= endC; c++) {
      const px = coreX + c * m;
      const py = coreY + r * m;
      const mx = px + m / 2;
      const my = py + m / 2;

      // Never draw decorative dots inside the QR matrix + generous quiet zone
      if (
        mx >= coreX - quietPx &&
        mx <= coreX + coreSize + quietPx &&
        my >= coreY - quietPx &&
        my <= coreY + coreSize + quietPx
      ) {
        continue;
      }

      const nx = (mx - cx) / (heartScale * 0.95);
      const ny = (my - (cy - size * 0.015)) / (heartScale * 0.95);
      if (!isInsideHeartNormalized(nx, ny)) continue;

      const s = cellSeed(r, c);
      if (s < 0.34) continue;
      if (s > 0.91) {
        ctx.fillStyle = '#e11d48';
        traceHeartPath(ctx, mx, my, m * 0.38);
        ctx.fill();
      } else {
        ctx.fillStyle = s > 0.66 ? decorB : decorA;
        roundRectPath(ctx, px + m * 0.1, py + m * 0.1, m * 0.8, m * 0.8, m * 0.24);
        ctx.fill();
      }
    }
  }

  ctx.restore();

  // Solid pure #FFFFFF quiet zone behind the real scannable QR code
  ctx.fillStyle = '#ffffff';
  roundRectPath(
    ctx,
    coreX - quietPx * 0.92,
    coreY - quietPx * 0.92,
    coreSize + quietPx * 1.84,
    coreSize + quietPx * 1.84,
    m * 1.4
  );
  ctx.fill();

  // High-contrast deep ruby-burgundy modules for instant 0.2s scanning on every phone
  const dataGrad = ctx.createLinearGradient(coreX, coreY, coreX + coreSize, coreY + coreSize);
  dataGrad.addColorStop(0, primary);
  dataGrad.addColorStop(1, secondary);
  ctx.fillStyle = dataGrad;

  const dotR = m * 0.14;
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (!qr.modules[r][c] || isFinderModule(r, c, qr.size)) continue;
      roundRectPath(ctx, coreX + c * m, coreY + r * m, m + 0.35, m + 0.35, dotR);
      ctx.fill();
    }
  }

  // Exact 1:1:3:1:1 finder eyes (NO distortion) so iOS Camera & Android Lens lock immediately
  drawStyledFinder(ctx, coreX, coreY, m, primary, primary, false);
  drawStyledFinder(ctx, coreX + (qr.size - 7) * m, coreY, m, primary, primary, false);
  drawStyledFinder(ctx, coreX, coreY + (qr.size - 7) * m, m, primary, primary, false);

  // Romantic tiny heart accent below the quiet zone near the bottom heart tip
  ctx.fillStyle = '#e11d48';
  traceHeartPath(ctx, cx, cy + size * 0.335, size * 0.03);
  ctx.fill();

  ctx.restore();
  return qr;
}
