import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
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
import LiveVehicleMarker, {
  navigationDrawLine,
  navigationRouteLine,
  vehicleKindFromType,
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

const PERSON_3D_SVG = `
  <svg viewBox="0 0 64 84" width="46" height="60" aria-hidden="true" style="overflow:visible;filter:drop-shadow(0 6px 10px rgba(8,22,43,0.34));">
    <defs>
      <radialGradient id="loditHead3d" cx="38%" cy="30%" r="68%">
        <stop offset="0%" stop-color="#FFE0C2"/>
        <stop offset="55%" stop-color="#F2B880"/>
        <stop offset="100%" stop-color="#C8824B"/>
      </radialGradient>
      <linearGradient id="loditTorso3d" x1="18%" y1="0%" x2="88%" y2="100%">
        <stop offset="0%" stop-color="#2D7DD2"/>
        <stop offset="50%" stop-color="#1B5EA8"/>
        <stop offset="100%" stop-color="#0B2E59"/>
      </linearGradient>
      <linearGradient id="loditLegs3d" x1="20%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="#1E3A5F"/>
        <stop offset="100%" stop-color="#0B1F3A"/>
      </linearGradient>
      <radialGradient id="loditGroundShadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(8,22,43,0.42)"/>
        <stop offset="100%" stop-color="rgba(8,22,43,0)"/>
      </radialGradient>
    </defs>
    <!-- Ground pulse ring & shadow -->
    <ellipse cx="32" cy="76" rx="18" ry="6" fill="rgba(27,94,168,0.18)"/>
    <ellipse cx="32" cy="76" rx="12" ry="4" fill="url(#loditGroundShadow)"/>
    <!-- Legs (3D shaded) -->
    <rect x="23" y="52" width="7.5" height="22" rx="3.75" fill="url(#loditLegs3d)"/>
    <rect x="33.5" y="52" width="7.5" height="22" rx="3.75" fill="url(#loditLegs3d)"/>
    <!-- Shoes -->
    <ellipse cx="26.5" cy="74.5" rx="4.6" ry="2.4" fill="#0A1424"/>
    <ellipse cx="37.5" cy="74.5" rx="4.6" ry="2.4" fill="#0A1424"/>
    <!-- Torso (3D pill jacket) -->
    <path d="M18 35c0-6.5 5.5-10 14-10s14 3.5 14 10v15c0 4.5-3.2 7.5-7.5 7.5h-13C21.2 57.5 18 54.5 18 50V35z" fill="url(#loditTorso3d)" stroke="#ffffff" stroke-width="1.5"/>
    <!-- Specular highlight on torso -->
    <path d="M23 31.5c2.2-1.8 5.5-2.7 9-2.7 1.8 0 3.5.3 5 .8" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-linecap="round" fill="none"/>
    <!-- 3D Head -->
    <circle cx="32" cy="14.5" r="10.5" fill="url(#loditHead3d)" stroke="#ffffff" stroke-width="1.5"/>
    <!-- Head highlight -->
    <ellipse cx="28.5" cy="10.8" rx="3.2" ry="2" transform="rotate(-24 28.5 10.8)" fill="rgba(255,255,255,0.5)"/>
  </svg>
`;

function escapeHtmlAttr(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const meIcon = new L.DivIcon({
  className: "lodit-person-3d-marker",
  html: `
    <div style="width:46px;height:60px;display:flex;align-items:flex-end;justify-content:center;">
      ${PERSON_3D_SVG}
    </div>
  `,
  iconSize: [46, 60],
  iconAnchor: [23, 56],
  popupAnchor: [0, -52],
});

function createDriverVehicleIcon(imageUrl, vehicleType) {
  const kind = vehicleKindFromType(vehicleType, vehicleType);
  const safeSrc = imageUrl ? escapeHtmlAttr(imageUrl) : "";
  const photoBadge = safeSrc
    ? `<div style="position:relative;width:46px;height:46px;border-radius:12px;overflow:hidden;border:2.5px solid #ffffff;box-shadow:0 6px 14px rgba(8,22,43,0.32);background:#0B1F3A;margin-bottom:4px;">
        <img src="${safeSrc}" alt="Vehicle" style="width:100%;height:100%;object-fit:cover;display:block;" />
      </div>`
    : "";

  const totalHeight = safeSrc ? 102 : 52;
  return new L.DivIcon({
    className: "lodit-customer-vehicle-marker",
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;width:54px;height:${totalHeight}px;">
        ${photoBadge}
        <div style="position:relative;width:52px;height:52px;flex-shrink:0;">
          <div style="position:absolute;inset:0;border-radius:50%;background:rgba(241,90,34,.18);box-shadow:0 0 0 5px rgba(241,90,34,.1);"></div>
          <div style="position:absolute;left:4px;top:4px;width:44px;height:44px;filter:drop-shadow(0 6px 8px rgba(8,22,43,.35));">${vehicleSvg(kind)}</div>
        </div>
      </div>
    `,
    iconSize: [54, totalHeight],
    iconAnchor: [27, totalHeight - 26],
    popupAnchor: [0, -(totalHeight - 16)],
  });
}

const defaultDriverIcon = createDriverVehicleIcon(null, "van");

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

    // Never change zoom while following — only pan to the true location.
    followArmed.current = true;
    map.panTo([me.latitude, me.longitude], { animate: true });
  }, [enabled, map, me]);

  return null;
}

/** Keep the map centered on the live delivery vehicle while the customer monitors. */
function FollowTrackedDriver({ tracking, enabled }) {
  const map = useMap();
  const target = tracking.find(
    (item) => item.driver?.latitude != null && item.driver?.longitude != null
  )?.driver;

  useEffect(() => {
    if (!enabled || target?.latitude == null || target?.longitude == null) return;
    map.panTo([target.latitude, target.longitude], { animate: true });
  }, [enabled, map, target?.latitude, target?.longitude]);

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

  return (
    <Box sx={{ minWidth: 185, maxWidth: 240, fontFamily: HOME.fontBody, color: HOME.navyDeep }}>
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
  const [drivers, setDrivers] = useState([]);
  const [meLocation, setMeLocation] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [followMe, setFollowMe] = useState(true);
  const [followDriver, setFollowDriver] = useState(true);
  const [tracking, setTracking] = useState([]);
  const prevDriverPosRef = useRef(new Map()); // booking_id -> {lat,lng,heading}

  useEffect(() => {
    let cancelled = false;
    const loadTracking = async () => {
      try {
        const res = await fetch("/api/jobs/customer/active", { headers: sessionAuthHeaders() });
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

  const driverIcons = useMemo(() => {
    const map = new Map();
    for (const driver of drivers) {
      const src = mediaHref(driver.vehicle?.image_url);
      map.set(
        driver.id,
        createDriverVehicleIcon(src, driver.vehicle?.vehicle_type)
      );
    }
    return map;
  }, [drivers]);

  const trackedIcons = useMemo(() => {
    const map = new Map();
    for (const item of tracking) {
      const vehicle = item.driver?.vehicle;
      map.set(
        item.booking_id,
        createDriverVehicleIcon(
          mediaHref(vehicle?.image_url),
          vehicle?.vehicle_type_code || vehicle?.vehicle_type_name
        )
      );
    }
    return map;
  }, [tracking]);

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
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={MAP_MAX_ZOOM}
              maxNativeZoom={19}
            />
            <FitToMe me={meLocation} enabled={followMe && tracking.length === 0} />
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

            {nearbyDrivers.map((driver) => (
              <Marker
                key={driver.id}
                position={[driver.latitude, driver.longitude]}
                icon={driverIcons.get(driver.id) || defaultDriverIcon}
                zIndexOffset={300}
              >
                <Popup minWidth={180} maxWidth={240}>
                  <DriverMarkerPopup driver={driver} />
                </Popup>
              </Marker>
            ))}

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
                    kind={vehicleKindFromType(
                      item.driver.vehicle?.vehicle_type_code,
                      item.driver.vehicle?.vehicle_type_name
                    )}
                    heading={
                      item.driver.heading ??
                      prevDriverPosRef.current.get(item.booking_id)?.heading ??
                      0
                    }
                    glideMs={5500}
                    maxSnapOffsetM={220}
                    routeLine={snapLine}
                    popupHtml={`<strong>${item.driver.full_name || "Your driver"}</strong><br/>Live delivery tracking`}
                  />
                ) : null}
              </React.Fragment>
              );
            })}
          </MapContainer>
        )}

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
