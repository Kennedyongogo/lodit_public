import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import { HOME, BRAND_LOGO_SRC } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";

const KENYA_CENTER = [-0.0236, 37.9062];
const KENYA_ZOOM = 6;
const MAP_MAX_ZOOM = 22;

const meIcon = new L.DivIcon({
  className: "lodit-driver-live-marker",
  html: `<div style="width:34px;height:34px;border-radius:50%;background:#1B5EA8;border:3px solid #fff;box-shadow:0 0 0 7px rgba(27,94,168,.22),0 8px 18px rgba(8,22,43,.35);"></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

function FollowMe({ location, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (!enabled || !location) return;
    map.setView([location.latitude, location.longitude], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [enabled, location, map]);
  return null;
}

export default function DriverMap() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [followMe, setFollowMe] = useState(true);
  const [ready, setReady] = useState(false);

  const { location, error, lastSyncedAt, online } = useLiveLocation({
    enabled: Boolean(user && localStorage.getItem("token")),
    minIntervalMs: 3000,
    minMoveMeters: 10,
    forceIntervalMs: 10000,
  });

  useEffect(() => {
    if (!localStorage.getItem("token") || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role !== "driver" && user.role !== "admin") {
      navigate("/customer/map", { replace: true });
      return;
    }
    setReady(true);
  }, [navigate, user]);

  useEffect(() => {
    if (location) setReady(true);
  }, [location]);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/login", { replace: true });
  };

  return (
    <Box
      sx={{
        height: "100dvh",
        display: "grid",
        gridTemplateRows: "auto 1fr",
        bgcolor: HOME.cream,
        fontFamily: HOME.fontBody,
      }}
    >
      <Box
        sx={{
          px: { xs: 1.5, md: 2.5 },
          py: 1.25,
          borderBottom: `1px solid ${HOME.border}`,
          bgcolor: "rgba(255,255,255,0.96)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Box component="img" src={BRAND_LOGO_SRC} alt="LODIT" sx={{ height: 34 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 700,
                color: HOME.navyDeep,
                fontSize: "1.05rem",
                lineHeight: 1.1,
              }}
            >
              Driver live tracking
            </Typography>
            <Typography sx={{ color: HOME.inkMuted, fontSize: "0.78rem" }} noWrap>
              {user?.full_name || "Driver"} · GPS updates as you move
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          <Chip
            icon={<SensorsRoundedIcon sx={{ fontSize: "16px !important" }} />}
            label={online ? "Live" : "Offline"}
            size="small"
            sx={{
              fontWeight: 700,
              bgcolor: online ? "rgba(46,125,50,0.12)" : "rgba(198,40,40,0.1)",
              color: online ? "#2e7d32" : "#c62828",
            }}
          />
          <Button
            size="small"
            variant="outlined"
            startIcon={<MyLocationRoundedIcon />}
            onClick={() => setFollowMe(true)}
            disabled={!location}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              borderColor: HOME.border,
              color: HOME.navyDeep,
              display: { xs: "none", sm: "inline-flex" },
            }}
          >
            Follow me
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<LogoutRoundedIcon />}
            onClick={logout}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              bgcolor: HOME.navyDeep,
              "&:hover": { bgcolor: HOME.green },
            }}
          >
            Logout
          </Button>
        </Stack>
      </Box>

      <Box sx={{ position: "relative", minHeight: 0 }}>
        {!ready && !location ? (
          <Box sx={{ height: "100%", display: "grid", placeItems: "center" }}>
            <Stack spacing={1.5} alignItems="center">
              <CircularProgress />
              <Typography sx={{ color: HOME.inkMuted, fontSize: "0.9rem" }}>
                Capturing your live GPS location…
              </Typography>
            </Stack>
          </Box>
        ) : (
          <MapContainer
            center={
              location ? [location.latitude, location.longitude] : KENYA_CENTER
            }
            zoom={location ? 14 : KENYA_ZOOM}
            minZoom={3}
            maxZoom={MAP_MAX_ZOOM}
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
            <FollowMe location={location} enabled={followMe} />

            {location ? (
              <>
                <CircleMarker
                  center={[location.latitude, location.longitude]}
                  radius={22}
                  pathOptions={{
                    color: "#1B5EA8",
                    fillColor: "#1B5EA8",
                    fillOpacity: 0.12,
                    weight: 1,
                  }}
                />
                <Marker position={[location.latitude, location.longitude]} icon={meIcon}>
                  <Popup>
                    <strong>You (Driver)</strong>
                    <br />
                    Live location
                    {location.speed != null && Number.isFinite(location.speed) ? (
                      <>
                        <br />
                        Speed: {(location.speed * 3.6).toFixed(1)} km/h
                      </>
                    ) : null}
                  </Popup>
                </Marker>
              </>
            ) : null}
          </MapContainer>
        )}

        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 12, zIndex: 500 }}>
          {error ? (
            <Alert severity="warning" sx={{ borderRadius: 2 }}>
              {error}
            </Alert>
          ) : (
            <Alert severity="success" sx={{ borderRadius: 2 }}>
              Live tracking active
              {lastSyncedAt ? ` · synced ${lastSyncedAt.toLocaleTimeString()}` : ""}
              {location?.accuracy
                ? ` · ±${Math.round(location.accuracy)}m`
                : ""}
            </Alert>
          )}
        </Box>
      </Box>
    </Box>
  );
}
