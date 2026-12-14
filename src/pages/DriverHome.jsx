import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  Box,
  Button,
  ButtonGroup,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import BadgeRoundedIcon from "@mui/icons-material/BadgeRounded";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";
import DirectionsCarFilledRoundedIcon from "@mui/icons-material/DirectionsCarFilledRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import OpenInFullRoundedIcon from "@mui/icons-material/OpenInFullRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { HOME } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";
import useDriverJobs from "../hooks/useDriverJobs";
import { JobRouteLayer, useOfferRoutes } from "../components/common/JobRoute";
import LiveVehicleMarker, {
  navigationRouteLine,
  vehicleKindFromVehicle,
  useTravelHeading,
} from "../components/common/LiveVehicleMarker";
import {
  sessionAuthHeaders,
  getUser,
  hasSession,
  updateStoredUser,
} from "../auth/sessionAuth";

const KENYA_CENTER = [-0.0236, 37.9062];
const KENYA_ZOOM = 6;
const WORKSPACE_TILES = {
  osm: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
};

/** Zoom the card map to the live remaining route (refits when phase changes). */
function FitJobRoute({ jobs, routes }) {
  const map = useMap();
  const fittedKey = useRef("");

  useEffect(() => {
    const key = jobs
      .map((job) => `${job.id}:${job.delivery_status || ""}:${routes[job.id]?.phase || ""}`)
      .join(",");
    if (!key || fittedKey.current === key) return;

    const points = [];
    for (const job of jobs) {
      const route = routes[job.id];
      if (route?.phase === "to_dropoff") {
        if (route?.to_dropoff?.length) points.push(...route.to_dropoff);
        else if (route?.pickup_to_dropoff?.length) points.push(...route.pickup_to_dropoff);
      } else {
        if (route?.to_pickup) points.push(...route.to_pickup);
        if (route?.pickup_to_dropoff) points.push(...route.pickup_to_dropoff);
      }
    }
    if (points.length < 2) return;

    fittedKey.current = key;
    try {
      map.fitBounds(points, { padding: [28, 28], maxZoom: 15 });
    } catch {
      /* ignore */
    }
  }, [jobs, routes, map]);

  return null;
}

function WorkspaceMapFixSize() {
  const map = useMap();
  useEffect(() => {
    const run = () => {
      try {
        map.invalidateSize({ pan: false });
      } catch {
        /* ignore */
      }
    };
    run();
    const ids = [60, 200, 500].map((ms) => setTimeout(run, ms));
    window.addEventListener("resize", run);
    return () => {
      ids.forEach(clearTimeout);
      window.removeEventListener("resize", run);
    };
  }, [map]);
  return null;
}

