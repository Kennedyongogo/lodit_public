import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { sessionAuthHeaders } from "../../auth/sessionAuth";
import { vehicleIconSrc } from "../../utils/vehicleIcons.generated";

const PALETTE = {
  body: "#0B1F3A",
  accent: "#F15A22",
  glass: "#CFE3F5",
  wheel: "#0a0f18",
};

// Top-down silhouettes (front of vehicle points up at rotation 0).
const SHAPES = {
  pickup: { cab: { y: 6, h: 12, w: 16 }, body: { y: 18, h: 18, w: 17 } },
  van: { cab: { y: 5, h: 9, w: 18 }, body: { y: 14, h: 25, w: 20 } },
  truck: { cab: { y: 5, h: 11, w: 17 }, body: { y: 16, h: 23, w: 21 } },
  trailer: { cab: { y: 6, h: 9, w: 15 }, body: { y: 15, h: 27, w: 23 } },
};

/**
 * Map a vehicle_type (code/name from the API) to a silhouette kind.
 * Falls back to a van when the type is unknown.
 */
export function vehicleKindFromType(code, name) {
  const key = `${code || ""} ${name || ""}`.toLowerCase();
  if (key.includes("trailer") || key.includes("semi")) return "trailer";
  if (key.includes("lorry") || key.includes("truck")) return "truck";
  if (key.includes("pickup")) return "pickup";
  if (key.includes("van")) return "van";
  return "van";
}

export function vehicleKindFromVehicle(vehicle) {
  return vehicleKindFromType(vehicle?.vehicle_type?.code, vehicle?.vehicle_type?.name);
}

// Representative art for custom vehicles that are not in the catalog.
const TYPE_ICONS = {
  boda_boda: ["Bajaj", "Boxer 150 HD"],
  tuk_tuk: ["Bajaj", "RE Compact"],
  matatu: ["Toyota", "Hiace Matatu"],
  pickup: ["Toyota", "Hilux"],
  van: ["Toyota", "Hiace"],
  light_truck: ["Isuzu", "NPR"],
  lorry: ["Isuzu", "FRR"],
  trailer: ["Isuzu", "EXZ"],
};

/** Catalog icon for a registered vehicle, falling back to its type. */
export function vehicleIconFromVehicle(vehicle) {
  if (!vehicle) return null;
  const exact = vehicleIconSrc(vehicle.make?.trim(), vehicle.model?.trim());
  if (exact) return exact;
  const fallback = TYPE_ICONS[vehicle.vehicle_type_code || vehicle.vehicle_type?.code];
  return fallback ? vehicleIconSrc(...fallback) : null;
}

export const DEFAULT_VEHICLE_ICON = vehicleIconSrc(...TYPE_ICONS.van);

export function pickPrimaryVehicle(vehicles = []) {
  return (
    vehicles.find((v) => vehicleIconSrc(v.make?.trim(), v.model?.trim())) ||
    vehicles.find((v) => v.vehicle_type) ||
    vehicles[0] ||
    null
  );
}

