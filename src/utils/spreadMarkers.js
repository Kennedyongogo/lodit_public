// Mirrors the spreading in lodit_logistics/lib/features/home/live_motion.dart.

/** Screen distance at which two vehicle icons count as overlapping. */
const NEAR_X = 54;
const NEAR_Y = 34;
/** Room each scattered vehicle gets, including its idle drift. */
const GAP_X = 68;
const GAP_Y = 46;
const GOLDEN_ANGLE = 2.399963;
/** The customer's pin is drawn higher above its anchor than a vehicle is. */
const PIN_LIFT = 16;

export function hashId(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** A repeatable number in [0, 1) for a seed. */
function noise(seed, salt) {
  let h = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function grid(w, h) {
  const cells = new Map();
  return {
    add(p) {
      const key = Math.floor(p.x / w) * 1048576 + Math.floor(p.y / h);
      const cell = cells.get(key);
      if (cell) cell.push(p);
      else cells.set(key, [p]);
    },
    find(x, y, test) {
      const cx = Math.floor(x / w);
      const cy = Math.floor(y / h);
      for (let i = -1; i <= 1; i += 1) {
        for (let j = -1; j <= 1; j += 1) {
          const cell = cells.get((cx + i) * 1048576 + cy + j);
          if (cell) for (const o of cell) if (test(o)) return o;
        }
      }
      return null;
    },
  };
}

const hasPoint = (p) =>
  p && p.latitude != null && p.longitude != null &&
  Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude));

/**
 * Scatter drivers whose icons would cover each other, or the customer's pin,
 * loosely around their real spot. Every driver keeps its own icon.
 */
export function spreadDrivers(map, drivers = [], me = null) {
  const zoom = map.getZoom();
  const project = (p) => map.project([Number(p.latitude), Number(p.longitude)], zoom);

  const items = drivers
    .filter(hasPoint)
    .map((driver) => {
      const p = project(driver);
      return { driver, id: String(driver.id), x: p.x, y: p.y, group: null };
    })
    // Stable order so polling does not reshuffle the icons.
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const taken = grid(GAP_X * 1.3, GAP_Y * 1.3);
  const free = (x, y, room = 1) =>
    !taken.find(x, y, (o) => {
      const dx = (o.x - x) / GAP_X;
      const dy = (o.y - y) / GAP_Y;
      return dx * dx + dy * dy < room * room;
    });
  if (hasPoint(me)) {
    const p = project(me);
    taken.add({ x: p.x, y: p.y - PIN_LIFT });
  }

  const near = grid(NEAR_X, NEAR_Y);
  const touches = (a, b) => Math.abs(a.x - b.x) < NEAR_X && Math.abs(a.y - b.y) < NEAR_Y;
  items.forEach((item) => near.add(item));
  for (const item of items) {
    const other = near.find(item.x, item.y, (o) => o !== item && touches(o, item));
    if (other) {
      const known = near.find(item.x, item.y, (o) => o.group && touches(o, item));
      item.group = known ? known.group : { size: 0, placed: 0 };
      item.group.size += 1;
    } else if (!free(item.x, item.y, 0.85)) {
      item.group = { size: 1, placed: 0 };
    }
  }
  for (const item of items) if (!item.group) taken.add(item);

  return items.map((item) => {
    const { driver, group } = item;
    if (!group) {
      return {
        key: driver.id,
        driver,
        position: [Number(driver.latitude), Number(driver.longitude)],
        scattered: false,
      };
    }

    const seed = hashId(item.id);
    const turn = noise(seed, 0) * Math.PI * 2;
    const room = 1 + noise(seed, 1) * (group.size > 30 ? 0.1 : 0.25);
    // Small groups sit around the spot; big ones fill it from the middle out.
    const inner = group.size > 1 && group.size <= 5 ? 0.6 : 0.15;
    const start = Math.max(inner, Math.sqrt(group.placed * 0.42) - 0.6);
    const step = group.size > 30 ? 0.1 : 0.04;
    group.placed += 1;

    let x = item.x;
    let y = item.y;
    for (let k = 0; k < 6000; k += 1) {
      const r = Math.sqrt(start * start + k * step);
      const a = turn + k * GOLDEN_ANGLE;
      x = item.x + Math.cos(a) * r * GAP_X;
      y = item.y + Math.sin(a) * r * GAP_Y;
      if (free(x, y, room)) break;
    }
    taken.add({ x, y });
    const pos = map.unproject([x, y], zoom);
    return { key: driver.id, driver, position: [pos.lat, pos.lng], scattered: true };
  });
}
