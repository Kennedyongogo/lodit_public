import React, { useEffect, useState } from "react";
import { Marker, Polyline, Popup } from "react-leaflet";
import L from "leaflet";
import DeliveryActions from "../driver/DeliveryActions";
import {
  Box,
  Chip,
  Fab,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import TurnRightRoundedIcon from "@mui/icons-material/TurnRightRounded";
import { sessionAuthHeaders } from "../../auth/sessionAuth";

// Colours shared by driver and customer maps.
export const TO_PICKUP_COLOR = "#1B5EA8"; // driver -> pickup (dashed)
export const TRIP_COLOR = "#F15A22"; // pickup -> drop-off (solid)
export const DROPOFF_COLOR = "#2E7D32";

export const pickupPinIcon = L.divIcon({
  className: "lodit-pickup-marker",
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${TRIP_COLOR};border:3px solid #fff;box-shadow:0 6px 14px rgba(8,22,43,.35);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [10, 28],
  popupAnchor: [4, -30],
});

export const dropoffPinIcon = L.divIcon({
  className: "lodit-dropoff-marker",
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${DROPOFF_COLOR};border:3px solid #fff;box-shadow:0 6px 14px rgba(8,22,43,.35);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [10, 28],
  popupAnchor: [4, -30],
});

function toCoord(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
}

function fmtKm(value) {
  return value == null ? "—" : `${Number(value).toFixed(1)} km`;
}

function fmtMin(value) {
  return value == null ? "" : ` · ~${Math.max(1, Math.round(Number(value)))} min`;
}

/**
 * Fetches Uber-style routes for each job.
 * Before pickup: GPS → pickup (+ planned trip). After pickup: GPS → drop-off remaining.
 * Refreshes ~every 100 m of movement and on a 20 s timer so off-route paths recalculate.
 */
export function useOfferRoutes(jobs, from) {
  const [routes, setRoutes] = useState({});
  const jobKey = jobs
    .map((job) => `${job.id}:${job.delivery_status || job.status || ""}`)
    .join(",");
  // ~40 m cells so the driver's navigation line updates often (Uber-like).
  const fromLat = from?.latitude != null ? Number(from.latitude).toFixed(4) : "none";
  const fromLng = from?.longitude != null ? Number(from.longitude).toFixed(4) : "none";

  useEffect(() => {
    if (!jobKey) {
      setRoutes({});
      return undefined;
    }
    let cancelled = false;
    const query =
      from?.latitude != null && from?.longitude != null
        ? `?lat=${from.latitude}&lng=${from.longitude}`
        : "";
    const ids = [...new Set(jobKey.split(",").map((entry) => entry.split(":")[0]))];

    const load = async () => {
      const results = await Promise.all(
        ids.map(async (id) => {
          try {
            const res = await fetch(`/api/jobs/offers/${id}/route${query}`, {
              headers: sessionAuthHeaders({ json: false }),
            });
            if (!res.ok) return [id, null];
            const body = await res.json();
            return [id, body.data || null];
          } catch {
            return [id, null];
          }
        })
      );
      if (!cancelled) setRoutes(Object.fromEntries(results));
    };

    load();
    const timer = setInterval(load, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobKey, fromLat, fromLng]);

  return routes;
}

function isToDropoffPhase(route, job) {
  if (route?.phase === "to_dropoff") return true;
  const status = job?.delivery_status;
  return status === "picked_up" || status === "in_transit";
}

function PinPopupContent({ badge, accent, address, note }) {
  return (
    <Box sx={{ minWidth: 185, maxWidth: 240 }}>
      <Box
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.6,
          px: 1,
          py: 0.25,
          borderRadius: 999,
          bgcolor: `${accent}1A`,
          color: accent,
          fontSize: "0.68rem",
          fontWeight: 800,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          mb: 0.75,
        }}
      >
        <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: accent }} />
        {badge}
      </Box>
      <Typography sx={{ fontSize: "0.82rem", fontWeight: 600, color: "#0B1F3A", lineHeight: 1.35 }}>
        {address}
      </Typography>
      {note ? (
        <Typography sx={{ fontSize: "0.74rem", color: "#5A6B82", mt: 0.5 }}>{note}</Typography>
      ) : null}
    </Box>
  );
}

