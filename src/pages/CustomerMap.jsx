import React, { useCallback, useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from "react-leaflet";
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
const LOCATION_PUSH_MS = 20000;

const driverIcon = new L.DivIcon({
  className: "lodit-driver-marker",
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#1B5EA8;border:3px solid #fff;box-shadow:0 6px 16px rgba(8,22,43,.35);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const meIcon = new L.DivIcon({
  className: "lodit-me-marker",
  html: `<div style="width:30px;height:30px;border-radius:50%;background:#C8A840;border:3px solid #fff;box-shadow:0 0 0 6px rgba(200,168,64,.25),0 8px 18px rgba(8,22,43,.3);"></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function FitToMe({ me, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (!enabled || me?.latitude == null || me?.longitude == null) return;
    map.setView([me.latitude, me.longitude], Math.max(map.getZoom(), 12), { animate: true });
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
            style={{ height: "100%", width: "100%" }}
            scrollWheelZoom
            whenReady={(event) => {
              event.target.on("dragstart", () => setFollowMe(false));
            }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitToMe me={meLocation} enabled={followMe} />

            {drivers.map((driver) => (
              <Marker
                key={driver.id}
                position={[driver.latitude, driver.longitude]}
                icon={driverIcon}
              >
                <Popup>
                  <strong>{driver.full_name}</strong>
                  <br />
                  Driver
                  {driver.phone ? (
                    <>
                      <br />
                      {driver.phone}
                    </>
                  ) : null}
                </Popup>
              </Marker>
            ))}

            {meLocation ? (
              <>
                <CircleMarker
                  center={[meLocation.latitude, meLocation.longitude]}
                  radius={18}
                  pathOptions={{
                    color: "#C8A840",
                    fillColor: "#C8A840",
                    fillOpacity: 0.15,
                    weight: 1,
                  }}
                />
                <Marker
                  position={[meLocation.latitude, meLocation.longitude]}
                  icon={meIcon}
                >
                  <Popup>
                    <strong>You</strong>
                    <br />
                    Customer location
                  </Popup>
                </Marker>
              </>
            ) : null}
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