/** Loads the signed-in driver's primary vehicle. */
export async function fetchPrimaryVehicle() {
  const res = await fetch("/api/drivers/me", {
    headers: sessionAuthHeaders({ json: false }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const vehicles =
    data?.data?.owned_transporters?.flatMap((t) => t.vehicles || []) || [];
  return pickPrimaryVehicle(vehicles);
}

/** Heading in degrees while the driver is actually moving; otherwise keeps last heading. */
export function useTravelHeading(location) {
  const [heading, setHeading] = useState(0);
  useEffect(() => {
    if (location && Number.isFinite(location.heading) && (location.speed ?? 0) > 0.8) {
      setHeading(location.heading);
    }
  }, [location]);
  return heading;
}

export function vehicleSvg(kind) {
  const s = SHAPES[kind] || SHAPES.van;
  const cabX = 22 - s.cab.w / 2;
  const bodyX = 22 - s.body.w / 2;
  const frontY = s.cab.y + s.cab.h - 3;
  const rearY = s.body.y + s.body.h - 8;
  const wheel = (x, y) =>
    `<rect x="${x}" y="${y}" width="3.5" height="7" rx="1.2" fill="${PALETTE.wheel}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44" width="44" height="44">
    ${wheel(cabX - 2.5, frontY)}${wheel(cabX + s.cab.w - 1, frontY)}
    ${wheel(bodyX - 2.5, rearY)}${wheel(bodyX + s.body.w - 1, rearY)}
    <rect x="${bodyX}" y="${s.body.y}" width="${s.body.w}" height="${s.body.h}" rx="3"
      fill="${PALETTE.body}" stroke="#ffffff" stroke-width="1.4"/>
    <rect x="${cabX}" y="${s.cab.y}" width="${s.cab.w}" height="${s.cab.h}" rx="3.5"
      fill="${PALETTE.body}" stroke="#ffffff" stroke-width="1.4"/>
    <rect x="${cabX + 2.5}" y="${s.cab.y + 1.8}" width="${s.cab.w - 5}" height="${s.cab.h * 0.42}" rx="1.5"
      fill="${PALETTE.glass}"/>
    <rect x="${bodyX + 3}" y="${s.body.y + 3}" width="${s.body.w - 6}" height="2" rx="1"
      fill="${PALETTE.accent}"/>
  </svg>`;
}

/** Side-view art faces left; mirror it when travelling east. */
function sideViewTransform(angleDeg, current = "scaleX(1)") {
  const a = ((angleDeg % 360) + 360) % 360;
  if (a > 15 && a < 165) return "scaleX(-1)";
  if (a > 195 && a < 345) return "scaleX(1)";
  return current;
}

function buildModelVehicleIcon(src, angleDeg) {
  const w = 72;
  const h = 48;
  return L.divIcon({
    className: "lodit-driver-vehicle-marker",
    html: `<div style="position:relative;width:${w}px;height:${h}px;">
      <div style="position:absolute;left:12px;right:12px;bottom:0;height:14px;border-radius:50%;background:rgba(241,90,34,.28);box-shadow:0 0 0 4px rgba(241,90,34,.14);"></div>
      <img data-vehicle-flip src="${src}" alt="" draggable="false" style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;max-width:none;transform:${sideViewTransform(angleDeg)};filter:drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1.5px #fff) drop-shadow(0 4px 4px rgba(8,22,43,.35));"/>
    </div>`,
    iconSize: [w, h],
    iconAnchor: [w / 2, h - 7],
    popupAnchor: [0, -(h - 7)],
  });
}

function buildVehicleIcon(kind, angleDeg, iconSrc) {
  if (iconSrc) return buildModelVehicleIcon(iconSrc, angleDeg);
  return L.divIcon({
    className: "lodit-driver-vehicle-marker",
    html: `<div style="position:relative;width:52px;height:52px;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(241,90,34,.18);box-shadow:0 0 0 5px rgba(241,90,34,.1);"></div>
      <div data-vehicle-rot style="position:absolute;left:4px;top:4px;width:44px;height:44px;transform:rotate(${angleDeg}deg);transition:transform .25s linear;filter:drop-shadow(0 6px 8px rgba(8,22,43,.35));">${vehicleSvg(kind)}</div>
    </div>`,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
    popupAnchor: [0, -22],
  });
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad) {
  return (rad * 180) / Math.PI;
}

function haversineM(a, b) {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function bearingDeg(a, b) {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function normalizeLine(routeLine) {
  if (!Array.isArray(routeLine) || routeLine.length < 2) return [];
  return routeLine
    .map((p) => {
      if (Array.isArray(p) && p.length >= 2) {
        const lat = Number(p[0]);
        const lng = Number(p[1]);
        return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
      }
      if (p && Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
        return { lat: Number(p.lat), lng: Number(p.lng) };
      }
      return null;
    })
    .filter(Boolean);
}

/** Project a GPS point onto the nearest road segment of the route. */
function snapToRoute(point, line) {
  if (!line.length) return null;
  if (line.length === 1) {
    return { ...line[0], segIndex: 0, t: 0, distM: 0, offsetM: haversineM(point, line[0]) };
  }

  let best = null;
  let traveled = 0;

  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const segLen = Math.max(haversineM(a, b), 0.01);

    // Local ENU-ish projection for short segments.
    const ax = 0;
    const ay = 0;
    const bx = (b.lng - a.lng) * Math.cos(toRad(a.lat));
    const by = b.lat - a.lat;
    const px = (point.lng - a.lng) * Math.cos(toRad(a.lat));
    const py = point.lat - a.lat;
    const denom = bx * bx + by * by || 1e-12;
    const t = Math.max(0, Math.min(1, (px * bx + py * by) / denom));
    const lat = a.lat + (b.lat - a.lat) * t;
    const lng = a.lng + (b.lng - a.lng) * t;
    const snapped = { lat, lng };
    const offsetM = haversineM(point, snapped);
    const distM = traveled + segLen * t;

    if (!best || offsetM < best.offsetM) {
      best = { lat, lng, segIndex: i, t, distM, offsetM };
    }
    traveled += segLen;
  }

  return best;
}

/** Build the road path from one snapped point to a later snapped point. */
function pathAlongRoute(line, fromSnap, toSnap) {
  if (!fromSnap || !toSnap || line.length < 2) {
    return [fromSnap || toSnap].filter(Boolean);
  }

  // If GPS jumped backward a bit, still move forward on the line when possible.
  let start = fromSnap;
  let end = toSnap;
  if (end.distM + 8 < start.distM) {
    // Large backward jump (reroute / new polyline) — just go to the new snap.
    return [{ lat: end.lat, lng: end.lng }];
  }

  const points = [{ lat: start.lat, lng: start.lng }];
  for (let i = start.segIndex + 1; i <= end.segIndex; i++) {
    points.push(line[i]);
  }
  points.push({ lat: end.lat, lng: end.lng });

  // Drop tiny duplicates.
  const cleaned = [];
  for (const p of points) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || haversineM(prev, p) > 0.4) cleaned.push(p);
  }
  return cleaned.length ? cleaned : [{ lat: end.lat, lng: end.lng }];
}

function setMarkerHeading(marker, angleRef, nextDeg) {
  if (!Number.isFinite(nextDeg)) return;
  const cur = angleRef.current;
  const diff = ((((nextDeg - cur) % 360) + 540) % 360) - 180;
  angleRef.current = cur + diff;
  const root = marker?.getElement();
  const el = root?.querySelector("[data-vehicle-rot]");
  if (el) el.style.transform = `rotate(${angleRef.current}deg)`;
  const flip = root?.querySelector("[data-vehicle-flip]");
  if (flip) flip.style.transform = sideViewTransform(angleRef.current, flip.style.transform);
}

/**
 * Vehicle-shaped live marker.
 * When `routeLine` is provided, snaps GPS to that road polyline and glides along it (Uber-style).
 * Without a route, falls back to a straight glide between fixes.
 */
export default function LiveVehicleMarker({
  latitude,
  longitude,
  kind = "van",
  /** Catalog model icon URL; replaces the top-down silhouette when set. */
  iconSrc = null,
  heading = 0,
  popupHtml = "",
  /** Glide duration between GPS fixes (ms). */
  glideMs = 900,
  /** Active road polyline [[lat,lng], ...] — vehicle follows this instead of jumping. */
  routeLine = null,
  /** Ignore GPS more than this many meters off the route (keep last on-road spot). */
  maxSnapOffsetM = 120,
  /** Fires as the on-road (or gliding) display position updates — for Uber-style follow-cam. */
  onDisplayPosition = null,
}) {
  const map = useMap();
  const markerRef = useRef(null);
  const posRef = useRef({ lat: latitude, lng: longitude });
  const angleRef = useRef(Number.isFinite(heading) ? heading : 0);
  const frameRef = useRef(0);
  const snapRef = useRef(null);
  /** Road geometry we animate on (kept while remaining-route polylines refresh). */
  const animLineRef = useRef([]);
  const latestRouteRef = useRef([]);
  const onDisplayRef = useRef(onDisplayPosition);
  onDisplayRef.current = onDisplayPosition;

  const emitDisplay = (lat, lng, headingDeg) => {
    onDisplayRef.current?.({
      latitude: lat,
      longitude: lng,
      heading: headingDeg,
    });
  };

  // Create the marker once per map instance.
  useEffect(() => {
    const marker = L.marker([latitude, longitude], {
      icon: buildVehicleIcon(kind, angleRef.current, iconSrc),
      zIndexOffset: 1000,
      keyboard: false,
    }).addTo(map);
    marker.bindPopup(popupHtml || "");
    markerRef.current = marker;
    emitDisplay(latitude, longitude, angleRef.current);
    return () => {
      cancelAnimationFrame(frameRef.current);
      marker.remove();
      markerRef.current = null;
    };
    // Position/kind/popup are synced by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    markerRef.current?.setIcon(buildVehicleIcon(kind, angleRef.current, iconSrc));
  }, [kind, iconSrc]);

  // External heading only when not road-following (road anim sets heading itself).
  useEffect(() => {
    const line = normalizeLine(routeLine);
    if (line.length >= 2) return;
    setMarkerHeading(markerRef.current, angleRef, heading);
  }, [heading, routeLine]);

  useEffect(() => {
    markerRef.current?.setPopupContent(popupHtml || "");
  }, [popupHtml]);

  // Lock a stable corridor for snapping. Only replace on dest change / hard off-route.
  useEffect(() => {
    const next = normalizeLine(routeLine);
    latestRouteRef.current = next;
    if (next.length < 2) return;
    if (!animLineRef.current.length) {
      animLineRef.current = next;
      snapRef.current = null;
      return;
    }
    const curEnd = animLineRef.current[animLineRef.current.length - 1];
    const nextEnd = next[next.length - 1];
    const sameDest = haversineM(curEnd, nextEnd) < 120;
    if (!sameDest) {
      animLineRef.current = next;
      snapRef.current = null;
    }
  }, [routeLine]);

  // Glide along the locked road corridor (Uber). routeLine changes must NOT cancel this.
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;

    const gps = { lat: latitude, lng: longitude };
    let line = animLineRef.current.length >= 2 ? animLineRef.current : normalizeLine(routeLine);
    if (line.length >= 2 && !animLineRef.current.length) animLineRef.current = line;

    let path;
    if (line.length >= 2) {
      let snap = snapToRoute(gps, line);
      if ((!snap || snap.offsetM > maxSnapOffsetM) && latestRouteRef.current.length >= 2) {
        // True off-route → adopt reroute corridor once.
        line = latestRouteRef.current;
        animLineRef.current = line;
        snapRef.current = null;
        snap = snapToRoute(gps, line);
      }

      if (snap && snap.offsetM <= maxSnapOffsetM * 1.35) {
        const prevSnap = snapRef.current || snapToRoute(posRef.current, line) || snap;
        // Never animate backward along the corridor.
        const forward =
          snap.distM >= (prevSnap.distM || 0) - 3
            ? snap
            : prevSnap;
        snapRef.current = forward;
        path = pathAlongRoute(line, prevSnap, forward);
      } else {
        // Last resort: still don't teleport — ease toward GPS.
        path = [posRef.current, gps];
      }
    } else {
      path = [posRef.current, gps];
    }

    const samples = [];
    let total = 0;
    samples.push({ ...path[0], d: 0 });
    for (let i = 1; i < path.length; i++) {
      total += haversineM(path[i - 1], path[i]);
      samples.push({ ...path[i], d: total });
    }
    if (total < 0.75) return undefined;

    const start = performance.now();
    // Pace by road distance so multi-km demo steps still follow every bend.
    const duration = Math.max(
      600,
      Math.min(Math.max(Number(glideMs) || 900, 280 + total * 28), 8000)
    );
    cancelAnimationFrame(frameRef.current);

    const pointAtDistance = (dist) => {
      const d = Math.max(0, Math.min(total, dist));
      for (let i = 1; i < samples.length; i++) {
        if (samples[i].d >= d) {
          const a = samples[i - 1];
          const b = samples[i];
          const span = Math.max(b.d - a.d, 0.01);
          const u = (d - a.d) / span;
          return {
            lat: a.lat + (b.lat - a.lat) * u,
            lng: a.lng + (b.lng - a.lng) * u,
            heading: bearingDeg(a, b),
          };
        }
      }
      const last = samples[samples.length - 1];
      const prev = samples[samples.length - 2] || last;
      return { lat: last.lat, lng: last.lng, heading: bearingDeg(prev, last) };
    };

    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const e = 1 - (1 - t) ** 2;
      const cur = pointAtDistance(total * e);
      posRef.current = { lat: cur.lat, lng: cur.lng };
      marker.setLatLng([cur.lat, cur.lng]);
      setMarkerHeading(marker, angleRef, cur.heading);
      emitDisplay(cur.lat, cur.lng, cur.heading);
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
    // Intentionally omit routeLine — corridor lock is handled above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude, glideMs, maxSnapOffsetM]);

  return null;
}

/**
 * Polyline the vehicle must snap to (stable corridor).
 * After pickup this is pickup→drop-off, NOT the shrinking remaining line.
 */
export function navigationRouteLine(route) {
  if (!route) return null;
  if (route.nav_line?.length > 1) return route.nav_line;
  if (route.phase === "to_dropoff") {
    if (route.pickup_to_dropoff?.length > 1) return route.pickup_to_dropoff;
    if (route.to_dropoff?.length > 1) return route.to_dropoff;
    return null;
  }
  if (route.to_pickup?.length > 1) return route.to_pickup;
  return null;
}

/** Drawn “ahead” line (may be remaining). Falls back to snap corridor. */
export function navigationDrawLine(route) {
  if (!route) return null;
  if (route.phase === "to_dropoff" && route.to_dropoff?.length > 1) return route.to_dropoff;
  return navigationRouteLine(route);
}
