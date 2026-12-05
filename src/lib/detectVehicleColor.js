/**
 * Client-side vehicle exterior color detection (Canvas API).
 *
 * Improvements vs simple histogram:
 * - Higher-res sample
 * - Several body ROIs (flank / centre / upper body) vote separately, then consensus
 * - HSL paint classification (no RGB averaging → grey)
 * - Chromatic regions outrank asphalt / sky neutrals
 * - Returns top alternatives for one-tap confirm in the UI
 */

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      break;
    case gn:
      h = ((bn - rn) / d + 2) / 6;
      break;
    default:
      h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s, l };
}

function classifyPaintName(r, g, b) {
  const { h, s, l } = rgbToHsl(r, g, b);

  if (l >= 0.72 && s >= 0.07 && s <= 0.4 && h >= 22 && h <= 56) return "Cream";

  if (s < 0.13) {
    if (l >= 0.8) return "White";
    if (l >= 0.6) return "Silver";
    if (l >= 0.34) return "Grey";
    return "Black";
  }

  // Slightly raised achromatic gate for dirty / dusty paint still reads as hue
  if (s < 0.18 && l >= 0.75 && (h < 40 || h > 200)) {
    if (h >= 22 && h <= 56) return "Cream";
    return "White";
  }

  if (h < 12 || h >= 348) {
    if (l < 0.4 || (l < 0.5 && s < 0.5)) return "Maroon";
    return "Red";
  }
  if (h < 36) {
    if (l < 0.4 || s < 0.32) return "Brown";
    return "Orange";
  }
  if (h < 70) {
    if (l >= 0.72 && s < 0.42) return "Cream";
    if (s < 0.26 && l < 0.55) return "Brown";
    return "Yellow";
  }
  if (h < 168) return "Green";
  if (h < 258) {
    if (l < 0.16 && s < 0.22) return "Black";
    return "Blue";
  }
  if (l < 0.42) return "Maroon";
  return "Red";
}

function isLikelyNonPaint(r, g, b, relYInRoi) {
  const { h, s, l } = rgbToHsl(r, g, b);
  if (l > 0.94) return true;
  if (l < 0.05) return true;
  // Asphalt / concrete
  if (s < 0.075 && l > 0.2 && l < 0.52) return true;
  // Sky
  if (relYInRoi < 0.2 && h > 185 && h < 235 && s > 0.16 && l > 0.4 && b > r + 10) return true;
  // Foliage
  if (h > 80 && h < 160 && s > 0.3 && g > r + 18 && g > b + 12 && l > 0.18 && l < 0.62) {
    return true;
  }
  // Skin-ish pinks rare on fleet paint; ignore weak warm midtones at crop edges
  if (relYInRoi > 0.85 && h > 10 && h < 40 && s > 0.2 && s < 0.45 && l > 0.4 && l < 0.7) {
    return true;
  }
  return false;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    if (/^https?:/i.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read image for color detection"));
    img.src = src;
  });
}

function addVote(map, name, weight) {
  map.set(name, (map.get(name) || 0) + weight);
}

function rankVotes(votes) {
  return [...votes.entries()]
    .map(([name, weight]) => ({ name, weight }))
    .sort((a, b) => b.weight - a.weight);
}

function scoreRoi(data, w, h, roi) {
  const x0 = Math.max(0, Math.floor(w * roi.x0));
  const x1 = Math.min(w, Math.ceil(w * roi.x1));
  const y0 = Math.max(0, Math.floor(h * roi.y0));
  const y1 = Math.min(h, Math.ceil(h * roi.y1));
  const votes = new Map();
  let chromatic = 0;
  let total = 0;
  let satSum = 0;
  let lightSum = 0;
  let n = 0;

  // Stride sampling for speed inside each ROI
  const stride = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) / 36));

  for (let y = y0; y < y1; y += stride) {
    for (let x = x0; x < x1; x += stride) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 200) continue;

      const relY = (y - y0) / Math.max(1, y1 - y0);
      if (isLikelyNonPaint(r, g, b, relY)) continue;

      const { s, l } = rgbToHsl(r, g, b);
      const name = classifyPaintName(r, g, b);

      const nx = (x - (x0 + x1) / 2) / Math.max(1, (x1 - x0) / 2);
      const ny = (y - (y0 + y1) / 2) / Math.max(1, (y1 - y0) / 2);
      const center = Math.max(0.25, 1 - Math.sqrt(nx * nx + ny * ny) * 0.85);
      const chromaBoost = s >= 0.18 ? 1.8 : s >= 0.12 ? 1.25 : 1;
      const lightBoost = l > 0.16 && l < 0.9 ? 1.15 : 0.7;
      const weight = center * chromaBoost * lightBoost * (roi.weight || 1);

      addVote(votes, name, weight);
      total += weight;
      if (s >= 0.16) chromatic += weight;
      satSum += s;
      lightSum += l;
      n += 1;
    }
  }

  if (!total || !n) return null;
  const ranked = rankVotes(votes);
  return {
    winner: ranked[0].name,
    ranked,
    chromaticRatio: chromatic / total,
    meanSat: satSum / n,
    meanLight: lightSum / n,
    total,
  };
}