/**
 * Renders a job on a Leaflet map: remaining route, pickup pin and drop-off pin.
 * Must be used inside a MapContainer.
 */
export function JobRouteLayer({ job, route }) {
  const pickup = toCoord(job.pickup_latitude, job.pickup_longitude);
  const dropoff = toCoord(job.delivery_latitude, job.delivery_longitude);
  const isAccepted = job.status === "accepted";
  const toDropoff = isToDropoffPhase(route, job);
  const remainingLine =
    (toDropoff && (route?.to_dropoff?.length > 1 ? route.to_dropoff : route?.pickup_to_dropoff)) ||
    null;

  return (
    <>
      {!toDropoff && route?.to_pickup?.length > 1 ? (
        <Polyline
          positions={route.to_pickup}
          pathOptions={{
            color: TO_PICKUP_COLOR,
            weight: 5,
            opacity: 0.85,
            dashArray: "2 8",
            lineCap: "round",
          }}
        />
      ) : null}
      {!toDropoff && route?.pickup_to_dropoff?.length > 1 ? (
        <Polyline
          positions={route.pickup_to_dropoff}
          pathOptions={{ color: TRIP_COLOR, weight: 5, opacity: 0.55, lineCap: "round" }}
        />
      ) : null}
      {toDropoff && remainingLine?.length > 1 ? (
        <Polyline
          positions={remainingLine}
          pathOptions={{ color: TRIP_COLOR, weight: 6, opacity: 0.95, lineCap: "round" }}
        />
      ) : null}

      {pickup ? (
        <Marker position={pickup} icon={pickupPinIcon} opacity={toDropoff ? 0.55 : 1}>
          <Popup>
            <PinPopupContent
              badge={
                toDropoff
                  ? "Pickup · Done"
                  : isAccepted
                    ? "Pickup · Your job"
                    : "Pickup · Open offer"
              }
              accent={TRIP_COLOR}
              address={job.pickup_address_text || "Pickup location"}
              note={
                toDropoff
                  ? "Cargo collected. Follow the live route to drop-off."
                  : isAccepted
                    ? "Directions are in your workspace panel."
                    : null
              }
            />
          </Popup>
        </Marker>
      ) : null}

      {dropoff ? (
        <Marker position={dropoff} icon={dropoffPinIcon}>
          <Popup>
            <PinPopupContent
              badge="Drop-off"
              accent={DROPOFF_COLOR}
              address={job.delivery_address_text || "Drop-off location"}
            />
          </Popup>
        </Marker>
      ) : null}
    </>
  );
}

