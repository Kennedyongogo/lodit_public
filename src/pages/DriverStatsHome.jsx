import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import BadgeRoundedIcon from "@mui/icons-material/BadgeRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import HourglassTopRoundedIcon from "@mui/icons-material/HourglassTopRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import TrendingDownRoundedIcon from "@mui/icons-material/TrendingDownRounded";
import NotificationsOffRoundedIcon from "@mui/icons-material/NotificationsOffRounded";
import { HOME } from "../components/Home/homeShared";
import { sessionAuthHeaders, getUser, updateStoredUser } from "../auth/sessionAuth";

const COMPLIANCE_DISMISS_KEY = "lodit-driver-compliance-dismiss";

/** Stable id for a warning set (ignore changing day counts so refresh stays dismissed). */
function complianceFingerprint(warnings = []) {
  return warnings
    .map((w) => `${String(w.label || "").trim().toLowerCase()}:${w.status || "expiring"}`)
    .filter(Boolean)
    .sort()
    .join("|");
}

function readDismissedCompliance() {
  try {
    return localStorage.getItem(COMPLIANCE_DISMISS_KEY) || "";
  } catch {
    return "";
  }
}

function writeDismissedCompliance(fingerprint) {
  try {
    if (fingerprint) localStorage.setItem(COMPLIANCE_DISMISS_KEY, fingerprint);
    else localStorage.removeItem(COMPLIANCE_DISMISS_KEY);
  } catch {
    /* ignore */
  }
}

function readStoredReadiness() {
  try {
    const u = getUser();
    if (!u) return {};
    const status =
      u.verification_status ||
      (u.driver_verified ? "verified" : undefined);
    if (!status && !u.driver_onboarding_complete && !u.has_driver_profile) {
      return {};
    }
    const verified = Boolean(u.driver_verified || status === "verified");
    return {
      verification_status: status || (u.driver_onboarding_complete ? "pending" : undefined),
      driver_verified: verified,
      can_receive_jobs: verified,
      setup_complete: Boolean(
        verified || u.driver_onboarding_complete || u.has_driver_profile
      ),
      awaiting_admin_verification: Boolean(
        !verified && status === "pending" && (u.driver_onboarding_complete || u.has_driver_profile)
      ),
    };
  } catch {
    return {};
  }
}

function readinessCopy(readiness = {}) {
  const status = readiness.verification_status || "pending";
  if (readiness.can_receive_jobs || status === "verified") {
    return {
      tone: "ready",
      eyebrow: "You are live",
      title: "Verified — you can receive jobs",
      detail:
        "Your account is approved. Stay online in Workspace or Live Map so customers can match you with deliveries.",
      cta: "Open Workspace",
      ctaTo: "/driver",
      accent: HOME.gold,
    };
  }
  if (status === "rejected") {
    return {
      tone: "rejected",
      eyebrow: "Action needed",
      title: "Update your setup to get verified",
      detail:
        "Admin rejected your current setup. Fix the flagged details, then wait for another review before you can get jobs.",
      cta: "Fix driver setup",
      ctaTo: "/driver/setup",
      accent: "#B42318",
    };
  }
  if (readiness.awaiting_admin_verification || readiness.setup_complete) {
    return {
      tone: "pending",
      eyebrow: "Almost there",
      title: "Setup complete — awaiting verification",
      detail:
        "Admin is reviewing your documents. Once verified, you can appear on the customer map and start receiving job offers.",
      cta: "Review your setup",
      ctaTo: "/driver/setup",
      accent: HOME.gold,
    };
  }
  return {
    tone: "setup",
    eyebrow: "Path to your first job",
    title: "Finish driver setup to get verified",
    detail:
      "Complete your profile, vehicle, pricing, and documents. After admin verification, you can receive jobs from customers.",
    cta: "Continue driver setup",
    ctaTo: "/driver/setup",
    accent: HOME.navyDeep,
  };
}

