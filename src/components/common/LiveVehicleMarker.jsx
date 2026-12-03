import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";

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

/** Loads the signed-in driver's primary vehicle and returns its silhouette kind. */
export async function fetchPrimaryVehicleKind() {
  const token = localStorage.getItem("token");
  const res = await fetch("/api/drivers/me", {
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const vehicles =
    data?.data?.owned_transporters?.flatMap((t) => t.vehicles || []) || [];
  if (!vehicles.length) return null;
  return vehicleKindFromVehicle(vehicles.find((v) => v.vehicle_type) || vehicles[0]);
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

function buildVehicleIcon(kind, angleDeg) {
  return L.divIcon({
    className: "lodit-driver-vehicle-marker",
    html: `<div style="position:relative;width:52px;height:52px;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(241,90,34,.18);box-shadow:0 0 0 5px rgba(241,90,34,.1);"></div>
      <div data-vehicle-rot style="position:absolute;left:4px;top:4px;width:44px;height:44px;transform:rotate(${angleDeg}deg);transition:transform .45s ease;filter:drop-shadow(0 6px 8px rgba(8,22,43,.35));">${vehicleSvg(kind)}</div>
    </div>`,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
    popupAnchor: [0, -22],
  });
}

/**
 * Vehicle-shaped live marker. Glides between GPS updates and rotates to the travel heading.
 * Renders into the parent react-leaflet MapContainer.
 */
export default function LiveVehicleMarker({
  latitude,
  longitude,
  kind = "van",
  heading = 0,
  popupHtml = "",
}) {
  const map = useMap();
  const markerRef = useRef(null);
  const posRef = useRef({ lat: latitude, lng: longitude });
  const angleRef = useRef(Number.isFinite(heading) ? heading : 0);
  const frameRef = useRef(0);

  // Create the marker once per map instance.
  useEffect(() => {
    const marker = L.marker([latitude, longitude], {
      icon: buildVehicleIcon(kind, angleRef.current),
      zIndexOffset: 1000,
      keyboard: false,
    }).addTo(map);
    marker.bindPopup(popupHtml || "");
    markerRef.current = marker;
    return () => {
      cancelAnimationFrame(frameRef.current);
      marker.remove();
      markerRef.current = null;
    };
    // Position/kind/popup are synced by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Swap silhouette when the vehicle type changes.
  useEffect(() => {
    markerRef.current?.setIcon(buildVehicleIcon(kind, angleRef.current));
  }, [kind]);

  // Rotate smoothly along the shortest arc.
  useEffect(() => {
    const next = Number.isFinite(heading) ? heading : 0;
    const cur = angleRef.current;
    const diff = ((((next - cur) % 360) + 540) % 360) - 180;
    angleRef.current = cur + diff;
    const el = markerRef.current?.getElement()?.querySelector("[data-vehicle-rot]");
    if (el) el.style.transform = `rotate(${angleRef.current}deg)`;
  }, [heading]);

  // Keep popup text current.
  useEffect(() => {
    markerRef.current?.setPopupContent(popupHtml || "");
  }, [popupHtml]);

  // Glide from the previous GPS fix to the new one.
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
    const from = posRef.current;
    const to = { lat: latitude, lng: longitude };
    const start = performance.now();
    const duration = 900;
    cancelAnimationFrame(frameRef.current);
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const cur = {
        lat: from.lat + (to.lat - from.lat) * t,
        lng: from.lng + (to.lng - from.lng) * t,
      };
      posRef.current = cur;
      marker.setLatLng([cur.lat, cur.lng]);
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
  }, [latitude, longitude]);

  return null;
}
