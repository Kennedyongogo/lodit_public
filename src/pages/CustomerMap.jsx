import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Stack,
  Chip,
  Alert,
  Paper,
  Skeleton,
  Typography,
} from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import { HOME } from "../components/Home/homeShared";
import BasemapLayer, { BasemapSwitch } from "../components/common/Basemap";
import LiveVehicleMarker, {
  navigationDrawLine,
  navigationRouteLine,
  vehicleKindFromVehicle,
  vehicleSvg,
} from "../components/common/LiveVehicleMarker";
import {
  pickupPinIcon,
  dropoffPinIcon,
  TO_PICKUP_COLOR,
  TRIP_COLOR,
} from "../components/common/JobRoute";
import { sessionAuthHeaders, getUser, hasSession } from "../auth/sessionAuth";
import { getRealtimeSocket } from "../hooks/realtimeSocket";
import { hashId, spreadDrivers } from "../utils/spreadMarkers";

const KENYA_CENTER = [-0.0236, 37.9062];
const KENYA_ZOOM = 6;
/** Effectively unlimited zoom (tiles overzoom past OSM native ~19). */
const MAP_MAX_ZOOM = 28;
const LOCATION_PUSH_MS = 20000;
/** Uber-style: poll often; socket patches arrive between polls. */
const TRACKING_POLL_MS = 3000;
const PRESENCE_POLL_MS = 12000;