/** In-app turn-by-turn list for the active remaining leg. */
function DirectionsPanel({ route, job }) {
  const toDropoff = isToDropoffPhase(route, job);
  const legs = (
    toDropoff
      ? [
          {
            key: "to_dropoff",
            label: "Remaining to drop-off",
            steps: route?.to_dropoff_steps?.length
              ? route.to_dropoff_steps
              : route?.pickup_to_dropoff_steps || [],
            km: route?.to_dropoff_km ?? route?.pickup_to_dropoff_km,
            minutes: route?.to_dropoff_minutes ?? route?.pickup_to_dropoff_minutes,
          },
        ]
      : [
          {
            key: "to_pickup",
            label: "To pickup",
            steps: route?.to_pickup_steps || [],
            km: route?.to_pickup_km,
            minutes: route?.to_pickup_minutes,
          },
          {
            key: "trip",
            label: "Full trip (preview)",
            steps: route?.pickup_to_dropoff_steps || [],
            km: route?.pickup_to_dropoff_km,
            minutes: route?.pickup_to_dropoff_minutes,
          },
        ]
  ).filter((leg) => leg.steps.length > 0);

  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setSelected(null);
    setShowAll(false);
  }, [route?.phase, job?.delivery_status, job?.id]);

  if (!legs.length) {
    return (
      <Typography sx={{ fontSize: "0.75rem", color: "#5A6B82", mt: 1 }}>
        Turn-by-turn directions are unavailable right now.
      </Typography>
    );
  }

  const current = legs.find((leg) => leg.key === selected) || legs[0];
  // `legs[0]` is the pickup leg whenever it exists, so directions start at pickup.
  const next = current.steps[0];

  return (
    <Box sx={{ mt: 1.25 }}>
      {legs.length > 1 ? (
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={current.key}
          onChange={(_, value) => value && setSelected(value)}
          sx={{
            mb: 1,
            "& .MuiToggleButton-root": {
              textTransform: "none",
              fontWeight: 700,
              fontSize: "0.74rem",
              py: 0.5,
              borderColor: "rgba(11,31,58,0.12)",
            },
            "& .Mui-selected": { bgcolor: "#0B1F3A !important", color: "#fff !important" },
          }}
        >
          {legs.map((leg) => (
            <ToggleButton key={leg.key} value={leg.key}>
              {leg.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      ) : null}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          p: 1,
          borderRadius: 2,
          bgcolor: "#0B1F3A",
          color: "#fff",
        }}
      >
        <TurnRightRoundedIcon sx={{ fontSize: 26, flexShrink: 0 }} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, lineHeight: 1.3 }}>
            {next.text}
          </Typography>
          <Typography sx={{ fontSize: "0.7rem", opacity: 0.75 }}>
            {next.km} km
          </Typography>
        </Box>
      </Box>

      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 0.9 }}>
        <Typography sx={{ fontSize: "0.74rem", color: "#4A5A70" }}>
          {fmtKm(current.km)}
          {fmtMin(current.minutes)}
        </Typography>
        <Typography
          component="button"
          type="button"
          onClick={() => setShowAll((v) => !v)}
          sx={{
            border: 0,
            background: "none",
            p: 0,
            cursor: "pointer",
            fontSize: "0.74rem",
            fontWeight: 700,
            color: "#B84316",
          }}
        >
          {showAll ? "Hide steps" : `All steps (${current.steps.length})`}
        </Typography>
      </Stack>

      {showAll ? (
        <Box
          component="ol"
          sx={{
            m: 0,
            mt: 0.75,
            pl: 2.5,
            maxHeight: 200,
            overflowY: "auto",
            fontSize: "0.76rem",
            color: "#0B1F3A",
            "& li": { mb: 0.6, lineHeight: 1.35 },
          }}
        >
          {current.steps.map((step, index) => (
            <li key={`${current.key}-${index}`}>
              {step.text}
              <Box component="span" sx={{ color: "#5A6B82" }}>
                {" "}
                · {step.km} km
              </Box>
            </li>
          ))}
        </Box>
      ) : null}
    </Box>
  );
}