function SetupStep({ index, done, active, title, detail, icon, onClick }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      sx={{
        all: "unset",
        cursor: "pointer",
        boxSizing: "border-box",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        p: { xs: 2, md: 2.75 },
        borderRadius: 3,
        position: "relative",
        overflow: "hidden",
        color: HOME.navyDeep,
        background: done
          ? "linear-gradient(165deg, rgba(22,50,90,0.06) 0%, rgba(241,90,34,0.05) 100%)"
          : active
            ? "linear-gradient(165deg, #061428 0%, #16325A 100%)"
            : "rgba(255,255,255,0.72)",
        border: done
          ? "1px solid rgba(22,50,90,0.14)"
          : active
            ? "1px solid transparent"
            : "1px solid rgba(11,31,58,0.08)",
        boxShadow: active
          ? "0 18px 40px rgba(6,20,40,0.28)"
          : "0 10px 28px rgba(11,31,58,0.05)",
        transition: "transform 0.25s ease, box-shadow 0.25s ease",
        animation: `loditStepIn 0.45s ease ${index * 0.08}s both`,
        "@keyframes loditStepIn": {
          from: { opacity: 0, transform: "translateY(12px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: active
            ? "0 22px 48px rgba(6,20,40,0.34)"
            : "0 14px 34px rgba(11,31,58,0.1)",
        },
        "&:focus-visible": {
          outline: `2px solid ${HOME.gold}`,
          outlineOffset: 3,
        },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          inset: "auto -20% -40% auto",
          width: 160,
          height: 160,
          borderRadius: "50%",
          background: active
            ? "radial-gradient(circle, rgba(241,90,34,0.35) 0%, transparent 70%)"
            : "radial-gradient(circle, rgba(241,90,34,0.12) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: "14px",
            display: "grid",
            placeItems: "center",
            bgcolor: done
              ? "rgba(241,90,34,0.12)"
              : active
                ? "rgba(255,255,255,0.12)"
                : "rgba(11,31,58,0.06)",
            color: done ? HOME.gold : active ? "#fff" : HOME.navyMid,
          }}
        >
          {done ? <CheckRoundedIcon /> : icon}
        </Box>
        <Typography
          sx={{
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
            fontSize: "0.78rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: done
              ? HOME.gold
              : active
                ? "rgba(255,255,255,0.7)"
                : HOME.inkSoft,
          }}
        >
          {done ? "Done" : active ? "Next" : `Step ${index + 1}`}
        </Typography>
      </Stack>

      <Box sx={{ flex: 1 }}>
        <Typography
          sx={{
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
            fontSize: { xs: "1.15rem", md: "1.25rem" },
            lineHeight: 1.2,
            color: active ? "#fff" : HOME.navyDeep,
          }}
        >
          {title}
        </Typography>
        <Typography
          sx={{
            mt: 1,
            color: active ? "rgba(255,255,255,0.72)" : HOME.inkMuted,
            fontSize: { xs: "0.88rem", md: "0.92rem" },
            lineHeight: 1.55,
          }}
        >
          {detail}
        </Typography>
      </Box>

      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mt: 0.5 }}>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: "0.86rem",
            color: active ? HOME.goldMuted : done ? HOME.navyMid : HOME.inkSoft,
          }}
        >
          {done ? "Review" : active ? "Continue" : "Open"}
        </Typography>
        <ArrowForwardRoundedIcon
          sx={{
            fontSize: 18,
            color: active ? HOME.goldMuted : done ? HOME.navyMid : HOME.inkSoft,
          }}
        />
      </Stack>
    </Box>
  );
}