function bearingDeg(fromLat, fromLng, toLat, toLng) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const φ1 = toRad(fromLat);
  const φ2 = toRad(toLat);
  const Δλ = toRad(toLng - fromLng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function escapeAttr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** Customer location pin: their profile photo, or an illustrated person. */
function buildCustomerIcon(photo) {
  const avatar = "/images/customer-avatar.svg";
  const img = (src) =>
    `<img src="${escapeAttr(src)}" alt="" draggable="false" onerror="this.style.display='none'" style="position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover;"/>`;
  return new L.DivIcon({
    className: "lodit-customer-me-marker",
    html: `
      <div style="position:relative;width:48px;height:58px;">
        <span class="lodit-me-pulse"></span>
        <span style="position:absolute;left:19px;top:49px;width:10px;height:10px;box-sizing:border-box;border-radius:50%;background:#F15A22;border:2px solid #fff;box-shadow:0 1px 3px rgba(6,20,40,.4);"></span>
        <div style="position:absolute;left:18px;top:34px;width:12px;height:12px;background:#0B1F3A;transform:rotate(45deg);border-radius:2px;"></div>
        <div style="position:absolute;left:2px;top:0;width:44px;height:44px;box-sizing:border-box;border-radius:50%;background:#fff;padding:2px;border:2px solid #0B1F3A;box-shadow:0 6px 14px rgba(6,20,40,.35);">
          <div style="position:relative;width:100%;height:100%;border-radius:50%;overflow:hidden;background:#FFE6D6;">
            ${img(avatar)}
            ${photo ? img(photo) : ""}
          </div>
        </div>
      </div>
    `,
    iconSize: [48, 58],
    iconAnchor: [24, 54],
    popupAnchor: [0, -52],
  });
}

const driverIconCache = new Map();

function driverVehicleIcon(vehicle) {
  const kind = vehicleKindFromVehicle(vehicle);
  if (driverIconCache.has(kind)) return driverIconCache.get(kind);
  const size = 44;
  const src = `data:image/svg+xml,${encodeURIComponent(vehicleSvg(kind))}`;
  const icon = new L.DivIcon({
    className: "lodit-customer-vehicle-marker",
    html: `<div class="lodit-vehicle-turn">
      <div class="lodit-vehicle-motion">
        <img src="${src}" alt="" draggable="false" style="display:block;width:${size}px;height:${size}px;max-width:none;filter:drop-shadow(0 1px 2px rgba(8,22,43,.4));"/>
      </div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -16],
  });
  driverIconCache.set(kind, icon);
  return icon;
}

/** Follow pans to you but never lowers zoom, and only boosts once when follow turns on. */
function FitToMe({ me, enabled }) {
  const map = useMap();
  const followArmed = useRef(false);

  useEffect(() => {
    if (!enabled) {
      followArmed.current = false;
      return;
    }
    if (me?.latitude == null || me?.longitude == null) return;

    // Zoom in from the country view once; after that only pan.
    followArmed.current = true;
    if (map.getZoom() < 10) map.setView([me.latitude, me.longitude], 14, { animate: false });
    else map.panTo([me.latitude, me.longitude], { animate: true });
  }, [enabled, map, me]);

  return null;
}

/** Part of the map left clear of the tracking card and controls. */
function clearArea(map) {
  const { x, y } = map.getSize();
  const beside = x >= 700 || y < 500;
  const top = Math.min(beside ? 80 : 250, y * 0.4);
  const right = beside ? Math.min(340, x * 0.55) : 40;
  const bottom = Math.min(90, y * 0.25);
  return { top, right, bottom, left: 50 };
}

/** Frame the trip once per leg, then keep the delivery vehicle in view. */
function FollowTrackedDriver({ tracking, enabled }) {
  const map = useMap();
  const framed = useRef("");
  const trip = tracking.find(
    (item) => item.driver?.latitude != null && item.driver?.longitude != null
  );
  const target = trip?.driver;
  const tripRef = useRef(trip);
  tripRef.current = trip;
  const key = trip ? `${trip.booking_id}:${trip.route?.phase || trip.delivery_status}` : "";

  useEffect(() => {
    if (!enabled) framed.current = "";
    if (!enabled || target?.latitude == null || target?.longitude == null) return;
    const at = [target.latitude, target.longitude];
    const pad = clearArea(map);
    if (framed.current !== key || map.getZoom() < 10) {
      framed.current = key;
      const t = tripRef.current;
      const stop = t.route?.phase === "to_dropoff" ? t.dropoff : t.pickup;
      const points = stop ? [at, [stop.lat, stop.lng]] : [at];
      const ahead = navigationDrawLine(t.route);
      if (Array.isArray(ahead)) points.push(...ahead);
      map.fitBounds(L.latLngBounds(points), {
        maxZoom: 16,
        paddingTopLeft: [pad.left, pad.top],
        paddingBottomRight: [pad.right, pad.bottom],
        animate: false,
      });
      return;
    }
    const size = map.getSize();
    const p = map.latLngToContainerPoint(at);
    const slack = 10;
    const inside =
      p.x > pad.left - slack && p.x < size.x - pad.right + slack &&
      p.y > pad.top - slack && p.y < size.y - pad.bottom + slack;
    if (inside) return;
    const cx = (pad.left + size.x - pad.right) / 2;
    const cy = (pad.top + size.y - pad.bottom) / 2;
    map.panBy([p.x - cx, p.y - cy], { animate: true, duration: 1, easeLinearity: 1, noMoveStart: true });
  }, [enabled, map, key, target?.latitude, target?.longitude]);

  return null;
}

function mediaHref(url) {
  if (!url) return null;
  if (url.startsWith("http") || url.startsWith("blob:") || url.startsWith("data:")) return url;
  if (url.startsWith("/")) return url;
  return `/${url}`;
}

function DriverMarkerPopup({ driver }) {
  const vehicle = driver.vehicle || null;
  const vehicleLabel = [vehicle?.make, vehicle?.model].filter(Boolean).join(" ");
  const typeLabel = vehicle?.vehicle_type || null;
  const photo = mediaHref(vehicle?.image_url);

  return (
    <Box sx={{ minWidth: 185, maxWidth: 240, fontFamily: HOME.fontBody, color: HOME.navyDeep }}>
      {photo ? (
        <Box
          component="img"
          src={photo}
          alt={vehicleLabel || "Vehicle"}
          sx={{ display: "block", width: "100%", height: 96, objectFit: "cover", borderRadius: 1.5, mb: 1 }}
        />
      ) : null}
      <Box
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.6,
          px: 1,
          py: 0.2,
          borderRadius: 999,
          bgcolor: "rgba(241,90,34,0.12)",
          color: "#C44512",
          fontSize: "0.66rem",
          fontWeight: 800,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          mb: 0.6,
        }}
      >
        {typeLabel || "Driver"}
      </Box>
      <Box sx={{ fontWeight: 800, fontSize: "0.92rem", lineHeight: 1.25, mb: 0.35 }}>
        {driver.full_name}
      </Box>
      {vehicleLabel || vehicle?.registration_number ? (
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mb: 0.35 }}>
          {vehicleLabel ? (
            <Box sx={{ fontSize: "0.78rem", fontWeight: 600, color: HOME.navyDeep }}>
              {vehicleLabel}
            </Box>
          ) : null}
          {vehicle?.registration_number ? (
            <Box
              sx={{
                fontSize: "0.7rem",
                fontWeight: 700,
                px: 0.75,
                py: 0.15,
                borderRadius: 1,
                bgcolor: "#F1F4F9",
                color: HOME.navyDeep,
                border: "1px solid rgba(11,31,58,0.1)",
              }}
            >
              {vehicle.registration_number}
            </Box>
          ) : null}
        </Stack>
      ) : null}
      {driver.phone ? (
        <Box sx={{ fontSize: "0.76rem", color: HOME.inkMuted, mt: 0.25 }}>{driver.phone}</Box>
      ) : null}
    </Box>
  );
}

/** A nearby vehicle that glides between GPS updates and idles gently when parked. */
function GlidingVehicleMarker({ driver, position, scattered, zoom }) {
  const markerRef = useRef(null);
  const [initialPosition] = useState(position);
  const seed = hashId(driver.id);
  // Parked vehicles each face their own way until they move.
  const facingRef = useRef(Math.round((seed * 137.508) % 360));
  const movingRef = useRef(false);
  const motionRef = useRef(null);
  const icon = driverVehicleIcon(driver.vehicle);

  const gpsLat = Number(driver.latitude);
  const gpsLng = Number(driver.longitude);
  const [lat, lng] = position;

  const paintFacing = useCallback(() => {
    const turn = markerRef.current?.getElement()?.querySelector(".lodit-vehicle-turn");
    const root = turn?.querySelector(".lodit-vehicle-motion");
    if (!root) return;
    root.style.setProperty("--lodit-idle-ms", `${5000 + (seed % 3000)}ms`);
    root.style.setProperty("--lodit-idle-delay", `-${seed % 5000}ms`);
    root.classList.toggle("is-idle", !movingRef.current);
    root.classList.toggle("is-roaming", scattered);
    if (!turn.style.transform) {
      // Face the right way at once when the vehicle first appears.
      turn.style.transition = "none";
      turn.style.transform = `rotate(${facingRef.current}deg)`;
      void turn.offsetWidth;
      turn.style.transition = "";
    }
    turn.style.transform = `rotate(${facingRef.current}deg)`;
  }, [seed, scattered]);

  const place = useCallback((next) => {
    markerRef.current?.setLatLng(next);
  }, []);

  useEffect(() => {
    paintFacing();
  }, [icon, paintFacing]);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    const prev = motionRef.current;
    const gps = L.latLng(gpsLat, gpsLng);
    motionRef.current = { gps, zoom };
    if (!prev) return;

    const moved = prev.gps.distanceTo(gps);
    const to = L.latLng(lat, lng);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (moved > 5) {
      const next = bearingDeg(prev.gps.lat, prev.gps.lng, gps.lat, gps.lng);
      // Keep counting past 360 so the turn takes the short way round.
      facingRef.current += ((((next - facingRef.current) % 360) + 540) % 360) - 180;
    }

    const from = marker.getLatLng();
    if (prev.zoom !== zoom || reduced || moved > 5000 || from.distanceTo(to) < 0.5) {
      cancelAnimationFrame(prev.frame);
      movingRef.current = false;
      place(to);
      paintFacing();
      return;
    }

    cancelAnimationFrame(prev.frame);
    const travelling = moved > 5;
    const duration = travelling ? PRESENCE_POLL_MS * 0.85 : 700;
    const start = performance.now();
    movingRef.current = travelling || movingRef.current;
    paintFacing();
    const state = motionRef.current;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      place([from.lat + (to.lat - from.lat) * t, from.lng + (to.lng - from.lng) * t]);
      if (t < 1) {
        state.frame = requestAnimationFrame(step);
      } else {
        movingRef.current = false;
        paintFacing();
      }
    };
    state.frame = requestAnimationFrame(step);
  }, [gpsLat, gpsLng, lat, lng, zoom, place, paintFacing]);

  useEffect(() => () => {
    cancelAnimationFrame(motionRef.current?.frame);
    motionRef.current = null;
  }, []);

  return (
    <Marker ref={markerRef} position={initialPosition} icon={icon} zIndexOffset={300}>
      <Popup minWidth={180} maxWidth={240}>
        <DriverMarkerPopup driver={driver} />
      </Popup>
    </Marker>
  );
}

/** Nearby vehicles, scattered loosely where several share the same spot. */
function NearbyVehicleMarkers({ drivers, me }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  // Ignore GPS jitter so the vehicles around the customer stay put.
  const anchorRef = useRef(null);
  if (!me) anchorRef.current = null;
  else if (
    !anchorRef.current ||
    map.distance([anchorRef.current.latitude, anchorRef.current.longitude], [me.latitude, me.longitude]) > 40
  ) {
    anchorRef.current = me;
  }
  const anchor = anchorRef.current;

  const items = useMemo(
    () => spreadDrivers(map, drivers, anchor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, drivers, anchor, zoom]
  );

  return items.map(({ key, driver, position, scattered }) => (
    <GlidingVehicleMarker key={key} driver={driver} position={position} scattered={scattered} zoom={zoom} />
  ));
}

function trackingPhase(status, route) {
  if (status === "assigned" || route?.phase === "to_pickup") {
    return { label: "Driver heading to pickup", leg: "to_pickup" };
  }
  if (status === "picked_up" || status === "in_transit" || route?.phase === "to_dropoff") {
    return { label: "On the way to drop-off", leg: "to_dropoff" };
  }
  return { label: "Delivery in progress", leg: null };
}

/** Status card for one of the customer's deliveries that is in progress. */
function TrackingCard({ item }) {
  const driver = item.driver || {};
  const vehicle = driver.vehicle || null;
  const vehicleLabel = [vehicle?.make, vehicle?.model].filter(Boolean).join(" ");
  const phase = trackingPhase(item.delivery_status, item.route);
  const bookingLabel = item.booking_number || item.booking_id?.slice?.(0, 8) || null;
  const eta =
    phase.leg === "to_pickup"
      ? item.route?.to_pickup_minutes ?? item.route?.remaining_minutes
      : item.route?.to_dropoff_minutes ??
        item.route?.remaining_minutes ??
        item.route?.pickup_to_dropoff_minutes;
  const remainingKm =
    phase.leg === "to_pickup"
      ? item.route?.to_pickup_km ?? item.route?.remaining_km
      : item.route?.to_dropoff_km ?? item.route?.remaining_km ?? item.route?.pickup_to_dropoff_km;
  const updated = driver.last_location_at
    ? new Date(driver.last_location_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.25,
        borderRadius: 2,
        border: `1px solid ${HOME.border}`,
        bgcolor: "rgba(255,255,255,0.97)",
        boxShadow: HOME.shadowSm,
        fontFamily: HOME.fontBody,
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: "0.9rem", color: HOME.navyDeep }}>
            {phase.label}
          </Typography>
          {bookingLabel ? (
            <Typography sx={{ fontSize: "0.7rem", color: HOME.inkMuted, fontWeight: 600 }}>
              {bookingLabel}
            </Typography>
          ) : null}
        </Box>
        {eta != null || remainingKm != null ? (
          <Chip
            size="small"
            label={[
              remainingKm != null ? `${Number(remainingKm).toFixed(1)} km` : null,
              eta != null ? `~${Math.max(1, Math.round(Number(eta)))} min` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            sx={{
              fontWeight: 700,
              bgcolor:
                phase.leg === "to_dropoff" ? "rgba(241,90,34,0.12)" : "rgba(27,94,168,0.1)",
              color: phase.leg === "to_dropoff" ? TRIP_COLOR : TO_PICKUP_COLOR,
            }}
          />
        ) : null}
      </Stack>
      <Typography sx={{ fontSize: "0.82rem", color: HOME.navyDeep, mt: 0.5, fontWeight: 600 }}>
        {driver.full_name || "Your driver"}
        {vehicleLabel ? ` · ${vehicleLabel}` : ""}
      </Typography>
      {vehicle?.registration_number ? (
        <Typography sx={{ fontSize: "0.75rem", color: HOME.inkMuted }}>
          {vehicle.registration_number}
        </Typography>
      ) : null}
      <Typography sx={{ fontSize: "0.75rem", color: HOME.inkMuted, mt: 0.5 }}>
        {updated ? `Driver location updated ${updated}` : "Waiting for driver GPS…"}
      </Typography>
    </Paper>
  );
}

export default function CustomerMap() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getUser());
  const [myPhoto, setMyPhoto] = useState(() => user?.profile_image_url || null);
  const meIcon = useMemo(() => buildCustomerIcon(mediaHref(myPhoto)), [myPhoto]);
  const [drivers, setDrivers] = useState([]);
  const [meLocation, setMeLocation] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mapBase, setMapBase] = useState("map");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [followMe, setFollowMe] = useState(true);
  const [followDriver, setFollowDriver] = useState(true);
  const [tracking, setTracking] = useState([]);
  const prevDriverPosRef = useRef(new Map()); // booking_id -> {lat,lng,heading}

  useEffect(() => {
    let cancelled = false;
    let busy = false;
    const loadTracking = async () => {
      if (busy) return;
      busy = true;
      try {
        const res = await fetch("/api/jobs/customer/active", {
          headers: sessionAuthHeaders(),
          signal: AbortSignal.timeout?.(15000),
        });
        if (!res.ok) return;
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        const rows = body.data || [];
        setTracking((prev) =>
          rows.map((row) => {
            const old = prev.find((p) => p.booking_id === row.booking_id);
            // Preserve fresher socket coords if poll is slightly behind.
            if (
              old?.driver?.latitude != null &&
              row?.driver?.latitude != null &&
              old.driver.last_location_at &&
              row.driver.last_location_at &&
              new Date(old.driver.last_location_at) > new Date(row.driver.last_location_at)
            ) {
              return {
                ...row,
                driver: {
                  ...row.driver,
                  latitude: old.driver.latitude,
                  longitude: old.driver.longitude,
                  last_location_at: old.driver.last_location_at,
                  heading: old.driver.heading,
                },
              };
            }

            let heading = old?.driver?.heading ?? 0;
            const lat = row.driver?.latitude;
            const lng = row.driver?.longitude;
            if (lat != null && lng != null) {
              const prevPos =
                prevDriverPosRef.current.get(row.booking_id) ||
                (old?.driver?.latitude != null
                  ? { lat: old.driver.latitude, lng: old.driver.longitude }
                  : null);
              if (prevPos && (prevPos.lat !== lat || prevPos.lng !== lng)) {
                heading = bearingDeg(prevPos.lat, prevPos.lng, lat, lng);
              }
              prevDriverPosRef.current.set(row.booking_id, { lat, lng, heading });
            }

            return {
              ...row,
              driver: row.driver ? { ...row.driver, heading } : row.driver,
            };
          })
        );
      } catch {
        /* next poll retries */
      } finally {
        busy = false;
      }
    };
    void loadTracking();
    const timer = window.setInterval(loadTracking, TRACKING_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Live GPS from the driver phone → customer map (Uber-style).
  useEffect(() => {
    const socket = getRealtimeSocket();
    if (!socket) return undefined;

    const onDriverLocation = (payload) => {
      if (!payload?.booking_id || payload.latitude == null || payload.longitude == null) return;
      setTracking((prev) =>
        prev.map((item) => {
          if (item.booking_id !== payload.booking_id) return item;
          const prevPos = prevDriverPosRef.current.get(item.booking_id);
          let heading = item.driver?.heading ?? 0;
          if (prevPos && (prevPos.lat !== payload.latitude || prevPos.lng !== payload.longitude)) {
            heading = bearingDeg(prevPos.lat, prevPos.lng, payload.latitude, payload.longitude);
          }
          prevDriverPosRef.current.set(item.booking_id, {
            lat: payload.latitude,
            lng: payload.longitude,
            heading,
          });
          return {
            ...item,
            delivery_status: payload.delivery_status || item.delivery_status,
            driver: {
              ...(item.driver || {}),
              id: payload.driver_id || item.driver?.id,
              latitude: payload.latitude,
              longitude: payload.longitude,
              last_location_at: payload.last_location_at || new Date().toISOString(),
              heading,
            },
          };
        })
      );
    };

    socket.on("driver:location", onDriverLocation);
    return () => {
      socket.off("driver:location", onDriverLocation);
    };
  }, []);

  useEffect(() => {
    if (!hasSession() || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role && user.role !== "customer" && user.role !== "admin") {
      navigate("/", { replace: true });
    }
  }, [navigate, user]);

  const pushLocation = useCallback(async (latitude, longitude) => {
    const res = await fetch("/api/map/me/location", {
      method: "PATCH",
      headers: sessionAuthHeaders(),
      body: JSON.stringify({ latitude, longitude }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Unable to save location");
    }
    setLastSyncedAt(new Date());
  }, []);

  const loadPresence = useCallback(async () => {
    const res = await fetch("/api/map/presence", { headers: sessionAuthHeaders() });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Unable to load map presence");
    }
    setDrivers(data.data.drivers || []);
    if (data.data.me && "profile_image_url" in data.data.me) {
      setMyPhoto(data.data.me.profile_image_url || null);
    }
    if (data.data.me?.latitude != null && data.data.me?.longitude != null) {
      setMeLocation({
        latitude: data.data.me.latitude,
        longitude: data.data.me.longitude,
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        await loadPresence();
      } catch (error) {
        if (!cancelled) setGeoError(error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, PRESENCE_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [loadPresence]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported on this device.");
      return undefined;
    }

    let lastPush = 0;
    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        setMeLocation({ latitude, longitude });
        setGeoError("");

        const now = Date.now();
        if (now - lastPush < LOCATION_PUSH_MS) return;
        lastPush = now;
        try {
          await pushLocation(latitude, longitude);
          await loadPresence();
        } catch (error) {
          setGeoError(error.message);
        }
      },
      (error) => {
        setGeoError(error.message || "Unable to capture your location. Please allow location access.");
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 20000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [loadPresence, pushLocation]);

  const recenterOnMe = () => {
    if (!meLocation) return;
    setFollowDriver(false);
    setFollowMe(true);
  };

  const recenterOnDriver = () => {
    if (!tracking.length) return;
    setFollowMe(false);
    setFollowDriver(true);
  };

  // The driver assigned to one of my deliveries is drawn from the tracking data, not as a nearby driver.
  const trackedDriverIds = useMemo(
    () => new Set(tracking.map((item) => item.driver?.id).filter(Boolean)),
    [tracking]
  );
  const nearbyDrivers = useMemo(
    () => drivers.filter((driver) => !trackedDriverIds.has(driver.id)),
    [drivers, trackedDriverIds]
  );
  const driverCount = nearbyDrivers.length;

  // Fall back to the presence list when tracking data has no vehicle yet.
  const vehicleByDriver = useMemo(
    () => new Map(drivers.map((driver) => [driver.id, driver.vehicle])),
    [drivers]
  );

  return (
    <Box
      sx={{
        height: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
        display: "flex",
        flexDirection: "column",
        bgcolor: HOME.cream,
        fontFamily: HOME.fontBody,
      }}
    >
      <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>
        {loading ? (
          <Skeleton
            variant="rectangular"
            animation="wave"
            sx={{ width: "100%", height: "100%", bgcolor: "rgba(11,31,58,0.06)" }}
          />
        ) : (
          <MapContainer
            center={KENYA_CENTER}
            zoom={KENYA_ZOOM}
            minZoom={2}
            maxZoom={MAP_MAX_ZOOM}
            zoomSnap={0}
            zoomDelta={0.5}
            style={{ height: "100%", width: "100%" }}
            scrollWheelZoom
            whenReady={(event) => {
              event.target.on("dragstart", () => {
                setFollowMe(false);
                setFollowDriver(false);
              });
            }}
          >
            <BasemapLayer base={mapBase} maxZoom={MAP_MAX_ZOOM} />
            <FitToMe me={meLocation} enabled={followMe && (tracking.length === 0 || !followDriver)} />
            <FollowTrackedDriver
              tracking={tracking}
              enabled={Boolean(followDriver && tracking.length)}
            />

            {meLocation ? (
              <Marker
                position={[meLocation.latitude, meLocation.longitude]}
                icon={meIcon}
                zIndexOffset={500}
              >
                <Popup>
                  <Box sx={{ minWidth: 160 }}>
                    <Box
                      sx={{
                        display: "inline-flex",
                        px: 1,
                        py: 0.2,
                        borderRadius: 999,
                        bgcolor: "rgba(27,94,168,0.12)",
                        color: TO_PICKUP_COLOR,
                        fontSize: "0.66rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        mb: 0.5,
                      }}
                    >
                      You
                    </Box>
                    <Typography sx={{ fontWeight: 700, fontSize: "0.84rem", color: HOME.navyDeep }}>
                      Your live location
                    </Typography>
                  </Box>
                </Popup>
              </Marker>
            ) : null}

            <NearbyVehicleMarkers drivers={nearbyDrivers} me={meLocation} />

            {tracking.map((item) => {
              const toDropoff =
                item.route?.phase === "to_dropoff" ||
                item.delivery_status === "picked_up" ||
                item.delivery_status === "in_transit";
              const drawLine = navigationDrawLine(item.route);
              const snapLine = navigationRouteLine(item.route);
              return (
              <React.Fragment key={`track-${item.booking_id}`}>
                {!toDropoff && item.route?.to_pickup?.length > 1 ? (
                  <Polyline
                    positions={item.route.to_pickup}
                    pathOptions={{
                      color: TO_PICKUP_COLOR,
                      weight: 5,
                      opacity: 0.85,
                      dashArray: "2 8",
                      lineCap: "round",
                    }}
                  />
                ) : null}
                {!toDropoff && item.route?.pickup_to_dropoff?.length > 1 ? (
                  <Polyline
                    positions={item.route.pickup_to_dropoff}
                    pathOptions={{ color: TRIP_COLOR, weight: 5, opacity: 0.45, lineCap: "round" }}
                  />
                ) : null}
                {toDropoff && drawLine?.length > 1 ? (
                  <Polyline
                    positions={drawLine}
                    pathOptions={{ color: TRIP_COLOR, weight: 6, opacity: 0.95, lineCap: "round" }}
                  />
                ) : null}

                {item.pickup ? (
                  <Marker position={[item.pickup.lat, item.pickup.lng]} icon={pickupPinIcon} zIndexOffset={200}>
                    <Popup>
                      <Box sx={{ minWidth: 175, maxWidth: 230 }}>
                        <Box
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.5,
                            px: 1,
                            py: 0.2,
                            borderRadius: 999,
                            bgcolor: "rgba(241,90,34,0.12)",
                            color: TRIP_COLOR,
                            fontSize: "0.66rem",
                            fontWeight: 800,
                            textTransform: "uppercase",
                            mb: 0.5,
                          }}
                        >
                          Pickup
                        </Box>
                        <Typography sx={{ fontSize: "0.8rem", fontWeight: 600, color: HOME.navyDeep, lineHeight: 1.35 }}>
                          {item.pickup.address}
                        </Typography>
                      </Box>
                    </Popup>
                  </Marker>
                ) : null}
                {item.dropoff ? (
                  <Marker position={[item.dropoff.lat, item.dropoff.lng]} icon={dropoffPinIcon} zIndexOffset={200}>
                    <Popup>
                      <Box sx={{ minWidth: 175, maxWidth: 230 }}>
                        <Box
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.5,
                            px: 1,
                            py: 0.2,
                            borderRadius: 999,
                            bgcolor: "rgba(46,125,50,0.12)",
                            color: "#2E7D32",
                            fontSize: "0.66rem",
                            fontWeight: 800,
                            textTransform: "uppercase",
                            mb: 0.5,
                          }}
                        >
                          Drop-off
                        </Box>
                        <Typography sx={{ fontSize: "0.8rem", fontWeight: 600, color: HOME.navyDeep, lineHeight: 1.35 }}>
                          {item.dropoff.address}
                        </Typography>
                      </Box>
                    </Popup>
                  </Marker>
                ) : null}

                {item.driver?.latitude != null && item.driver?.longitude != null ? (
                  <LiveVehicleMarker
                    latitude={item.driver.latitude}
                    longitude={item.driver.longitude}
                    kind={vehicleKindFromVehicle(
                      item.driver.vehicle || vehicleByDriver.get(item.driver.id)
                    )}
                    glideMs={6000}
                    routeLine={snapLine}
                    popupHtml={`<strong>${item.driver.full_name || "Your driver"}</strong><br/>Live delivery tracking`}
                  />
                ) : null}
              </React.Fragment>
              );
            })}
          </MapContainer>
        )}

        {!loading ? (
          <BasemapSwitch value={mapBase} onChange={setMapBase} sx={{ top: { xs: 88, md: 12 }, left: { xs: 12, md: 56 } }} />
        ) : null}

        <Stack
          direction="row"
          spacing={1}
          sx={{
            position: "absolute",
            top: 12,
            right: 12,
            zIndex: 500,
          }}
        >
          {loading ? (
            <>
              <Skeleton variant="rounded" width={110} height={32} sx={{ borderRadius: 999 }} />
              <Skeleton variant="rounded" width={120} height={32} sx={{ borderRadius: 2 }} />
            </>
          ) : (
            <>
              <Chip
                icon={<LocalShippingRoundedIcon sx={{ fontSize: "16px !important" }} />}
                label={
                  trackedDriverIds.size
                    ? `${driverCount} nearby · ${trackedDriverIds.size} on your delivery`
                    : `${driverCount} nearby drivers`
                }
                size="small"
                sx={{
                  fontWeight: 700,
                  bgcolor: "rgba(255,255,255,0.95)",
                  color: HOME.navyDeep,
                  border: `1px solid ${HOME.border}`,
                }}
              />
              {trackedDriverIds.size ? (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<LocalShippingRoundedIcon />}
                  onClick={recenterOnDriver}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    bgcolor: TRIP_COLOR,
                    boxShadow: HOME.shadowSm,
                    "&:hover": { bgcolor: "#D94E1A" },
                  }}
                >
                  Follow driver
                </Button>
              ) : null}
              <Button
                size="small"
                variant="contained"
                startIcon={<MyLocationRoundedIcon />}
                onClick={recenterOnMe}
                disabled={!meLocation}
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  bgcolor: HOME.navyDeep,
                  boxShadow: HOME.shadowSm,
                  "&:hover": { bgcolor: HOME.navyMid },
                }}
              >
                My location
              </Button>
            </>
          )}
        </Stack>

        {tracking.length > 0 && !loading ? (
          <Stack
            spacing={1}
            sx={{
              position: "absolute",
              top: 56,
              right: 12,
              width: 300,
              maxWidth: "calc(100% - 24px)",
              zIndex: 500,
            }}
          >
            {tracking.map((item) => (
              <TrackingCard key={item.booking_id} item={item} />
            ))}
          </Stack>
        ) : null}

        {(geoError || lastSyncedAt) && !loading ? (
          <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 12, zIndex: 500 }}>
            {geoError ? (
              <Alert severity="warning" sx={{ borderRadius: 2 }}>
                {geoError}
              </Alert>
            ) : (
              <Alert severity="success" sx={{ borderRadius: 2 }}>
                Location synced{lastSyncedAt ? ` · ${lastSyncedAt.toLocaleTimeString()}` : ""}
              </Alert>
            )}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