/** Card with distances, ETA, in-app directions and delivery actions for one job. */
export function JobRouteSummary({ job, route, showNavigate = true, title = "Your job", onJobChanged }) {
  const toDropoff = isToDropoffPhase(route, job);
  const remainingKm = toDropoff
    ? route?.to_dropoff_km ?? route?.remaining_km ?? route?.pickup_to_dropoff_km
    : route?.to_pickup_km ?? route?.remaining_km;
  const remainingMin = toDropoff
    ? route?.to_dropoff_minutes ?? route?.remaining_minutes ?? route?.pickup_to_dropoff_minutes
    : route?.to_pickup_minutes ?? route?.remaining_minutes;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        borderRadius: 3,
        border: "1px solid rgba(11,31,58,0.1)",
        bgcolor: "rgba(255,255,255,0.98)",
        backdropFilter: "blur(8px)",
        boxShadow: "0 14px 32px rgba(8,22,43,0.16)",
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontWeight: 800, fontSize: "0.94rem", color: "#0B1F3A", letterSpacing: "-0.01em" }}>
          {title}
        </Typography>
        <Chip
          size="small"
          label={toDropoff ? "To drop-off" : "To pickup"}
          sx={{
            height: 22,
            fontSize: "0.7rem",
            fontWeight: 700,
            bgcolor: toDropoff ? "rgba(241,90,34,0.12)" : "rgba(46,125,50,0.12)",
            color: toDropoff ? TRIP_COLOR : DROPOFF_COLOR,
          }}
        />
      </Stack>

      {/* Route stops */}
      <Stack spacing={0.75}>
        <Stack direction="row" spacing={1} alignItems="flex-start">
          <Box
            sx={{
              mt: "5px",
              width: 9,
              height: 9,
              borderRadius: "50%",
              bgcolor: TRIP_COLOR,
              flexShrink: 0,
              opacity: toDropoff ? 0.45 : 1,
              boxShadow: `0 0 0 3px ${TRIP_COLOR}26`,
            }}
          />
          <Typography
            sx={{
              fontSize: "0.78rem",
              color: toDropoff ? "#8A97A8" : "#0B1F3A",
              fontWeight: 600,
              lineHeight: 1.3,
              textDecoration: toDropoff ? "line-through" : "none",
              display: "-webkit-box",
              WebkitLineClamp: 1,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
            title={job.pickup_address_text || "Pickup"}
          >
            {job.pickup_address_text || "Pickup"}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="flex-start">
          <Box
            sx={{
              mt: "5px",
              width: 9,
              height: 9,
              borderRadius: "50%",
              bgcolor: DROPOFF_COLOR,
              flexShrink: 0,
              boxShadow: `0 0 0 3px ${DROPOFF_COLOR}26`,
            }}
          />
          <Typography
            sx={{
              fontSize: "0.78rem",
              color: toDropoff ? "#0B1F3A" : "#4A5A70",
              fontWeight: toDropoff ? 700 : 500,
              lineHeight: 1.3,
              display: "-webkit-box",
              WebkitLineClamp: 1,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
            title={job.delivery_address_text || "Drop-off"}
          >
            {job.delivery_address_text || "Drop-off"}
          </Typography>
        </Stack>
      </Stack>

      {/* Distance & ETA pills — live remaining after pickup */}
      {toDropoff ? (
        <Box
          sx={{
            mt: 1.25,
            px: 1.1,
            py: 0.85,
            borderRadius: 2,
            bgcolor: "#FFF6F2",
            border: "1px solid rgba(241,90,34,0.14)",
          }}
        >
          <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: "#B84316", textTransform: "uppercase" }}>
            Remaining (live)
          </Typography>
          <Typography sx={{ fontSize: "0.86rem", fontWeight: 800, color: "#0B1F3A", whiteSpace: "nowrap" }}>
            {remainingKm != null ? `${fmtKm(remainingKm)}${fmtMin(remainingMin)}` : "Waiting GPS"}
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, mt: 1.25 }}>
          <Box
            sx={{
              px: 1.1,
              py: 0.75,
              borderRadius: 2,
              bgcolor: "#F4F7FB",
              border: "1px solid rgba(11,31,58,0.06)",
            }}
          >
            <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: "#5A6B82", textTransform: "uppercase" }}>
              To pickup
            </Typography>
            <Typography sx={{ fontSize: "0.8rem", fontWeight: 800, color: "#0B1F3A", whiteSpace: "nowrap" }}>
              {route?.to_pickup ? `${fmtKm(route.to_pickup_km)}${fmtMin(route.to_pickup_minutes)}` : "Waiting GPS"}
            </Typography>
          </Box>
          <Box
            sx={{
              px: 1.1,
              py: 0.75,
              borderRadius: 2,
              bgcolor: "#FFF6F2",
              border: "1px solid rgba(241,90,34,0.14)",
            }}
          >
            <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: "#B84316", textTransform: "uppercase" }}>
              Full trip
            </Typography>
            <Typography sx={{ fontSize: "0.8rem", fontWeight: 800, color: "#0B1F3A", whiteSpace: "nowrap" }}>
              {fmtKm(route?.pickup_to_dropoff_km)}
              {fmtMin(route?.pickup_to_dropoff_minutes)}
            </Typography>
          </Box>
        </Box>
      )}

      {showNavigate ? <DirectionsPanel route={route} job={job} /> : null}

      {job?.delivery_id ? (
        <Box sx={{ mt: 1.25, pt: 1.25, borderTop: "1px solid rgba(11,31,58,0.08)" }}>
          <DeliveryActions job={job} onChanged={onJobChanged} />
        </Box>
      ) : null}
    </Paper>
  );
}