function PathStep({ n, label, active, done, icon }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
      <Box
        sx={{
          width: 28,
          height: 28,
          borderRadius: "9px",
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          bgcolor: done
            ? "rgba(22,163,74,0.16)"
            : active
              ? "rgba(255,255,255,0.18)"
              : "rgba(255,255,255,0.08)",
          border: `1px solid ${
            done
              ? "rgba(22,163,74,0.35)"
              : active
                ? "rgba(255,255,255,0.28)"
                : "rgba(255,255,255,0.12)"
          }`,
          color: done ? "#86efac" : "#fff",
        }}
      >
        {done ? <CheckCircleRoundedIcon sx={{ fontSize: 16 }} /> : icon || (
          <Typography sx={{ fontSize: "0.72rem", fontWeight: 800 }}>{n}</Typography>
        )}
      </Box>
      <Typography
        sx={{
          fontSize: "0.78rem",
          fontWeight: active || done ? 800 : 600,
          color: done ? "#86efac" : active ? "#fff" : "rgba(255,255,255,0.62)",
          lineHeight: 1.25,
        }}
      >
        {label}
      </Typography>
    </Stack>
  );
}

async function apiFetch(path) {
  const res = await fetch(path, {
    headers: sessionAuthHeaders({ json: false }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

const kes = (v) =>
  `KES ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const kmLabel = (v) =>
  `${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })} km`;

function weekDeltaText(current, previous, deltaPct) {
  if (!previous && current) return "Up from zero last week";
  if (!previous && !current) return "Same as last week";
  if (deltaPct == null || deltaPct === 0) return "Same as last week";
  return `${deltaPct > 0 ? "Up" : "Down"} ${Math.abs(deltaPct)}% from last week`;
}

function KpiCard({ icon, label, value, sub, accent, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.05, 0.25) }}
      style={{ minWidth: 0 }}
    >
      <Card
        elevation={0}
        sx={{
          p: 2.25,
          boxSizing: "border-box",
          borderRadius: 3.5,
          border: "1px solid rgba(11, 31, 58, 0.08)",
          bgcolor: "#fff",
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 4px 18px rgba(11, 31, 58, 0.04)",
          transition: "transform 0.2s ease, box-shadow 0.2s ease",
          "&:hover": {
            transform: "translateY(-2px)",
            boxShadow: "0 12px 28px rgba(11, 31, 58, 0.09)",
          },
          "&::before": {
            content: '""',
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            bgcolor: accent,
          },
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
          <Typography
            sx={{
              fontSize: "0.7rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.07em",
              color: HOME.inkSoft,
            }}
          >
            {label}
          </Typography>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2.5,
              bgcolor: `${accent}16`,
              color: accent,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        </Stack>
        <Typography
          sx={{
            mt: 1.4,
            fontWeight: 800,
            fontSize: "1.45rem",
            color: HOME.navyDeep,
            lineHeight: 1.15,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value}
        </Typography>
        {sub ? (
          <Typography sx={{ fontSize: "0.76rem", color: HOME.inkMuted, mt: 0.5 }}>
            {sub}
          </Typography>
        ) : null}
      </Card>
    </motion.div>
  );
}

function ProgressRow({ label, pct, detail, color }) {
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.6 }}>
        <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: HOME.navyDeep }}>
          {label}
        </Typography>
        <Typography sx={{ fontSize: "0.76rem", fontWeight: 700, color: HOME.inkMuted }}>
          {detail} · <Box component="span" sx={{ color }}>{pct}%</Box>
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={Math.min(100, Math.max(0, pct))}
        sx={{
          height: 8,
          borderRadius: 999,
          bgcolor: "rgba(11,31,58,0.08)",
          "& .MuiLinearProgress-bar": { bgcolor: color, borderRadius: 999 },
        }}
      />
    </Box>
  );
}

export default function DriverStatsHome() {
  const navigate = useNavigate();
  const user = getUser();
  const firstName = String(user?.full_name || "Driver").trim().split(/\s+/)[0] || "Driver";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [optimisticReadiness] = useState(() => readStoredReadiness());
  const [dismissedComplianceKey, setDismissedComplianceKey] = useState(() =>
    readDismissedCompliance()
  );

  const loadStats = useCallback(async () => {
    try {
      const res = await apiFetch("/api/drivers/me/stats");
      setData(res.data || null);
      setError("");

      const status = res.data?.readiness?.verification_status || res.data?.kpis?.verification_status;
      if (status) {
        try {
          const prev = getUser();
          if (prev && (prev.verification_status !== status || prev.driver_verified !== (status === "verified"))) {
            const next = {
              ...prev,
              verification_status: status,
              driver_verified: status === "verified",
            };
            updateStoredUser(next);
            window.dispatchEvent(new Event("lodit-auth-user"));
          }
          if (prev?.id) {
            sessionStorage.removeItem(`lodit-setup-bootstrap:v1:${prev.id}`);
          }
        } catch {
          /* ignore storage errors */
        }
      }
    } catch (err) {
      setError(err.message || "Could not load your driver statistics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Keep pending/rejected drivers live-updating when admin verifies (no refresh).
  useEffect(() => {
    const status =
      data?.readiness?.verification_status || data?.kpis?.verification_status || "pending";
    if (status === "verified") return undefined;

    const id = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadStats();
    }, 8000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadStats();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [
    data?.readiness?.verification_status,
    data?.kpis?.verification_status,
    loadStats,
  ]);

  const kpis = data?.kpis || {};
  const readiness = data?.readiness || optimisticReadiness;
  const guide = readinessCopy({
    ...readiness,
    verification_status:
      readiness.verification_status || kpis.verification_status || optimisticReadiness.verification_status,
  });
  /* Avoid flashing "Finish setup" before API/local status is known. */
  const statusKnown = Boolean(
    data?.readiness?.verification_status ||
      data?.kpis?.verification_status ||
      optimisticReadiness.verification_status ||
      optimisticReadiness.driver_verified
  );
  const showSetupGuide = statusKnown && guide.tone !== "ready";
  const setupDone = Boolean(readiness.setup_complete) || guide.tone === "pending" || guide.tone === "ready";
  const verifiedDone = guide.tone === "ready";
  const trend = data?.daily_trend || [];
  const warnings = data?.compliance_warnings || [];
  const analysis = data?.analysis || {};
  const week = analysis.week || {};
  const distance = analysis.distance || {};
  const offers = analysis.offers || {};
  const services = analysis.services || [];
  const activeJob = analysis.active_job || null;
  const serviceMax = Math.max(...services.map((row) => Number(row.share_kes || 0)), 1);
  const offerMax = Math.max(Number(offers.received || 0), 1);
  const recent = data?.recent_deliveries || [];
  const warningKey = complianceFingerprint(warnings);

  const dismissCompliance = () => {
    if (!warningKey) return;
    setDismissedComplianceKey(warningKey);
    writeDismissedCompliance(warningKey);
  };

  const showComplianceAlert =
    warnings.length > 0 && Boolean(warningKey) && dismissedComplianceKey !== warningKey;

  return (
    <Box
      sx={{
        width: "100%",
        minHeight: "100dvh",
        bgcolor: "#F4F7FB",
        px: { xs: 1, sm: 1.5, md: 2 },
        pt: 1,
        pb: 3,
        boxSizing: "border-box",
      }}
    >
      {/* Header compresses to normal once verified; expands only for setup/review states */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <Box
          sx={{
            mb: 3,
            p: showSetupGuide ? { xs: 2.25, sm: 2.75 } : { xs: 1.75, sm: 2.15 },
            borderRadius: 4,
            color: "#fff",
            background:
              guide.tone === "rejected"
                ? "linear-gradient(135deg, #4C0519 0%, #7F1D1D 55%, #991B1B 100%)"
                : `linear-gradient(135deg, #071426 0%, ${HOME.navyDeep} 48%, #1A3A63 100%)`,
            border: "1px solid rgba(255,255,255,0.1)",
            boxShadow: "0 16px 36px rgba(7, 20, 38, 0.18)",
            position: "relative",
            overflow: "hidden",
            transition: "background 0.45s ease, padding 0.35s ease",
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
            spacing={showSetupGuide ? 2 : 0}
            sx={{ position: "relative", zIndex: 1 }}
          >
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", md: "center" }}
              spacing={1.5}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    fontWeight: 800,
                    fontSize:
                      guide.tone === "ready"
                        ? { xs: "1.2rem", sm: "1.4rem" }
                        : { xs: "1.35rem", sm: "1.65rem" },
                    letterSpacing: "-0.02em",
                    lineHeight: 1.15,
                  }}
                >
                  Welcome back, {firstName}
                </Typography>
                {guide.tone === "ready" ? (
                  <Typography
                    sx={{
                      color: "rgba(255,255,255,0.78)",
                      fontSize: "0.84rem",
                      mt: 0.45,
                      lineHeight: 1.4,
                      maxWidth: 560,
                    }}
                  >
                    You&apos;re verified — track earnings and stay ready for job offers.
                  </Typography>
                ) : null}
              </Box>

              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
                <Button
                  variant="contained"
                  startIcon={<DashboardRoundedIcon />}
                  onClick={() => navigate("/driver")}
                  sx={{
                    bgcolor: HOME.gold,
                    color: "#fff",
                    fontWeight: 800,
                    textTransform: "none",
                    borderRadius: 2.5,
                    py: guide.tone === "ready" ? 0.85 : 1,
                    "&:hover": { bgcolor: "#d94e1a" },
                  }}
                >
                  Open Workspace
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<MapRoundedIcon />}
                  onClick={() => navigate("/driver/map")}
                  sx={{
                    color: "#fff",
                    borderColor: "rgba(255,255,255,0.35)",
                    fontWeight: 700,
                    textTransform: "none",
                    borderRadius: 2.5,
                    py: guide.tone === "ready" ? 0.85 : 1,
                    "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" },
                  }}
                >
                  Live Map
                </Button>
              </Stack>
            </Stack>

            <AnimatePresence initial={false}>
              {showSetupGuide ? (
                <motion.div
                  key={`guide-${guide.tone}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.32 }}
                  style={{ overflow: "hidden" }}
                >
                  <Box
                    sx={{
                      pt: 1.75,
                      borderTop: "1px solid rgba(255,255,255,0.12)",
                    }}
                  >
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      justifyContent="space-between"
                      alignItems={{ xs: "stretch", md: "center" }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography
                          sx={{
                            fontSize: "0.68rem",
                            fontWeight: 800,
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            color: "rgba(255,255,255,0.62)",
                            mb: 0.55,
                          }}
                        >
                          {guide.eyebrow}
                        </Typography>
                        <Typography
                          sx={{
                            fontWeight: 800,
                            fontSize: { xs: "1.05rem", sm: "1.2rem" },
                            letterSpacing: "-0.02em",
                            lineHeight: 1.25,
                            mb: 0.55,
                          }}
                        >
                          {guide.title}
                        </Typography>
                        <Typography
                          sx={{
                            color: "rgba(255,255,255,0.78)",
                            fontSize: "0.86rem",
                            lineHeight: 1.5,
                            maxWidth: 640,
                            mb: 1.5,
                          }}
                        >
                          {guide.detail}
                        </Typography>

                        <Stack
                          direction={{ xs: "column", sm: "row" }}
                          spacing={{ xs: 1, sm: 2 }}
                          divider={
                            <Box
                              sx={{
                                display: { xs: "none", sm: "block" },
                                width: 18,
                                height: 2,
                                alignSelf: "center",
                                bgcolor: "rgba(255,255,255,0.2)",
                                borderRadius: 999,
                              }}
                            />
                          }
                        >
                          <PathStep
                            n={1}
                            label="Finish setup"
                            done={setupDone}
                            active={!setupDone}
                            icon={<BadgeRoundedIcon sx={{ fontSize: 15 }} />}
                          />
                          <PathStep
                            n={2}
                            label="Get verified"
                            done={verifiedDone}
                            active={setupDone && !verifiedDone}
                            icon={
                              guide.tone === "pending" ? (
                                <HourglassTopRoundedIcon sx={{ fontSize: 15 }} />
                              ) : (
                                <VerifiedRoundedIcon sx={{ fontSize: 15 }} />
                              )
                            }
                          />
                          <PathStep
                            n={3}
                            label="Receive jobs"
                            done={verifiedDone}
                            active={verifiedDone}
                            icon={<WorkRoundedIcon sx={{ fontSize: 15 }} />}
                          />
                        </Stack>
                      </Box>

                      <Button
                        variant="contained"
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() => navigate(guide.ctaTo)}
                        sx={{
                          alignSelf: { xs: "stretch", md: "center" },
                          flexShrink: 0,
                          bgcolor: HOME.gold,
                          color: "#fff",
                          fontWeight: 800,
                          textTransform: "none",
                          borderRadius: 2.5,
                          px: 2.25,
                          py: 1.1,
                          boxShadow: "0 10px 24px rgba(0,0,0,0.16)",
                          "&:hover": { bgcolor: "#d94e1a" },
                        }}
                      >
                        {guide.cta}
                      </Button>
                    </Stack>
                  </Box>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </Stack>
        </Box>
      </motion.div>

      {/* Compact dismissible compliance alert */}
      {showComplianceAlert ? (
        <Alert
          severity="warning"
          icon={<WarningAmberRoundedIcon sx={{ fontSize: 18 }} />}
          action={
            <Stack direction="row" spacing={0.25} alignItems="center" sx={{ pr: 0.25 }}>
              <Button
                color="inherit"
                size="small"
                sx={{ fontWeight: 700, fontSize: "0.72rem", minWidth: 0, px: 1, py: 0.25 }}
                onClick={() => navigate("/driver/setup")}
              >
                Update
              </Button>
              <IconButton
                aria-label="Close compliance alert"
                size="small"
                color="inherit"
                onClick={dismissCompliance}
                sx={{ p: 0.4 }}
              >
                <CloseRoundedIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Stack>
          }
          sx={{
            mt: -1,
            mb: 1.5,
            py: 0.2,
            px: 1.1,
            borderRadius: 2,
            alignItems: "center",
            "& .MuiAlert-icon": { py: 0.35, mr: 0.85, alignItems: "center" },
            "& .MuiAlert-message": {
              py: 0.3,
              fontSize: "0.78rem",
              lineHeight: 1.3,
            },
            "& .MuiAlert-action": {
              pt: 0,
              pr: 0.15,
              mr: 0,
              alignItems: "center",
            },
          }}
        >
          <strong>Document compliance alert:</strong>{" "}
          {warnings
            .map((w) =>
              w.status === "expired"
                ? `${w.label} expired`
                : `${w.label} expires in ${w.days_left}d`
            )
            .join(" · ")}
        </Alert>
      ) : null}

      {error ? (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
          {error}
        </Alert>
      ) : null}

      {loading && !data ? (
        <Stack spacing={3}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(3, minmax(0, 1fr))",
              },
              gap: 2.25,
            }}
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton
                key={i}
                variant="rounded"
                animation="wave"
                sx={{ height: 112, borderRadius: 3.5, bgcolor: "rgba(11,31,58,0.06)" }}
              />
            ))}
          </Box>
          <Skeleton
            variant="rounded"
            animation="wave"
            sx={{ height: 300, borderRadius: 3.5, bgcolor: "rgba(11,31,58,0.06)" }}
          />
          <Skeleton
            variant="rounded"
            animation="wave"
            sx={{ height: 220, borderRadius: 3.5, bgcolor: "rgba(11,31,58,0.06)" }}
          />
        </Stack>
      ) : (
        <Stack spacing={3}>
          {/* KPI Grid */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(3, minmax(0, 1fr))",
              },
              gap: 2.25,
            }}
          >
            <KpiCard
              index={0}
              icon={<PaymentsRoundedIcon fontSize="small" />}
              label="Your share"
              value={kes(kpis.earnings_all_kes)}
              sub={`After commission · This month: ${kes(kpis.earnings_month_kes)} · Today: ${kes(kpis.earnings_today_kes)}`}
              accent="#16A34A"
            />
            <KpiCard
              index={1}
              icon={
                Number(week.share_delta_pct) < 0 ? (
                  <TrendingDownRoundedIcon fontSize="small" />
                ) : (
                  <TrendingUpRoundedIcon fontSize="small" />
                )
              }
              label="Week change"
              value={
                !week.prev_share_kes && week.share_kes
                  ? "Up from zero"
                  : week.share_delta_pct == null || week.share_delta_pct === 0
                    ? "Same"
                    : `${week.share_delta_pct > 0 ? "Up" : "Down"} ${Math.abs(week.share_delta_pct)}%`
              }
              sub={`${week.trips ?? 0} trips · ${kmLabel(week.km)} this week`}
              accent={HOME.gold}
            />
            <KpiCard
              index={2}
              icon={<RouteRoundedIcon fontSize="small" />}
              label="Kilometres"
              value={kmLabel(distance.completed_km)}
              sub={
                distance.completed_km
                  ? `${kes(distance.pay_per_km_kes)} per km · Avg trip ${kmLabel(distance.avg_trip_km)}`
                  : "Completed trip distance"
              }
              accent="#0F766E"
            />
            <KpiCard
              index={3}
              icon={<CheckCircleRoundedIcon fontSize="small" />}
              label="Completed Deliveries"
              value={kpis.completed_deliveries ?? 0}
              sub={`${kpis.active_deliveries ?? 0} active · ${kpis.failed_deliveries ?? 0} failed`}
              accent={HOME.navyDeep}
            />
            <KpiCard
              index={4}
              icon={<StarRoundedIcon fontSize="small" />}
              label="Average Rating"
              value={kpis.avg_rating ? `${kpis.avg_rating} / 5` : "—"}
              sub={`${kpis.review_count ?? 0} customer reviews`}
              accent="#d97706"
            />
            <KpiCard
              index={5}
              icon={<NotificationsOffRoundedIcon fontSize="small" />}
              label="Missed offers"
              value={offers.missed ?? 0}
              sub={`${offers.received ?? 0} received · ${offers.accepted ?? 0} accepted`}
              accent="#7C3AED"
            />
          </Box>

          {activeJob ? (
            <Card
              elevation={0}
              sx={{
                p: 2.25,
                borderRadius: 3.5,
                border: "1px solid rgba(241,90,34,0.28)",
                bgcolor: "#fff",
                boxShadow: "0 8px 22px rgba(7,20,38,0.05)",
              }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", sm: "center" }}
                spacing={1.5}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.08em", color: HOME.gold }}>
                    LIVE JOB
                  </Typography>
                  <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, mt: 0.35 }}>
                    {activeJob.booking_number} · {activeJob.status_label}
                  </Typography>
                  <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted, mt: 0.3 }} noWrap>
                    {activeJob.pickup} → {activeJob.dropoff}
                  </Typography>
                  <Typography sx={{ fontSize: "0.76rem", color: HOME.inkSoft, mt: 0.25 }}>
                    {activeJob.service}
                    {activeJob.distance_km ? ` · ${kmLabel(activeJob.distance_km)}` : ""}
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  onClick={() => navigate("/driver")}
                  sx={{
                    bgcolor: HOME.gold,
                    color: "#fff",
                    fontWeight: 800,
                    textTransform: "none",
                    borderRadius: 2.5,
                    flexShrink: 0,
                    "&:hover": { bgcolor: "#d94e1a" },
                  }}
                >
                  Open Workspace
                </Button>
              </Stack>
            </Card>
          ) : null}

          {/* Chart + Performance Progress */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.5fr) minmax(0, 1fr)" },
              gap: 2.5,
            }}
          >
            <Card
              elevation={0}
              sx={{
                p: 0,
                overflow: "hidden",
                boxSizing: "border-box",
                borderRadius: 3.5,
                border: "1px solid rgba(11, 31, 58, 0.08)",
                bgcolor: "#fff",
              }}
            >
              <Box sx={{ px: 2.5, pt: 2.5, pb: 1.25 }}>
                <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem", mb: 0.25 }}>
                  14-Day share trend (KES)
                </Typography>
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                  Your share from delivered jobs, after commission
                </Typography>
              </Box>
              <Box
                sx={{
                  width: "100%",
                  height: { xs: 270, sm: 290 },
                  ml: 0,
                  pl: 0,
                  pb: 1.25,
                  boxSizing: "border-box",
                }}
              >
                <BarChart
                  xAxis={[
                    {
                      scaleType: "band",
                      data: trend.map((d) => d.label),
                      categoryGapRatio: 0.35,
                      barGapRatio: 0.1,
                    },
                  ]}
                  yAxis={[{ position: "left", width: 40 }]}
                  series={[
                    {
                      data: trend.map((d) => d.amount),
                      label: "Your share (KES)",
                      color: HOME.gold,
                    },
                  ]}
                  height={270}
                  /* Extra bottom margin so day labels aren’t clipped by the card. */
                  margin={{ top: 12, right: 8, bottom: 48, left: 0 }}
                  borderRadius={4}
                  sx={{
                    width: "100%",
                    "& .MuiChartsAxis-directionX .MuiChartsAxis-line": {
                      stroke: "rgba(11,31,58,0.16)",
                    },
                  }}
                />
              </Box>
            </Card>

            <Card
              elevation={0}
              sx={{
                p: 2.5,
                boxSizing: "border-box",
                borderRadius: 3.5,
                border: "1px solid rgba(11, 31, 58, 0.08)",
                bgcolor: "#fff",
              }}
            >
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem", mb: 0.25 }}>
                Week against last week
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 2.25 }}>
                Last 7 days compared with the 7 days before
              </Typography>
              <Stack spacing={1.5}>
                {[
                  ["Your share", kes(week.share_kes), kes(week.prev_share_kes), week.share_delta_pct, week.prev_share_kes, week.share_kes],
                  ["Completed trips", String(week.trips ?? 0), String(week.prev_trips ?? 0), week.trips_delta_pct, week.prev_trips, week.trips],
                  ["Kilometres", kmLabel(week.km), kmLabel(week.prev_km), week.km_delta_pct, week.prev_km, week.km],
                ].map(([label, current, previous, delta, prevValue, currentValue]) => (
                  <Box
                    key={label}
                    sx={{
                      p: 1.35,
                      borderRadius: 2.5,
                      bgcolor: "#F4F7FB",
                      border: "1px solid rgba(11,31,58,0.06)",
                    }}
                  >
                    <Typography sx={{ fontSize: "0.72rem", fontWeight: 800, color: HOME.inkSoft, letterSpacing: "0.04em" }}>
                      {label}
                    </Typography>
                    <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1} sx={{ mt: 0.35 }}>
                      <Typography sx={{ fontWeight: 800, color: HOME.navyDeep }}>{current}</Typography>
                      <Typography sx={{ fontSize: "0.74rem", color: HOME.inkMuted }}>Last week {previous}</Typography>
                    </Stack>
                    <Typography sx={{ fontSize: "0.74rem", fontWeight: 700, color: HOME.gold, mt: 0.25 }}>
                      {weekDeltaText(currentValue, prevValue, delta)}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Card>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 2.5,
            }}
          >
            <Card
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: 3.5,
                border: "1px solid rgba(11, 31, 58, 0.08)",
                bgcolor: "#fff",
              }}
            >
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem", mb: 0.25 }}>
                Offer funnel
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 2 }}>
                What happened to jobs sent to you
              </Typography>
              <Stack spacing={1.35}>
                {[
                  ["Received", offers.received ?? 0, HOME.navyDeep],
                  ["Accepted", offers.accepted ?? 0, "#16A34A"],
                  ["Declined", offers.declined ?? 0, "#B45309"],
                  ["Missed", offers.missed ?? 0, "#7C3AED"],
                  ["Still open", offers.open ?? 0, "#2563EB"],
                ].map(([label, count, color]) => (
                  <Box key={label}>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.45 }}>
                      <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: HOME.navyDeep }}>{label}</Typography>
                      <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color }}>{count}</Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, (Number(count) / offerMax) * 100)}
                      sx={{
                        height: 8,
                        borderRadius: 999,
                        bgcolor: "rgba(11,31,58,0.08)",
                        "& .MuiLinearProgress-bar": { bgcolor: color, borderRadius: 999 },
                      }}
                    />
                  </Box>
                ))}
              </Stack>
              <Box sx={{ mt: 2 }}>
                <ProgressRow
                  label="Delivery completion rate"
                  pct={kpis.completion_rate_pct ?? 0}
                  detail={`${kpis.completed_deliveries ?? 0} / ${kpis.total_deliveries ?? 0}`}
                  color="#16A34A"
                />
              </Box>
            </Card>

            <Card
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: 3.5,
                border: "1px solid rgba(11, 31, 58, 0.08)",
                bgcolor: "#fff",
              }}
            >
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem", mb: 0.25 }}>
                Pay by service
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 2 }}>
                Your share from completed jobs
              </Typography>
              {services.length === 0 ? (
                <Typography sx={{ color: HOME.inkSoft, fontSize: "0.88rem" }}>
                  Completed jobs will show which services are paying you.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {services.map((row) => (
                    <Box key={row.key}>
                      <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 0.45 }}>
                        <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: HOME.navyDeep }}>
                          {row.label}
                        </Typography>
                        <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color: HOME.navyDeep }}>
                          {kes(row.share_kes)}
                        </Typography>
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, (Number(row.share_kes || 0) / serviceMax) * 100)}
                        sx={{
                          height: 8,
                          borderRadius: 999,
                          bgcolor: "rgba(11,31,58,0.08)",
                          "& .MuiLinearProgress-bar": { bgcolor: HOME.gold, borderRadius: 999 },
                        }}
                      />
                      <Typography sx={{ fontSize: "0.72rem", color: HOME.inkMuted, mt: 0.35 }}>
                        {row.trips} trip{row.trips === 1 ? "" : "s"}
                        {row.km ? ` · ${kmLabel(row.km)}` : ""}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Card>
          </Box>

          {/* Recent completed — teaser for Completed jobs page */}
          <Card
            elevation={0}
            sx={{
              p: 2.5,
              boxSizing: "border-box",
              borderRadius: 3.5,
              border: "1px solid rgba(11, 31, 58, 0.08)",
              bgcolor: "#fff",
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.75 }}>
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem" }}>
                Recent completed
              </Typography>
              <Button
                size="small"
                onClick={() => navigate("/driver/completed")}
                sx={{ fontWeight: 700, textTransform: "none" }}
              >
                View completed jobs
              </Button>
            </Stack>
            {recent.length === 0 ? (
              <Typography sx={{ color: HOME.inkSoft, fontSize: "0.88rem" }}>
                No completed deliveries yet. Finish jobs from Workspace and they will show here with ratings.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {recent.map((d) => (
                  <Box
                    key={d.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2.5,
                      bgcolor: "#F4F7FB",
                      border: "1px solid rgba(11, 31, 58, 0.07)",
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Typography sx={{ fontWeight: 800, fontSize: "0.86rem", color: HOME.navyDeep }}>
                        {d.booking_number}
                      </Typography>
                      <Typography sx={{ fontWeight: 800, fontSize: "0.88rem", color: HOME.navyDeep }}>
                        {kes(d.amount)}
                        <Typography component="span" sx={{ display: "block", fontSize: "0.68rem", fontWeight: 700, color: HOME.inkSoft }}>
                          Your share
                        </Typography>
                      </Typography>
                    </Stack>
                    <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.3 }} noWrap>
                      {d.pickup} → {d.dropoff}
                    </Typography>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      spacing={1}
                      sx={{ mt: 0.85 }}
                    >
                      <Chip
                        size="small"
                        label="Completed"
                        sx={{
                          height: 22,
                          fontSize: "0.7rem",
                          fontWeight: 800,
                          bgcolor: "rgba(21,128,61,0.12)",
                          color: "#15803d",
                        }}
                      />
                      {d.rating != null ? (
                        <Typography
                          sx={{ fontWeight: 800, fontSize: "0.78rem", color: HOME.gold }}
                        >
                          ★ {Number(d.rating).toFixed(0)}/5
                        </Typography>
                      ) : (
                        <Typography sx={{ fontSize: "0.74rem", color: HOME.inkSoft, fontWeight: 600 }}>
                          Not rated yet
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Stack>
      )}
    </Box>
  );
}
