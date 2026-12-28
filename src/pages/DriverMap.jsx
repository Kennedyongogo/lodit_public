import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, CircleMarker, useMap } from "react-leaflet";
import BasemapLayer, { BasemapSwitch } from "../components/common/Basemap";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import { HOME, BRAND_LOGO_SRC } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";
import LiveVehicleMarker, {
  fetchPrimaryVehicle,
  vehicleIconFromVehicle,
  vehicleKindFromVehicle,
  navigationRouteLine,
  useTravelHeading,
} from "../components/common/LiveVehicleMarker";
import DispatchBell from "../components/driver/DispatchBell";
import {
  JobRouteLayer,
  JobRouteSummaries,
  useOfferRoutes,
} from "../components/common/JobRoute";
import useDriverJobs from "../hooks/useDriverJobs";
import { sessionLogout } from "../utils/sessionLogout";
import { getUser, hasSession } from "../auth/sessionAuth";

const KENYA_CENTER = [-0.0236, 37.9062];
const KENYA_ZOOM = 6;
const MAP_MAX_ZOOM = 22;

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
  const [user, setUser] = useState(() => getUser());
  const [followMe, setFollowMe] = useState(true);
  const [ready, setReady] = useState(false);
  const [mapBase, setMapBase] = useState("map");

  const { location, error, lastSyncedAt, online } = useLiveLocation({
    enabled: Boolean(user && hasSession()),
    minIntervalMs: 3000,
    minMoveMeters: 10,
    forceIntervalMs: 10000,
  });

  useEffect(() => {
    if (!hasSession() || !user) {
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

  // Keep the page from scrolling behind the fixed full-screen map on phones.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, []);

  const heading = useTravelHeading(location);
  const [vehicleKind, setVehicleKind] = useState("van");
  const [vehicleIcon, setVehicleIcon] = useState(null);
  /** On-road display position from LiveVehicleMarker (Uber driver follow-cam). */
  const [displayPos, setDisplayPos] = useState(null);
  const { offers, active, refresh } = useDriverJobs({ enabled: ready });
  const activeRoutes = useOfferRoutes(active, location);

  const navJob = useMemo(() => {
    if (!active?.length) return null;
    return (
      active.find((j) => j.delivery_status === "in_transit") ||
      active.find((j) => j.delivery_status === "picked_up") ||
      active.find((j) => j.delivery_status === "assigned") ||
      active[0]
    );
  }, [active]);

  const navRouteLine = useMemo(
    () => navigationRouteLine(navJob ? activeRoutes[navJob.id] : null),
    [activeRoutes, navJob]
  );

  const followTarget = displayPos || location;

  useEffect(() => {
    let cancelled = false;
    fetchPrimaryVehicle()
      .then((vehicle) => {
        if (cancelled || !vehicle) return;
        setVehicleKind(vehicleKindFromVehicle(vehicle));
        setVehicleIcon(vehicleIconFromVehicle(vehicle));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const logout = async () => {
    await sessionLogout();
    setUser(null);
    navigate("/login", { replace: true });
  };

  return (
    <Box
      sx={{
        // Pin to the visible viewport so mobile browser chrome cannot push the
        // map past the screen. Prefer svh (stable small viewport) when available.
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        width: "100%",
        maxWidth: "100vw",
        height: "100dvh",
        maxHeight: "100dvh",
        "@supports (height: 100svh)": {
          height: "100svh",
          maxHeight: "100svh",
        },
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr)",
        overflow: "hidden",
        bgcolor: HOME.cream,
        fontFamily: HOME.fontBody,
      }}
    >
      <Box
        sx={{
          px: { xs: 1.25, md: 2.5 },
          py: { xs: 1, md: 1.25 },
          borderBottom: `1px solid ${HOME.border}`,
          bgcolor: "rgba(255,255,255,0.96)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          minWidth: 0,
          maxWidth: "100%",
        }}
      >
        <Stack direction="row" spacing={{ xs: 0.75, sm: 1.25 }} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
          <Tooltip title="Back to workspace">
            <IconButton
              onClick={() => navigate("/driver")}
              aria-label="Back to workspace"
              size="small"
              sx={{
                color: HOME.navyDeep,
                border: `1px solid ${HOME.border}`,
                bgcolor: "#fff",
                borderRadius: 2,
                width: 36,
                height: 36,
                flexShrink: 0,
                "&:hover": {
                  bgcolor: "rgba(11,31,58,0.06)",
                  borderColor: HOME.navyDeep,
                },
              }}
            >
              <ArrowBackRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Box
            component="img"
            src={BRAND_LOGO_SRC}
            alt="LODIT"
            sx={{ height: { xs: 28, sm: 34 }, flexShrink: 0 }}
          />
          <Box sx={{ minWidth: 0, display: { xs: "none", sm: "block" } }}>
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

        <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} alignItems="center" sx={{ flexShrink: 0 }}>
          <DispatchBell />
          <Chip
            icon={<SensorsRoundedIcon sx={{ fontSize: "16px !important" }} />}
            label={online ? "Live" : "Offline"}
            size="small"
            sx={{
              fontWeight: 700,
              bgcolor: online ? "rgba(46,125,50,0.12)" : "rgba(198,40,40,0.1)",
              color: online ? "#2e7d32" : "#c62828",
              display: { xs: "none", sm: "inline-flex" },
            }}
          />
          <Tooltip title="Follow me">
            <span>
              <IconButton
                size="small"
                onClick={() => setFollowMe(true)}
                disabled={!location}
                aria-label="Follow me"
                sx={{
                  display: { xs: "inline-flex", sm: "none" },
                  color: HOME.navyDeep,
                  border: `1px solid ${HOME.border}`,
                  bgcolor: "#fff",
                  borderRadius: 2,
                  width: 36,
                  height: 36,
                }}
              >
                <MyLocationRoundedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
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
          <Tooltip title="Logout">
            <IconButton
              size="small"
              onClick={logout}
              aria-label="Logout"
              sx={{
                display: { xs: "inline-flex", sm: "none" },
                color: "#fff",
                bgcolor: HOME.navyDeep,
                borderRadius: 2,
                width: 36,
                height: 36,
                "&:hover": { bgcolor: HOME.green },
              }}
            >
              <LogoutRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button
            size="small"
            variant="contained"
            startIcon={<LogoutRoundedIcon />}
            onClick={logout}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              bgcolor: HOME.navyDeep,
              display: { xs: "none", sm: "inline-flex" },
              "&:hover": { bgcolor: HOME.green },
            }}
          >
            Logout
          </Button>
        </Stack>
      </Box>

      <Box sx={{ position: "relative", minHeight: 0, minWidth: 0, height: "100%", overflow: "hidden" }}>
        {!ready && !location ? (
          <Box sx={{ height: "100%", p: 2, boxSizing: "border-box" }}>
            <Skeleton
              variant="rounded"
              animation="wave"
              sx={{
                width: "100%",
                height: "100%",
                borderRadius: 3,
                bgcolor: "rgba(11,31,58,0.08)",
              }}
            />
            <Typography
              sx={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                color: HOME.inkMuted,
                fontSize: "0.9rem",
                fontWeight: 600,
                px: 2,
                py: 1,
                borderRadius: 999,
                bgcolor: "rgba(255,255,255,0.92)",
              }}
            >
              Capturing your live GPS…
            </Typography>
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
            <BasemapLayer base={mapBase} maxZoom={MAP_MAX_ZOOM} />
            <FollowMe location={followTarget} enabled={followMe} />

            {location ? (
              <>
                {followTarget ? (
                  <CircleMarker
                    center={[followTarget.latitude, followTarget.longitude]}
                    radius={22}
                    pathOptions={{
                      color: "#F15A22",
                      fillColor: "#F15A22",
                      fillOpacity: 0.12,
                      weight: 1,
                    }}
                  />
                ) : null}
                <LiveVehicleMarker
                  latitude={location.latitude}
                  longitude={location.longitude}
                  kind={vehicleKind}
                  iconSrc={vehicleIcon}
                  heading={displayPos?.heading ?? heading}
                  glideMs={5500}
                  maxSnapOffsetM={220}
                  routeLine={navRouteLine}
                  onDisplayPosition={setDisplayPos}
                  popupHtml={`<div class="lodit-popup-badge lodit-popup-badge--driver">You · Driver</div><div class="lodit-popup-title">${
                    navRouteLine ? "Navigating · on route" : "Live GPS active"
                  }</div>${
                    location.speed != null && Number.isFinite(location.speed)
                      ? `<div class="lodit-popup-meta">Speed: ${(location.speed * 3.6).toFixed(1)} km/h</div>`
                      : ""
                  }`}
                />
              </>
            ) : null}

            {offers.map((job) => (
              <JobRouteLayer key={`offer-${job.id}`} job={job} />
            ))}
            {active.map((job) => (
              <JobRouteLayer key={`active-${job.id}`} job={job} route={activeRoutes[job.id]} />
            ))}
          </MapContainer>
        )}

        {ready || location ? (
          <BasemapSwitch value={mapBase} onChange={setMapBase} sx={{ top: { xs: 88, lg: 12 }, left: { xs: 12, lg: 56 } }} />
        ) : null}

        <JobRouteSummaries jobs={active} routes={activeRoutes} onJobChanged={refresh} />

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
