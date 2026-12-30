import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { sessionAuthHeaders } from "../../auth/sessionAuth";
import { vehicleIconSrc } from "../../utils/vehicleIcons.generated";
import { TOP_VIEW_ICONS, TOP_VIEW_MODELS } from "../../utils/topViewIcons.generated";

/**
 * Map a vehicle_type (code/name from the API) to an overhead icon.
 * Falls back to a van when the type is unknown.
 */
export function vehicleKindFromType(code, name) {
  if (TOP_VIEW_ICONS[code]) return code;
  const key = `${code || ""} ${name || ""}`.toLowerCase();
  if (/boda|motor|bike/.test(key)) return "boda_boda";
  if (/tuk|rickshaw/.test(key)) return "tuk_tuk";
  if (/trailer|semi|prime/.test(key)) return "trailer";
  if (/light.?truck/.test(key)) return "light_truck";
  if (/lorry|truck/.test(key)) return "lorry";
  if (key.includes("pickup")) return "pickup";
  if (key.includes("matatu")) return "matatu";
  return "van";
}

export function vehicleKindFromVehicle(vehicle) {
  const src = vehicleIconSrc(vehicle?.make?.trim(), vehicle?.model?.trim());
  const model = src?.split("/").pop().replace(".svg", "");
  return (
    TOP_VIEW_MODELS[model] ||
    vehicleKindFromType(
      vehicle?.vehicle_type_code || vehicle?.vehicle_type?.code,
      vehicle?.vehicle_type_name || vehicle?.vehicle_type?.name
    )
  );
}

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

/** Overhead art with the front pointing north. */
export function vehicleSvg(kind) {
  return TOP_VIEW_ICONS[kind] || TOP_VIEW_ICONS.van;
}

