import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Stack,
  Chip,
  Alert,
  Skeleton,
} from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import { HOME } from "../components/Home/homeShared";

const KENYA_CENTER = [-0.0236, 37.9062];
const KENYA_ZOOM = 6;
/** Effectively unlimited zoom (tiles overzoom past OSM native ~19). */
const MAP_MAX_ZOOM = 28;
const LOCATION_PUSH_MS = 20000;
const DRIVER_MARKER_SIZE = 56;

const PERSON_FIGURE_SVG = `
  <svg class="lodit-person-marker__svg" viewBox="0 0 64 96" width="36" height="54" aria-hidden="true">
    <g class="lodit-person-marker__body">
      <circle cx="32" cy="14" r="10" fill="#C8A840"/>
      <path d="M20 30c0-2 5-4 12-4s12 2 12 4v22c0 2-3 4-6 4h-2l-2 28h-8l-2-28h-2c-3 0-6-2-6-4V30z" fill="#C8A840"/>
      <path class="lodit-person-marker__arm lodit-person-marker__arm--left" d="M20 34c-6 4-10 10-11 16" stroke="#C8A840" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path class="lodit-person-marker__arm lodit-person-marker__arm--right" d="M44 34c6 4 10 10 11 16" stroke="#C8A840" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path class="lodit-person-marker__leg lodit-person-marker__leg--left" d="M26 78c-2 6-3 12-2 16" stroke="#0B1F3A" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path class="lodit-person-marker__leg lodit-person-marker__leg--right" d="M38 78c2 6 3 12 2 16" stroke="#0B1F3A" stroke-width="5" stroke-linecap="round" fill="none"/>
    </g>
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
  className: "lodit-person-marker",
  html: `
    <div class="lodit-person-marker__wrap">
      ${PERSON_FIGURE_SVG}
      <div class="lodit-person-marker__shadow"></div>
    </div>
  `,
  iconSize: [44, 64],
  iconAnchor: [22, 60],
  popupAnchor: [0, -52],
});

function createDriverVehicleIcon(imageUrl) {
  const size = DRIVER_MARKER_SIZE;
  const tip = 10;
  const safeSrc = imageUrl ? escapeHtmlAttr(imageUrl) : "";
  const inner = safeSrc
    ? `<img class="lodit-vehicle-marker__img" src="${safeSrc}" alt="Vehicle" />`
    : `<div class="lodit-vehicle-marker__fallback" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="26" height="26">
          <path fill="#ffffff" d="M18.9 6c-.2-.6-.8-1-1.4-1h-11c-.6 0-1.2.4-1.4 1L3 11v8c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-1h12v1c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-8l-2.1-5zM6.5 16c-.8 0-1.5-.7-1.5-1.5S5.7 13 6.5 13s1.5.7 1.5 1.5S7.3 16 6.5 16zm11 0c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5zM5 10l1.1-3h11.7l1.1 3H5z"/>
        </svg>
      </div>`;

  return new L.DivIcon({
    className: "lodit-vehicle-marker",
    html: `
      <div class="lodit-vehicle-marker__pin">
        <div class="lodit-vehicle-marker__float">${inner}</div>
        <div class="lodit-vehicle-marker__tip"></div>
      </div>
    `,
    iconSize: [size, size + tip],
    iconAnchor: [size / 2, size + tip - 2],
    popupAnchor: [0, -(size / 2)],
  });
}

const defaultDriverIcon = createDriverVehicleIcon(null);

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

function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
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
    <Box sx={{ minWidth: 160, maxWidth: 220, fontFamily: HOME.fontBody, color: HOME.navyDeep }}>
      <Box sx={{ fontWeight: 800, fontSize: "0.92rem", lineHeight: 1.25, mb: 0.35 }}>
        {driver.full_name}
      </Box>
      <Box sx={{ fontSize: "0.75rem", color: "rgba(11,31,58,0.62)", mb: 0.5 }}>
        {typeLabel || "Driver"}
        {vehicle?.registration_number ? ` · ${vehicle.registration_number}` : ""}
      </Box>
      {vehicleLabel ? (
        <Box sx={{ fontSize: "0.78rem", fontWeight: 600, mb: 0.35 }}>{vehicleLabel}</Box>
      ) : null}
      {driver.phone ? (
        <Box sx={{ fontSize: "0.78rem", color: "rgba(11,31,58,0.72)" }}>{driver.phone}</Box>
      ) : null}
    </Box>
  );
}

export default function CustomerMap() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [drivers, setDrivers] = useState([]);
  const [meLocation, setMeLocation] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [followMe, setFollowMe] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("token") || !user) {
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
      headers: authHeaders(),
      body: JSON.stringify({ latitude, longitude }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Unable to save location");
    }
    setLastSyncedAt(new Date());
  }, []);

  const loadPresence = useCallback(async () => {
    const res = await fetch("/api/map/presence", { headers: authHeaders() });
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
    }, 8000);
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
    setFollowMe(true);
  };

  const driverCount = drivers.length;

  const driverIcons = useMemo(() => {
    const map = new Map();
    for (const driver of drivers) {
      const src = mediaHref(driver.vehicle?.image_url);
      map.set(driver.id, src ? createDriverVehicleIcon(src) : defaultDriverIcon);
    }
    return map;
  }, [drivers]);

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
              event.target.on("dragstart", () => setFollowMe(false));
            }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={MAP_MAX_ZOOM}
              maxNativeZoom={19}
            />
            <FitToMe me={meLocation} enabled={followMe} />

            {meLocation ? (
              <Marker
                position={[meLocation.latitude, meLocation.longitude]}
                icon={meIcon}
                zIndexOffset={500}
              >
                <Popup>
                  <strong>You</strong>
                  <br />
                  Customer location
                </Popup>
              </Marker>
            ) : null}

            {drivers.map((driver) => (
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
                label={`${driverCount} drivers`}
                size="small"
                sx={{
                  fontWeight: 700,
                  bgcolor: "rgba(255,255,255,0.95)",
                  color: HOME.navyDeep,
                  border: `1px solid ${HOME.border}`,
                }}
              />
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