export default function DriverHome() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getUser());
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [hasPhoto, setHasPhoto] = useState(Boolean(user?.profile_image_url));
  const [hasLicense, setHasLicense] = useState(Boolean(user?.has_driver_profile));
  const [hasBusiness, setHasBusiness] = useState(false);
  const [hasVehicle, setHasVehicle] = useState(false);
  const [hasCost, setHasCost] = useState(false);
  const [hasImage, setHasImage] = useState(false);
  const [hasDocuments, setHasDocuments] = useState(false);
  const [hasPayment, setHasPayment] = useState(false);
  const [setupComplete, setSetupComplete] = useState(() =>
    Boolean(user?.driver_verified || user?.driver_onboarding_complete || user?.has_driver_profile)
  );
  const [verificationStatus, setVerificationStatus] = useState(() =>
    user?.verification_status || (user?.driver_verified ? "verified" : "pending")
  );
  const [canReceiveJobs, setCanReceiveJobs] = useState(() =>
    Boolean(user?.driver_verified || user?.verification_status === "verified")
  );
  const [mapBase, setMapBase] = useState("osm");
  const [vehicleKind, setVehicleKind] = useState("van");

  const { location, error: geoError, lastSyncedAt, online } = useLiveLocation({
    enabled: Boolean(user && hasSession()),
    minIntervalMs: 3000,
    minMoveMeters: 10,
    forceIntervalMs: 10000,
  });
  const heading = useTravelHeading(location);

  const { active: activeJobs } = useDriverJobs({
    enabled: Boolean(user && hasSession()),
  });
  const activeRoutes = useOfferRoutes(activeJobs, location);

  const loadSetup = useCallback(async () => {
    const res = await fetch("/api/drivers/me", { headers: sessionAuthHeaders() });
    const data = await res.json().catch(() => ({}));

    if (res.status === 404 || data.code === "DRIVER_ONBOARDING_REQUIRED") {
      setHasPhoto(false);
      setHasLicense(false);
      setHasBusiness(false);
      setHasVehicle(false);
      setHasCost(false);
      setHasImage(false);
      setHasDocuments(false);
      setHasPayment(false);
      setSetupComplete(false);
      setVerificationStatus("pending");
      setCanReceiveJobs(false);
      setProfileError("");
      return;
    }

    if (!res.ok || !data.success) {
      throw new Error(data.message || "Unable to load driver setup");
    }

    const bundle = data.data;
    const setup = data.setup || {};
    const profile = bundle?.driver_profile;
    const transporter = bundle?.owned_transporters?.[0];
    const vehicles =
      bundle?.owned_transporters?.flatMap((t) => t.vehicles || []) || [];
    // Cost step is only done once a rate per km is saved (other fields are optional).
    const withCost = vehicles.some((v) => v.cost_profile?.rate_per_km != null);
    const withImage = vehicles.some((v) => Boolean(v.image_url));
    const withDocs = vehicles.some((v) => (v.documents || []).length > 0);

    const withAvatar = Boolean(bundle?.profile_image_url);
    const withBusiness = Boolean(
      profile?.emergency_contact_name ||
        profile?.emergency_contact_phone ||
        transporter?.legal_name ||
        transporter?.display_name ||
        transporter?.registration_number ||
        transporter?.tax_pin
    );
    setHasPhoto(withAvatar);
    setHasLicense(Boolean(profile?.license_number));
    setHasBusiness(withBusiness);
    setHasVehicle(vehicles.length > 0);
    setVehicleKind(
      vehicleKindFromVehicle(vehicles.find((v) => v.vehicle_type) || vehicles[0])
    );
    setHasCost(Boolean(withCost));
    setHasImage(withImage);
    setHasDocuments(withDocs);
    setHasPayment(Boolean(setup.has_payment_account));
    setSetupComplete(Boolean(setup.setup_complete));
    setVerificationStatus(setup.verification_status || profile?.verification_status || "pending");
    setCanReceiveJobs(Boolean(setup.driver_verified || setup.verification_status === "verified"));
    setProfileError("");

    const nextStatus =
      setup.verification_status || profile?.verification_status || "pending";
    const nextVerified = Boolean(
      setup.driver_verified || nextStatus === "verified"
    );
    setUser((prev) => {
      const nextUser = {
        ...prev,
        role: bundle.role || prev?.role,
        profile_image_url: bundle?.profile_image_url || prev?.profile_image_url || null,
        has_driver_profile: Boolean(profile),
        driver_onboarding_complete: Boolean(profile?.license_number),
        verification_status: nextStatus,
        driver_verified: nextVerified,
      };
      updateStoredUser(nextUser);
      window.dispatchEvent(new Event("lodit-auth-user"));
      return nextUser;
    });
  }, []);

  useEffect(() => {
    const stored = getUser();

    if (!hasSession() || !stored) {
      navigate("/login", { replace: true });
      return undefined;
    }
    if (stored.role !== "driver" && stored.role !== "admin") {
      navigate("/customer/map", { replace: true });
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        await loadSetup();
      } catch (err) {
        if (!cancelled) setProfileError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate, loadSetup]);

  const steps = useMemo(
    () => [
      {
        key: "photo",
        n: 1,
        done: hasPhoto,
        title: "Profile photo",
        detail: hasPhoto
          ? "Your profile photo is on file."
          : "Add a clear photo for your driver account.",
        icon: <AccountCircleRoundedIcon />,
      },
      {
        key: "license",
        n: 2,
        done: hasLicense,
        title: "License",
        detail: hasLicense
          ? "License and ID details are saved."
          : "Add license number, class, expiry and ID.",
        icon: <BadgeRoundedIcon />,
      },
      {
        key: "business",
        n: 3,
        done: hasBusiness,
        title: "Contacts & business",
        detail: hasBusiness
          ? "Emergency contacts and business details are set."
          : "Add emergency contacts and transporter details.",
        icon: <BusinessCenterRoundedIcon />,
      },
      {
        key: "vehicle",
        n: 4,
        done: hasVehicle,
        title: "Vehicle",
        detail: hasVehicle
          ? "Your vehicle is linked and ready."
          : "Register your truck, van or pickup.",
        icon: <DirectionsCarFilledRoundedIcon />,
      },
      {
        key: "cost",
        n: 5,
        done: hasCost,
        title: "Cost calculation",
        detail: hasCost
          ? "Trip pricing inputs are set."
          : "Set fuel, maintenance and margin for quotes.",
        icon: <PaymentsRoundedIcon />,
      },
      {
        key: "image",
        n: 6,
        done: hasImage,
        title: "Vehicle image",
        detail: hasImage
          ? "Vehicle photo is on file."
          : "Upload a clear photo of your vehicle.",
        icon: <ImageRoundedIcon />,
      },
      {
        key: "documents",
        n: 7,
        done: hasDocuments,
        title: "Documents",
        detail: hasDocuments
          ? "Vehicle documents uploaded."
          : "Add logbook, insurance or road license.",
        icon: <DescriptionRoundedIcon />,
      },
      {
        key: "payout",
        n: 8,
        done: hasPayment,
        title: "Payout",
        detail: hasPayment
          ? "Bank payout details are saved."
          : "Add the bank account for your earnings.",
        icon: <AccountBalanceRoundedIcon />,
      },
    ],
    [hasPhoto, hasLicense, hasBusiness, hasVehicle, hasCost, hasImage, hasDocuments, hasPayment]
  );

  const doneCount = steps.filter((s) => s.done).length;
  const progress = Math.round((doneCount / steps.length) * 100);
  const activeIndex = steps.findIndex((s) => !s.done);
  const sideSteps = steps.filter((s) => s.key === "photo" || s.key === "license");
  const bottomSteps = steps.filter((s) => s.key !== "photo" && s.key !== "license");
  const activeTile = WORKSPACE_TILES[mapBase] || WORKSPACE_TILES.osm;

  return (
    <Box
      sx={{
        minHeight: "100%",
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        overflowX: "hidden",
        p: { xs: 1.5, sm: "19px" },
        display: "flex",
        flexDirection: "column",
        gap: { xs: 1.5, sm: "19px" },
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        background: `
          radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.14) 0%, transparent 55%),
          radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.12) 0%, transparent 50%),
          linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
        `,
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: { xs: 2.5, md: 3 },
        }}
      >
        {loading ? (
          <>
            <Box
              sx={{
                width: "100%",
                minWidth: 0,
                display: "grid",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  lg: "minmax(0, 1.35fr) minmax(0, 0.9fr)",
                },
                gap: { xs: 2, md: 2.5 },
              }}
            >
              <Skeleton
                variant="rounded"
                animation="wave"
                sx={{
                  height: { xs: 200, md: 230 },
                  borderRadius: 4,
                  bgcolor: "rgba(11,31,58,0.08)",
                }}
              />
              <Skeleton
                variant="rounded"
                animation="wave"
                sx={{
                  height: { xs: 180, md: 230 },
                  borderRadius: 4,
                  bgcolor: "rgba(11,31,58,0.06)",
                }}
              />
            </Box>
            <Box>
              <Skeleton
                variant="text"
                width={140}
                height={32}
                sx={{ mb: 1.75, bgcolor: "rgba(11,31,58,0.08)" }}
              />
              <Box
                sx={{
                  width: "100%",
                  minWidth: 0,
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(6, minmax(0, 1fr))",
                  },
                  gap: { xs: 1.5, md: 2 },
                }}
              >
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <Skeleton
                    key={i}
                    variant="rounded"
                    animation="wave"
                    sx={{
                      height: { xs: 160, md: 190 },
                      borderRadius: 3,
                      bgcolor: "rgba(11,31,58,0.06)",
                      gridColumn: {
                        sm: "span 1",
                        md: "span 2",
                      },
                    }}
                  />
                ))}
              </Box>
            </Box>
          </>
        ) : (
          <>
            <Box
              sx={{
                width: "100%",
                minWidth: 0,
                p: { xs: 1.75, sm: 2.15 },
                borderRadius: 3.5,
                color: "#fff",
                background:
                  verificationStatus === "rejected"
                    ? "linear-gradient(135deg, #4C0519 0%, #7F1D1D 55%, #991B1B 100%)"
                    : `linear-gradient(135deg, #071426 0%, ${HOME.navyDeep} 48%, #1A3A63 100%)`,
                border: "1px solid rgba(255,255,255,0.1)",
                boxShadow: "0 12px 28px rgba(7, 20, 38, 0.12)",
                position: "relative",
                overflow: "hidden",
                "&::before": {
                  content: '""',
                  position: "absolute",
                  inset: 0,
                  background:
                    "radial-gradient(ellipse 60% 70% at 100% 0%, rgba(241,90,34,0.22) 0%, transparent 55%)",
                  pointerEvents: "none",
                },
              }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.75}
                justifyContent="space-between"
                alignItems={{ xs: "stretch", sm: "center" }}
                sx={{ position: "relative", zIndex: 1 }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography
                    sx={{
                      fontSize: "0.66rem",
                      fontWeight: 800,
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      color: "rgba(255,255,255,0.62)",
                      mb: 0.5,
                    }}
                  >
                    {canReceiveJobs
                      ? "Ready for jobs"
                      : verificationStatus === "rejected"
                        ? "Action needed"
                        : setupComplete
                          ? "Awaiting verification"
                          : "Path to your first job"}
                  </Typography>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: "1.05rem", sm: "1.15rem" },
                      letterSpacing: "-0.02em",
                      lineHeight: 1.25,
                      mb: 0.45,
                    }}
                  >
                    {canReceiveJobs
                      ? "You are verified and can receive job offers"
                      : verificationStatus === "rejected"
                        ? "Update your setup, then wait for another review"
                        : setupComplete
                          ? "Setup complete — admin must verify you before jobs"
                          : "Finish setup → get verified → then receive jobs"}
                  </Typography>
                  <Typography
                    sx={{
                      color: "rgba(255,255,255,0.76)",
                      fontSize: "0.84rem",
                      lineHeight: 1.45,
                      maxWidth: 640,
                    }}
                  >
                    {canReceiveJobs
                      ? "Stay online with live GPS so customers can match you on the map."
                      : verificationStatus === "rejected"
                        ? "Fix the rejected details in driver setup so admin can approve your account."
                        : setupComplete
                          ? "Once verified, you appear on the customer map and can start getting deliveries."
                          : `Complete the remaining setup steps (${doneCount}/${steps.length} done). After admin verification, you can get jobs.`}
                  </Typography>
                </Box>
                {!canReceiveJobs ? (
                  <Button
                    variant="contained"
                    endIcon={<ArrowForwardRoundedIcon />}
                    onClick={() =>
                      navigate("/driver/setup", {
                        state: { from: "home" },
                      })
                    }
                    sx={{
                      alignSelf: { xs: "stretch", sm: "center" },
                      flexShrink: 0,
                      bgcolor: HOME.gold,
                      color: "#fff",
                      fontWeight: 800,
                      textTransform: "none",
                      borderRadius: 2.5,
                      px: 2,
                      py: 1.05,
                      "&:hover": { bgcolor: "#d94e1a" },
                    }}
                  >
                    {setupComplete ? "Review setup" : "Continue setup"}
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    endIcon={<ArrowForwardRoundedIcon />}
                    onClick={() => navigate("/driver/jobs")}
                    sx={{
                      alignSelf: { xs: "stretch", sm: "center" },
                      flexShrink: 0,
                      bgcolor: HOME.gold,
                      color: "#fff",
                      fontWeight: 800,
                      textTransform: "none",
                      borderRadius: 2.5,
                      px: 2,
                      py: 1.05,
                      "&:hover": { bgcolor: "#d94e1a" },
                    }}
                  >
                    View jobs
                  </Button>
                )}
              </Stack>
            </Box>

            <Box
              sx={{
                width: "100%",
                minWidth: 0,
                display: "grid",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  lg: "minmax(0, 1.35fr) minmax(0, 0.9fr)",
                },
                gap: { xs: 2, md: 2.5 },
                alignItems: "stretch",
              }}
            >
              {/* Left: Kenya map */}
              <Box
                sx={{
                  minWidth: 0,
                  maxWidth: "100%",
                  borderRadius: 4,
                  overflow: "hidden",
                  bgcolor: "#fff",
                  border: "1px solid rgba(11,31,58,0.08)",
                  boxShadow: "0 12px 30px rgba(11,31,58,0.06)",
                  display: "flex",
                  flexDirection: "column",
                  minHeight: { xs: 340, md: 440 },
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 1,
                    px: { xs: 1.75, sm: 2.25 },
                    py: 1.25,
                    borderBottom: "1px solid rgba(11,31,58,0.08)",
                    bgcolor: "rgba(255,255,255,0.92)",
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{ minWidth: 0, width: "100%" }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography
                        sx={{
                          fontFamily: HOME.fontDisplay,
                          fontWeight: 800,
                          fontSize: { xs: "0.95rem", sm: "1rem" },
                          color: HOME.navyDeep,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        Kenya operations map
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: "0.78rem",
                          color: HOME.inkMuted,
                          display: { xs: "none", sm: "block" },
                        }}
                        noWrap
                      >
                        {location
                          ? `Your GPS: ${Number(location.latitude).toFixed(4)}, ${Number(location.longitude).toFixed(4)}`
                          : "Focused on Kenya · live GPS syncs automatically"}
                      </Typography>
                    </Box>

                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<OpenInFullRoundedIcon sx={{ fontSize: 15 }} />}
                      onClick={() => navigate("/driver/map")}
                      sx={{
                        flexShrink: 0,
                        ml: "auto",
                        textTransform: "none",
                        fontWeight: 700,
                        fontSize: "0.76rem",
                        color: HOME.navyDeep,
                        borderColor: "rgba(11,31,58,0.16)",
                        borderRadius: 1.5,
                        whiteSpace: "nowrap",
                        "&:hover": { borderColor: HOME.gold, bgcolor: "rgba(241,90,34,0.06)" },
                      }}
                    >
                      Full map
                    </Button>
                  </Stack>

                  <ButtonGroup
                    size="small"
                    variant="outlined"
                    aria-label="Workspace map view"
                    sx={{ alignSelf: { xs: "stretch", sm: "flex-start" } }}
                  >
                    <Button
                      type="button"
                      startIcon={<MapRoundedIcon sx={{ fontSize: 15 }} />}
                      onClick={() => setMapBase("osm")}
                      sx={{
                        flex: { xs: 1, sm: "initial" },
                        textTransform: "none",
                        fontWeight: 700,
                        fontSize: "0.76rem",
                        px: 1.15,
                        color: mapBase === "osm" ? "#fff" : HOME.navyDeep,
                        bgcolor: mapBase === "osm" ? HOME.navyDeep : "#fff",
                        borderColor: "rgba(11,31,58,0.16)",
                        "&:hover": {
                          bgcolor: mapBase === "osm" ? HOME.navyMid : "rgba(11,31,58,0.04)",
                          borderColor: "rgba(11,31,58,0.16)",
                        },
                      }}
                    >
                      Map
                    </Button>
                    <Button
                      type="button"
                      startIcon={<SatelliteAltRoundedIcon sx={{ fontSize: 15 }} />}
                      onClick={() => setMapBase("satellite")}
                      sx={{
                        flex: { xs: 1, sm: "initial" },
                        textTransform: "none",
                        fontWeight: 700,
                        fontSize: "0.76rem",
                        px: 1.15,
                        color: mapBase === "satellite" ? "#fff" : HOME.navyDeep,
                        bgcolor: mapBase === "satellite" ? HOME.navyDeep : "#fff",
                        borderColor: "rgba(11,31,58,0.16)",
                        "&:hover": {
                          bgcolor: mapBase === "satellite" ? HOME.navyMid : "rgba(11,31,58,0.04)",
                          borderColor: "rgba(11,31,58,0.16)",
                        },
                      }}
                    >
                      Satellite
                    </Button>
                  </ButtonGroup>
                </Box>

                <Box
                  sx={{
                    flex: 1,
                    minHeight: { xs: 280, md: 370 },
                    width: "100%",
                    position: "relative",
                    bgcolor: "#cfd8e3",
                    "& .leaflet-container": {
                      width: "100%",
                      height: "100%",
                      minHeight: { xs: "280px", md: "370px" },
                    },
                  }}
                >
                  <MapContainer
                    key={`driver-home-map-${mapBase}`}
                    center={KENYA_CENTER}
                    zoom={KENYA_ZOOM}
                    minZoom={3}
                    maxZoom={19}
                    scrollWheelZoom
                    style={{ width: "100%", height: "100%" }}
                  >
                    <TileLayer
                      url={activeTile.url}
                      attribution={activeTile.attribution}
                      maxZoom={19}
                    />
                    <WorkspaceMapFixSize />
                    {activeJobs.map((job) => (
                      <JobRouteLayer key={`home-active-${job.id}`} job={job} route={activeRoutes[job.id]} />
                    ))}
                    <FitJobRoute jobs={activeJobs} routes={activeRoutes} />
                    {location?.latitude != null && location?.longitude != null ? (
                      <LiveVehicleMarker
                        latitude={Number(location.latitude)}
                        longitude={Number(location.longitude)}
                        kind={vehicleKind}
                        heading={heading}
                        glideMs={3000}
                        routeLine={navigationRouteLine(
                          activeRoutes[
                            (
                              activeJobs.find((j) =>
                                ["picked_up", "in_transit", "assigned"].includes(j.delivery_status)
                              ) || activeJobs[0]
                            )?.id
                          ]
                        )}
                        popupHtml='<div class="lodit-popup-badge lodit-popup-badge--driver">You · Driver</div><div class="lodit-popup-title">You · on route</div>'
                      />
                    ) : null}
                  </MapContainer>
                </Box>
              </Box>

              {/* Right: Setup progress + Profile photo & License cards */}
              <Stack spacing={{ xs: 2, md: 2.25 }} sx={{ minWidth: 0, maxWidth: "100%" }}>
                <Box
                  sx={{
                    minWidth: 0,
                    maxWidth: "100%",
                    p: { xs: 2, md: 2.75 },
                    borderRadius: 4,
                    bgcolor: "rgba(255,255,255,0.78)",
                    border: "1px solid rgba(11,31,58,0.07)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Box>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="baseline"
                      spacing={1}
                      sx={{ minWidth: 0 }}
                    >
                      <Typography
                        sx={{
                          fontFamily: HOME.fontDisplay,
                          fontWeight: 800,
                          fontSize: "1.05rem",
                          minWidth: 0,
                        }}
                      >
                        Setup progress
                      </Typography>
                      <Typography
                        sx={{
                          fontFamily: HOME.fontDisplay,
                          fontWeight: 800,
                          fontSize: "1.35rem",
                          color: HOME.gold,
                          flexShrink: 0,
                        }}
                      >
                        {progress}%
                      </Typography>
                    </Stack>
                    <Typography sx={{ color: HOME.inkMuted, fontSize: "0.85rem", mt: 0.5 }}>
                      {doneCount} of {steps.length} steps complete
                    </Typography>

                    <Box
                      sx={{
                        mt: 2,
                        height: 10,
                        borderRadius: 999,
                        bgcolor: "rgba(11,31,58,0.08)",
                        overflow: "hidden",
                      }}
                    >
                      <Box
                        sx={{
                          width: `${progress}%`,
                          height: "100%",
                          borderRadius: 999,
                          background: `linear-gradient(90deg, ${HOME.gold} 0%, ${HOME.goldMuted} 100%)`,
                          transition: "width 0.45s ease",
                        }}
                      />
                    </Box>
                  </Box>

                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      p: 1.5,
                      borderRadius: 2.5,
                      minWidth: 0,
                      maxWidth: "100%",
                      bgcolor: online ? "rgba(241,90,34,0.08)" : "rgba(11,31,58,0.04)",
                    }}
                  >
                    <Box
                      sx={{
                        width: 40,
                        height: 40,
                        flexShrink: 0,
                        borderRadius: "12px",
                        display: "grid",
                        placeItems: "center",
                        bgcolor: online ? HOME.gold : "rgba(11,31,58,0.08)",
                        color: online ? "#fff" : HOME.inkSoft,
                        position: "relative",
                        "@keyframes loditPulse": {
                          "0%, 100%": { boxShadow: "0 0 0 0 rgba(241,90,34,0.45)" },
                          "50%": { boxShadow: "0 0 0 8px rgba(241,90,34,0)" },
                        },
                        animation: online ? "loditPulse 2s ease infinite" : "none",
                      }}
                    >
                      <SensorsRoundedIcon fontSize="small" />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: "0.9rem" }}>
                        {geoError ? "GPS needs attention" : online ? "Live GPS" : "Waiting for GPS"}
                      </Typography>
                      <Typography
                        sx={{
                          color: HOME.inkMuted,
                          fontSize: "0.78rem",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {geoError
                          ? geoError
                          : online
                            ? `Synced ${lastSyncedAt ? lastSyncedAt.toLocaleTimeString() : "—"}${
                                location?.accuracy
                                  ? ` · ±${Math.round(location.accuracy)}m`
                                  : ""
                              }`
                            : "Allow location so customers can find you"}
                      </Typography>
                    </Box>
                  </Box>

                  {profileError ? (
                    <Typography sx={{ color: "#c62828", fontSize: "0.85rem" }}>
                      {profileError}
                    </Typography>
                  ) : null}
                </Box>

                {/* Photo & License cards beside the progress card */}
                <Box
                  sx={{
                    width: "100%",
                    minWidth: 0,
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
                    gap: { xs: 1.5, md: 2 },
                  }}
                >
                  {sideSteps.map((step) => {
                    const stepIndex = steps.findIndex((s) => s.key === step.key);
                    return (
                      <Box key={step.key} sx={{ minWidth: 0, height: "100%" }}>
                        <SetupStep
                          index={stepIndex}
                          done={step.done}
                          active={!step.done && stepIndex === activeIndex}
                          title={step.title}
                          detail={step.detail}
                          icon={step.icon}
                          onClick={() =>
                            navigate(`/driver/setup?step=${step.n}`, {
                              state: { from: "home", step: step.n },
                            })
                          }
                        />
                      </Box>
                    );
                  })}
                </Box>
              </Stack>
            </Box>

            <Box>
              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 800,
                  fontSize: { xs: "1.05rem", md: "1.15rem" },
                  mb: 1.75,
                }}
              >
                Your steps
              </Typography>

              <Box
                sx={{
                  width: "100%",
                  minWidth: 0,
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(6, minmax(0, 1fr))",
                  },
                  gap: { xs: 1.5, md: 2 },
                }}
              >
                {bottomSteps.map((step) => {
                  const stepIndex = steps.findIndex((s) => s.key === step.key);
                  return (
                    <Box
                      key={step.key}
                      sx={{
                        minWidth: 0,
                        height: "100%",
                        gridColumn: {
                          sm: "span 1",
                          md: "span 2",
                        },
                      }}
                    >
                      <SetupStep
                        index={stepIndex}
                        done={step.done}
                        active={!step.done && stepIndex === activeIndex}
                        title={step.title}
                        detail={step.detail}
                        icon={step.icon}
                        onClick={() =>
                          navigate(`/driver/setup?step=${step.n}`, {
                            state: { from: "home", step: step.n },
                          })
                        }
                      />
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
