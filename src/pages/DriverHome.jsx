import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import BadgeRoundedIcon from "@mui/icons-material/BadgeRounded";
import CalculateRoundedIcon from "@mui/icons-material/CalculateRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { HOME } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";

function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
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
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        p: { xs: 2.25, md: 2.75 },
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
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [hasProfile, setHasProfile] = useState(Boolean(user?.has_driver_profile));
  const [hasVehicle, setHasVehicle] = useState(false);
  const [hasCost, setHasCost] = useState(false);

  const { location, error: geoError, lastSyncedAt, online } = useLiveLocation({
    enabled: Boolean(user && localStorage.getItem("token")),
    minIntervalMs: 3000,
    minMoveMeters: 10,
    forceIntervalMs: 10000,
  });

  const loadSetup = useCallback(async () => {
    const res = await fetch("/api/drivers/me", { headers: authHeaders() });
    const data = await res.json().catch(() => ({}));

    if (res.status === 404 || data.code === "DRIVER_ONBOARDING_REQUIRED") {
      setHasProfile(false);
      setHasVehicle(false);
      setHasCost(false);
      setProfileError("");
      return;
    }

    if (!res.ok || !data.success) {
      throw new Error(data.message || "Unable to load driver setup");
    }

    const bundle = data.data;
    const profile = bundle?.driver_profile;
    const vehicles =
      bundle?.owned_transporters?.flatMap((t) => t.vehicles || []) || [];
    const withCost = vehicles.some((v) => v.cost_profile);

    setHasProfile(Boolean(profile?.license_number));
    setHasVehicle(vehicles.length > 0);
    setHasCost(Boolean(withCost));
    setProfileError("");

    setUser((prev) => {
      const nextUser = {
        ...prev,
        role: bundle.role || prev?.role,
        has_driver_profile: Boolean(profile),
        driver_onboarding_complete: Boolean(profile?.license_number),
      };
      localStorage.setItem("user", JSON.stringify(nextUser));
      return nextUser;
    });
  }, []);

  useEffect(() => {
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      stored = null;
    }

    if (!localStorage.getItem("token") || !stored) {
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
        key: "profile",
        done: hasProfile,
        title: "Driver profile",
        detail: hasProfile
          ? "License and driver details are on file."
          : "Add your license, ID and emergency contact.",
        icon: <BadgeRoundedIcon />,
      },
      {
        key: "vehicle",
        done: hasVehicle,
        title: "Vehicle",
        detail: hasVehicle
          ? "Your vehicle is linked and ready."
          : "Register your truck, van or pickup.",
        icon: <LocalShippingRoundedIcon />,
      },
      {
        key: "cost",
        done: hasCost,
        title: "Cost calculation",
        detail: hasCost
          ? "Trip pricing inputs are set."
          : "Set fuel, maintenance and margin for quotes.",
        icon: <CalculateRoundedIcon />,
      },
    ],
    [hasProfile, hasVehicle, hasCost]
  );

  const doneCount = steps.filter((s) => s.done).length;
  const progress = Math.round((doneCount / steps.length) * 100);
  const setupComplete = doneCount === steps.length;
  const activeIndex = steps.findIndex((s) => !s.done);

  return (
    <Box
      sx={{
        minHeight: "100%",
        width: "100%",
        boxSizing: "border-box",
        p: "19px",
        display: "flex",
        flexDirection: "column",
        gap: "19px",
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
                display: "grid",
                gridTemplateColumns: { xs: "1fr", lg: "1.35fr 0.9fr" },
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
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                  gap: { xs: 1.5, md: 2 },
                }}
              >
                {[0, 1, 2].map((i) => (
                  <Skeleton
                    key={i}
                    variant="rounded"
                    animation="wave"
                    sx={{
                      height: { xs: 160, md: 190 },
                      borderRadius: 3,
                      bgcolor: "rgba(11,31,58,0.06)",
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
                display: "grid",
                gridTemplateColumns: { xs: "1fr", lg: "1.35fr 0.9fr" },
                gap: { xs: 2, md: 2.5 },
                alignItems: "stretch",
              }}
            >
              <Box
                sx={{
                  p: { xs: 2.5, sm: 3, md: 3.5 },
                  borderRadius: 4,
                  background: HOME.navyGradient,
                  color: "#fff",
                  position: "relative",
                  overflow: "hidden",
                  minHeight: { xs: 200, md: 230 },
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  animation: "loditHeroIn 0.5s ease both",
                  "@keyframes loditHeroIn": {
                    from: { opacity: 0, transform: "translateY(10px)" },
                    to: { opacity: 1, transform: "translateY(0)" },
                  },
                }}
              >
                <Box
                  sx={{
                    position: "absolute",
                    width: 280,
                    height: 280,
                    right: -60,
                    top: -80,
                    borderRadius: "50%",
                    background:
                      "radial-gradient(circle, rgba(241,90,34,0.35) 0%, transparent 68%)",
                    pointerEvents: "none",
                  }}
                />
                <Box sx={{ position: "relative", maxWidth: 560 }}>
                  <Typography
                    sx={{
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      color: "rgba(255,255,255,0.55)",
                      mb: 1,
                    }}
                  >
                    {setupComplete ? "Ready" : "Onboarding"}
                  </Typography>
                  <Typography
                    sx={{
                      fontFamily: HOME.fontDisplay,
                      fontWeight: 800,
                      fontSize: { xs: "1.6rem", sm: "1.9rem", md: "2.15rem" },
                      lineHeight: 1.15,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {setupComplete
                      ? "You're ready for jobs"
                      : "Complete your driver setup"}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 1.25,
                      color: "rgba(255,255,255,0.72)",
                      fontSize: { xs: "0.92rem", md: "1rem" },
                      lineHeight: 1.55,
                      maxWidth: "42ch",
                    }}
                  >
                    Finish profile, vehicle and costs. GPS stays live in the background
                    as you move.
                  </Typography>
                </Box>

                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.25}
                  sx={{ position: "relative", mt: 3 }}
                >
                  <Button
                    variant="contained"
                    endIcon={<ArrowForwardRoundedIcon />}
                    onClick={() =>
                      navigate("/driver/setup", { state: { from: "home" } })
                    }
                    sx={{
                      textTransform: "none",
                      fontWeight: 800,
                      bgcolor: HOME.gold,
                      color: "#fff",
                      borderRadius: 2.5,
                      px: 2.5,
                      py: 1.2,
                      boxShadow: "0 10px 24px rgba(241,90,34,0.35)",
                      "&:hover": { bgcolor: HOME.goldMuted },
                      width: { xs: "100%", sm: "auto" },
                    }}
                  >
                    {setupComplete ? "Update setup" : "Continue setup"}
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<MapRoundedIcon />}
                    onClick={() => navigate("/driver/map")}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      color: "#fff",
                      borderColor: "rgba(255,255,255,0.28)",
                      borderRadius: 2.5,
                      px: 2.25,
                      py: 1.15,
                      "&:hover": {
                        borderColor: "rgba(255,255,255,0.5)",
                        bgcolor: "rgba(255,255,255,0.06)",
                      },
                      width: { xs: "100%", sm: "auto" },
                    }}
                  >
                    Live map
                  </Button>
                </Stack>
              </Box>

              <Box
                sx={{
                  p: { xs: 2.25, md: 2.75 },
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
                  <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                    <Typography
                      sx={{
                        fontFamily: HOME.fontDisplay,
                        fontWeight: 800,
                        fontSize: "1.05rem",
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
                    bgcolor: online ? "rgba(241,90,34,0.08)" : "rgba(11,31,58,0.04)",
                  }}
                >
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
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
                  <Box sx={{ minWidth: 0 }}>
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
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                  gap: { xs: 1.5, md: 2 },
                }}
              >
                {steps.map((step, index) => (
                  <SetupStep
                    key={step.key}
                    index={index}
                    done={step.done}
                    active={!step.done && index === activeIndex}
                    title={step.title}
                    detail={step.detail}
                    icon={step.icon}
                    onClick={() =>
                      navigate("/driver/setup", { state: { from: "home" } })
                    }
                  />
                ))}
              </Box>
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