export function JobRouteSummaries({ jobs, routes, showNavigate = true, onJobChanged }) {
  const isCompact = useMediaQuery((theme) => theme.breakpoints.down("md"));
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    // Desktop: always show. Mobile: start collapsed so the map stays clear.
    setPanelOpen(!isCompact);
  }, [isCompact]);

  if (!jobs.length) return null;

  if (isCompact && !panelOpen) {
    return (
      <Fab
        color="primary"
        aria-label="Show job details"
        onClick={() => setPanelOpen(true)}
        sx={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 500,
          bgcolor: "#0B1F3A",
          color: "#fff",
          boxShadow: "0 10px 24px rgba(8,22,43,0.28)",
          "&:hover": { bgcolor: "#16325A" },
          width: 52,
          height: 52,
        }}
      >
        <Stack alignItems="center" spacing={0} sx={{ lineHeight: 1 }}>
          <LocalShippingRoundedIcon sx={{ fontSize: 20 }} />
          <ExpandLessRoundedIcon sx={{ fontSize: 16, mt: -0.35 }} />
        </Stack>
      </Fab>
    );
  }

  return (
    <Box
      sx={{
        position: "absolute",
        top: 12,
        right: 12,
        zIndex: 500,
        width: { xs: 332, md: 420, lg: 460 },
        maxWidth: "calc(100% - 24px)",
        maxHeight: "calc(100% - 24px)",
        overflowY: "auto",
      }}
    >
      {isCompact ? (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            mb: 1,
            px: 1.25,
            py: 0.75,
            borderRadius: 999,
            bgcolor: "rgba(255,255,255,0.96)",
            border: "1px solid rgba(11,31,58,0.1)",
            boxShadow: "0 8px 20px rgba(8,22,43,0.14)",
          }}
        >
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
            <LocalShippingRoundedIcon sx={{ fontSize: 18, color: "#0B1F3A" }} />
            <Typography
              sx={{
                fontWeight: 800,
                fontSize: "0.82rem",
                color: "#0B1F3A",
                whiteSpace: "nowrap",
              }}
            >
              Job details
            </Typography>
          </Stack>
          <IconButton
            size="small"
            aria-label="Hide job details"
            onClick={() => setPanelOpen(false)}
            sx={{
              color: "#0B1F3A",
              bgcolor: "rgba(11,31,58,0.06)",
              "&:hover": { bgcolor: "rgba(11,31,58,0.12)" },
            }}
          >
            <ExpandMoreRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>
      ) : null}

      <Stack spacing={1}>
        {jobs.map((job) => (
          <JobRouteSummary
            key={job.id}
            job={job}
            route={routes[job.id]}
            showNavigate={showNavigate}
            onJobChanged={onJobChanged}
          />
        ))}
      </Stack>
    </Box>
  );
}