function buildVehicleIcon(kind, angleDeg) {
  const size = 56;
  return L.divIcon({
    className: "lodit-driver-vehicle-marker",
    html: `<div style="position:relative;width:${size}px;height:${size}px;">
      <div style="position:absolute;inset:4px;border-radius:50%;background:rgba(241,90,34,.16);box-shadow:0 0 0 4px rgba(241,90,34,.1);"></div>
      <div data-vehicle-rot style="position:absolute;inset:0;transform:rotate(${angleDeg}deg);filter:drop-shadow(0 2px 3px rgba(8,22,43,.4));">${vehicleSvg(kind).replace('width="64" height="64"', `width="${size}" height="${size}"`)}</div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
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

/** Snap only this close to the road; farther away the raw GPS is shown. */
const SNAP_M = 60;
/** Backward movement below this is treated as GPS jitter. */
const JITTER_M = 25;
/** Routes shorter than this would pin the vehicle to one spot. */
const MIN_ROAD_M = 150;
const JUMP_M = 1000;

function lineLength(line) {
  let total = 0;
  for (let i = 1; i < line.length; i++) total += haversineM(line[i - 1], line[i]);
  return total;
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

/** Build the road path between two snapped points, in either direction. */
function pathAlongRoute(line, from, to) {
  const points = [{ lat: from.lat, lng: from.lng }];
  if (to.distM >= from.distM) {
    for (let i = from.segIndex + 1; i <= to.segIndex; i++) points.push(line[i]);
  } else {
    for (let i = from.segIndex; i > to.segIndex; i--) points.push(line[i]);
  }
  points.push({ lat: to.lat, lng: to.lng });
  return points;
}

/** Signed shortest turn from one heading to another. */
function turnBetween(from, to) {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

function setMarkerHeading(marker, angleRef, nextDeg) {
  if (!Number.isFinite(nextDeg)) return;
  angleRef.current += turnBetween(angleRef.current, nextDeg);
  const el = marker?.getElement()?.querySelector("[data-vehicle-rot]");
  if (el) el.style.transform = `rotate(${angleRef.current}deg)`;
}

/** Direction of the road just ahead of a snapped point. */
function roadHeading(line, snap) {
  for (let i = snap.segIndex + 1; i < line.length; i++) {
    if (haversineM(snap, line[i]) > 15 || i === line.length - 1) {
      return haversineM(snap, line[i]) > 1 ? bearingDeg(snap, line[i]) : null;
    }
  }
  return null;
}

/** Moves no vehicle could make between two fixes are shown at once. */
function isTeleport(meters, gapMs) {
  if (meters > JUMP_M) return true;
  return meters > 250 && meters / (Math.max(gapMs, 1000) / 1000) > 70;
}

/**
 * Overhead vehicle marker that turns with the direction of travel.
 * Near `routeLine` it follows the road both ways; elsewhere it glides
 * straight between fixes.
 */
export default function LiveVehicleMarker({
  latitude,
  longitude,
  kind = "van",
  heading = 0,
  popupHtml = "",
  /** Longest glide between GPS fixes (ms). Shorter gaps glide faster. */
  glideMs = 900,
  /** Active road polyline [[lat,lng], ...]. */
  routeLine = null,
  /** GPS farther than this from the route is shown where it really is. */
  maxSnapOffsetM = SNAP_M,
  /** Fires as the display position updates, for a follow camera. */
  onDisplayPosition = null,
}) {
  const map = useMap();
  const markerRef = useRef(null);
  const posRef = useRef({ lat: latitude, lng: longitude });
  const angleRef = useRef(Number.isFinite(heading) ? heading : 0);
  const facedRef = useRef(false);
  const frameRef = useRef(0);
  const snapRef = useRef(null);
  /** Road geometry we animate on (kept while remaining-route polylines refresh). */
  const animLineRef = useRef([]);
  const latestRouteRef = useRef([]);
  const lastFixRef = useRef({ at: 0, pos: { lat: latitude, lng: longitude } });
  const onDisplayRef = useRef(onDisplayPosition);
  onDisplayRef.current = onDisplayPosition;

  const emitDisplay = (lat, lng, headingDeg) => {
    onDisplayRef.current?.({ latitude: lat, longitude: lng, heading: headingDeg });
  };

  // Create the marker once per map instance.
  useEffect(() => {
    const marker = L.marker([latitude, longitude], {
      icon: buildVehicleIcon(kind, angleRef.current),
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
    markerRef.current?.setIcon(buildVehicleIcon(kind, angleRef.current));
  }, [kind]);

  // Device heading is only a starting point; movement sets it afterwards.
  useEffect(() => {
    if (!facedRef.current && heading) setMarkerHeading(markerRef.current, angleRef, heading);
  }, [heading]);

  useEffect(() => {
    markerRef.current?.setPopupContent(popupHtml || "");
  }, [popupHtml]);

  // Keep one corridor while the remaining route shrinks; adopt reroutes.
  useEffect(() => {
    const next = normalizeLine(routeLine);
    latestRouteRef.current = next;
    const cur = animLineRef.current;
    if (next.length < 2 || !cur.length) {
      animLineRef.current = next;
      snapRef.current = null;
    } else {
      const sameEnd = haversineM(cur[cur.length - 1], next[next.length - 1]) < 30;
      const mid = next[Math.floor(next.length / 2)];
      if (!sameEnd || snapToRoute(mid, cur).offsetM > SNAP_M) {
        animLineRef.current = next;
        snapRef.current = null;
      } else if (snapToRoute(next[0], cur).offsetM > SNAP_M) {
        // The driver went back past where this corridor began.
        animLineRef.current = next;
        snapRef.current = null;
      }
    }
    if (!facedRef.current && animLineRef.current.length >= 2) {
      const snap = snapToRoute(posRef.current, animLineRef.current);
      const deg = snap.offsetM <= maxSnapOffsetM ? roadHeading(animLineRef.current, snap) : null;
      if (deg != null) {
        facedRef.current = true;
        setMarkerHeading(markerRef.current, angleRef, deg);
      }
    }
  }, [routeLine, maxSnapOffsetM]);

  // Glide between fixes. routeLine changes must NOT cancel this.
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const gps = { lat: latitude, lng: longitude };
    const lastFix = lastFixRef.current;
    const moved = haversineM(lastFix.pos, gps);
    if (moved < 0.5) return;
    const now0 = performance.now();
    const gap = lastFix.at ? now0 - lastFix.at : 0;
    lastFixRef.current = { at: now0, pos: gps };

    const from = posRef.current;
    let line = animLineRef.current;
    let path = [from, gps];
    let target = gps;
    let facing = null;

    if (line.length >= 2) {
      let snap = snapToRoute(gps, line);
      if (snap.offsetM > maxSnapOffsetM && latestRouteRef.current.length >= 2) {
        line = animLineRef.current = latestRouteRef.current;
        snap = snapToRoute(gps, line);
        snapRef.current = null;
      }
      if (snap.offsetM <= maxSnapOffsetM) {
        const prev = snapToRoute(from, line);
        const back = (snapRef.current || prev).distM - snap.distM;
        // A jittery fix leaves the current glide running.
        if (back > 0.5 && back <= JITTER_M) return;
        snapRef.current = snap;
        target = { lat: snap.lat, lng: snap.lng };
        facing = roadHeading(line, snap);
        const along = Math.abs(snap.distM - prev.distM);
        // A route that doubles back can match the wrong pass.
        const sane = along <= haversineM(prev, snap) * 3 + 100;
        path =
          prev.offsetM <= maxSnapOffsetM && sane
            ? [from, ...pathAlongRoute(line, prev, snap)]
            : [from, target];
      } else {
        snapRef.current = null;
      }
    }

    const cap = Math.min(Math.max(Number(glideMs) || 900, 600), 8000);
    if (isTeleport(moved, gap || cap)) {
      cancelAnimationFrame(frameRef.current);
      posRef.current = target;
      marker.setLatLng([target.lat, target.lng]);
      facedRef.current = facing != null;
      if (facing != null) setMarkerHeading(marker, angleRef, facing);
      emitDisplay(target.lat, target.lng, angleRef.current);
      return;
    }

    const samples = [{ ...path[0], d: 0 }];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const len = haversineM(path[i - 1], path[i]);
      if (len < 0.01) continue;
      total += len;
      samples.push({ ...path[i], d: total });
    }
    if (total < 0.75) return;
    cancelAnimationFrame(frameRef.current);

    // Fill the gap until the next fix so the vehicle keeps moving.
    const duration = Math.max(600, Math.min(gap || cap, cap));

    const pointAt = (dist) => {
      const d = Math.max(0, Math.min(total, dist));
      let i = 1;
      while (i < samples.length - 1 && samples[i].d < d) i++;
      const a = samples[i - 1];
      const b = samples[i];
      const u = (d - a.d) / (b.d - a.d);
      return { lat: a.lat + (b.lat - a.lat) * u, lng: a.lng + (b.lng - a.lng) * u };
    };

    let before = now0;
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - now0) / duration));
      const d = total * t;
      const cur = pointAt(d);
      posRef.current = cur;
      marker.setLatLng([cur.lat, cur.lng]);
      if (total >= 4) {
        // Look along a short stretch so tiny segments don't twitch the icon.
        const a = pointAt(Math.min(d, total - 12));
        const b = pointAt(Math.min(d, total - 12) + 12);
        const turn = turnBetween(angleRef.current, bearingDeg(a, b));
        const ease = facedRef.current ? Math.min(1, Math.max(0, now - before) / 220) : 1;
        facedRef.current = true;
        setMarkerHeading(marker, angleRef, angleRef.current + turn * ease);
      }
      before = now;
      emitDisplay(cur.lat, cur.lng, angleRef.current);
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude, glideMs, maxSnapOffsetM]);

  return null;
}

/**
 * Polyline the vehicle must snap to (stable corridor).
 * After pickup this is pickup→drop-off, NOT the shrinking remaining line.
 */
export function navigationRouteLine(route) {
  const line = corridorOf(route);
  if (!line || route.provider === "straight") return null;
  return lineLength(normalizeLine(line)) >= MIN_ROAD_M ? line : null;
}

function corridorOf(route) {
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
  return corridorOf(route);
}