/**
 * Body ROIs tuned for typical phone photos of vans/trucks/pickups:
 * side flank, centre mass, upper panels (avoid roof sky + road).
 */
const BODY_ROIS = [
  { x0: 0.2, x1: 0.8, y0: 0.3, y1: 0.62, weight: 1.35 }, // main flank
  { x0: 0.12, x1: 0.4, y0: 0.32, y1: 0.64, weight: 1.0 }, // left body
  { x0: 0.6, x1: 0.88, y0: 0.32, y1: 0.64, weight: 1.0 }, // right body
  { x0: 0.28, x1: 0.72, y0: 0.22, y1: 0.42, weight: 0.85 }, // upper panels / bonnet
  { x0: 0.3, x1: 0.7, y0: 0.48, y1: 0.7, weight: 0.75 }, // lower body (careful)
];

function loadPaletteMap(palette) {
  const map = new Map();
  for (const entry of palette || []) {
    map.set(String(entry.name).toLowerCase(), entry);
  }
  return map;
}

/**
 * @param {string} imageSrc
 * @param {Array<{ name: string, hex: string }>} palette
 */
export async function detectVehicleColorFromImage(imageSrc, palette) {
  if (!imageSrc || !palette?.length) return null;

  const img = await loadImage(imageSrc);
  const maxSide = 220;
  const scale = Math.min(
    1,
    maxSide / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height, 1)
  );
  const w = Math.max(32, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(32, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);

  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }

  const roiResults = BODY_ROIS.map((roi) => scoreRoi(data, w, h, roi)).filter(Boolean);
  if (!roiResults.length) return null;

  // Consensus: each ROI casts its winner with ROI strength
  const consensus = new Map();
  let chromaticRoiCount = 0;
  for (const roi of roiResults) {
    const strength = roi.total * (1 + roi.chromaticRatio);
    addVote(consensus, roi.winner, strength);
    // Also give a little credit to runner-up inside the ROI
    if (roi.ranked[1]) {
      addVote(consensus, roi.ranked[1].name, strength * 0.28);
    }
    if (roi.chromaticRatio > 0.2) chromaticRoiCount += 1;
  }

  let ranked = rankVotes(consensus);

  // If several ROIs saw chromatic paint, suppress grey/silver asphalt winners
  if (chromaticRoiCount >= 2) {
    ranked = ranked
      .map((row) => {
        let { weight } = row;
        if (row.name === "Grey") weight *= 0.4;
        if (row.name === "Silver") weight *= 0.55;
        if (row.name === "White") weight *= 0.65;
        if (row.name === "Black") weight *= 0.65;
        return { ...row, weight };
      })
      .sort((a, b) => b.weight - a.weight);
  }

  // Tie-break neutrals using median lightness across chromatic-poor ROIs
  if (
    ranked[0] &&
    ["White", "Silver", "Grey", "Black"].includes(ranked[0].name) &&
    ranked[1] &&
    ["White", "Silver", "Grey", "Black"].includes(ranked[1].name)
  ) {
    const lights = roiResults.map((r) => r.meanLight).sort((a, b) => a - b);
    const medianL = lights[Math.floor(lights.length / 2)];
    let neutral;
    if (medianL >= 0.78) neutral = "White";
    else if (medianL >= 0.58) neutral = "Silver";
    else if (medianL >= 0.34) neutral = "Grey";
    else neutral = "Black";
    // Boost the median-based neutral
    const existing = ranked.find((r) => r.name === neutral);
    if (existing) existing.weight *= 1.35;
    else ranked.push({ name: neutral, weight: ranked[0].weight * 0.9 });
    ranked.sort((a, b) => b.weight - a.weight);
  }

  const winner = ranked[0];
  if (!winner) return null;

  const byName = loadPaletteMap(palette);
  const resolve = (name) =>
    byName.get(String(name).toLowerCase()) ||
    palette.find((p) => p.name.toLowerCase() === String(name).toLowerCase());

  const matched = resolve(winner.name) || palette[0];
  const alternatives = ranked
    .slice(0, 3)
    .map((row) => resolve(row.name))
    .filter(Boolean)
    .filter(
      (entry, idx, arr) =>
        arr.findIndex((e) => e.name.toLowerCase() === entry.name.toLowerCase()) === idx
    );

  const totalW = ranked.reduce((s, r) => s + r.weight, 0) || 1;
  const share = winner.weight / totalW;
  const margin = winner.weight / Math.max(ranked[1]?.weight || 0, 1e-6);
  const confidence = Math.max(
    0.18,
    Math.min(0.97, share * 0.7 + Math.min(0.27, (margin - 1) * 0.1))
  );

  return {
    name: matched.name,
    hex: matched.hex,
    confidence,
    alternatives,
    votes: Object.fromEntries(ranked.map((r) => [r.name, Math.round(r.weight)])),
    roiWinners: roiResults.map((r) => r.winner),
  };
}
