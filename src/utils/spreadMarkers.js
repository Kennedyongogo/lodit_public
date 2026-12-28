import L from "leaflet";

const BOX_W = 50;
const BOX_H = 30;
const MAX_SPREAD = 6;
const CLUSTER_ZOOM = 15;

const overlaps = (a, b) => Math.abs(a.x - b.x) < BOX_W && Math.abs(a.y - b.y) < BOX_H;

/** Screen offsets that keep `count` vehicle icons from covering each other. */
function fanOffsets(count) {
  const gapX = 64;
  const gapY = 44;
  const grid = [
    [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [1, 1], [-1, 1],
  ];
  // Symmetric layouts for the common small cases.
  const small = {
    2: [[-0.5, 0], [0.5, 0]],
    3: [[0, -0.5], [-0.55, 0.5], [0.55, 0.5]],
    4: [[-0.55, -0.5], [0.55, -0.5], [0.55, 0.5], [-0.55, 0.5]],
    5: [[-0.55, -0.5], [0.55, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]],
    6: [[-1, -0.5], [0, -0.5], [1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]],
  };
  if (small[count]) return small[count].map(([x, y]) => L.point(x * gapX, y * gapY));

  const cells = [...grid];
  for (let ring = 2; cells.length < count; ring += 1) {
    for (let y = -ring; y <= ring; y += 1) {
      for (let x = -ring; x <= ring; x += 1) {
        if (Math.max(Math.abs(x), Math.abs(y)) === ring) cells.push([x, y]);
      }
    }
  }
  return cells.slice(0, count).map(([x, y]) => L.point(x * gapX, y * gapY));
}

/**
 * Separate drivers whose map icons overlap at `zoom`.
 * Small groups are fanned out; large groups zoomed out become one cluster.
 */
export function spreadDrivers(map, drivers = []) {
  const zoom = map.getZoom();
  const points = drivers
    .filter((d) => Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude)))
    .map((d) => ({ driver: d, p: map.project([Number(d.latitude), Number(d.longitude)], zoom) }))
    // Stable order so polling does not reshuffle the icons.
    .sort((a, b) => String(a.driver.id).localeCompare(String(b.driver.id)));

  // Spatial hash so large fleets stay cheap to group.
  const cells = new Map();
  const cellKey = (cx, cy) => `${cx}:${cy}`;
  const groups = [];
  const groupOf = new Map();

  for (const item of points) {
    const cx = Math.floor(item.p.x / BOX_W);
    const cy = Math.floor(item.p.y / BOX_H);
    let group = null;
    for (let dx = -1; dx <= 1 && !group; dx += 1) {
      for (let dy = -1; dy <= 1 && !group; dy += 1) {
        const hit = (cells.get(cellKey(cx + dx, cy + dy)) || []).find((o) => overlaps(o.p, item.p));
        if (hit) group = groupOf.get(hit);
      }
    }
    if (!group) {
      group = [];
      groups.push(group);
    }
    group.push(item);
    groupOf.set(item, group);
    const key = cellKey(cx, cy);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(item);
  }

  const result = [];
  for (const group of groups) {
    if (group.length === 1) {
      const { driver } = group[0];
      result.push({
        key: driver.id,
        driver,
        position: [Number(driver.latitude), Number(driver.longitude)],
      });
      continue;
    }

    const n = group.length;
    const center = L.point(
      group.reduce((s, g) => s + g.p.x, 0) / n,
      group.reduce((s, g) => s + g.p.y, 0) / n
    );
    const hub = map.unproject(center, zoom);

    if (n > MAX_SPREAD && zoom < CLUSTER_ZOOM) {
      result.push({
        key: `cluster-${group[0].driver.id}`,
        driver: group[0].driver,
        cluster: group.map((g) => g.driver),
        position: [hub.lat, hub.lng],
      });
      continue;
    }

    const offsets = fanOffsets(n);
    group.forEach((g, i) => {
      const pos = map.unproject(center.add(offsets[i]), zoom);
      result.push({
        key: g.driver.id,
        driver: g.driver,
        position: [pos.lat, pos.lng],
        hub: [hub.lat, hub.lng],
      });
    });
  }
  return result;
}

export function zoomIntoCluster(map, cluster) {
  const bounds = L.latLngBounds(cluster.map((d) => [Number(d.latitude), Number(d.longitude)]));
  const fit = map.getBoundsZoom(bounds, false, L.point(80, 80));
  // Identical positions have no extent, so step in until the icons spread out.
  const target = Math.min(Math.max(map.getZoom() + 2, fit), Math.max(CLUSTER_ZOOM, map.getZoom() + 2));
  map.setView(bounds.getCenter(), target);
}
