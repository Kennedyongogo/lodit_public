import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  IconButton,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import WorkHistoryRoundedIcon from "@mui/icons-material/WorkHistoryRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { api } from "../services/api";
import { HOME } from "../components/Home/homePalette";

const kes = (v) =>
  `KES ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const DELIVERY_TONE = {
  assigned: { label: "Assigned", color: "#0369a1" },
  picked_up: { label: "Picked up", color: "#1d4ed8" },
  in_transit: { label: "In transit", color: "#1d4ed8" },
  delivered: { label: "Delivered", color: "#15803d" },
  failed: { label: "Failed", color: "#b91c1c" },
};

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
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();
  const firstName = String(user?.full_name || "Driver").trim().split(/\s+/)[0] || "Driver";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadStats = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await api("/api/drivers/me/stats");
      setData(res.data || null);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load your driver statistics");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const kpis = data?.kpis || {};
  const trend = data?.daily_trend || [];
  const warnings = data?.compliance_warnings || [];
  const recent = data?.recent_deliveries || [];

  return (
    <Box
      sx={{
        width: "100%",
        minHeight: "100dvh",
        bgcolor: "#F4F7FB",
        px: { xs: 2, sm: 3, md: 4 },
        pt: { xs: 10, sm: 11 },
        pb: 8,
        boxSizing: "border-box",
      }}
    >
      {/* Hero Banner */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <Box
          sx={{
            mb: 3,
            p: { xs: 2.5, sm: 3.25 },
            borderRadius: 4,
            color: "#fff",
            background: `linear-gradient(135deg, #071426 0%, ${HOME.navyDeep} 55%, #16355F 100%)`,
            boxShadow: "0 16px 36px rgba(7, 20, 38, 0.18)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <Stack
            direction={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "flex-start", md: "center" }}
            spacing={2}
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Chip
                  size="small"
                  label="DRIVER HOME"
                  sx={{
                    height: 22,
                    fontSize: "0.66rem",
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    bgcolor: "rgba(34, 197, 94, 0.2)",
                    color: "#86efac",
                  }}
                />
                <Chip
                  size="small"
                  label={`Status: ${kpis.verification_status || "pending"}`}
                  sx={{
                    height: 22,
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    bgcolor: "rgba(255,255,255,0.12)",
                    color: "#fff",
                  }}
                />
              </Stack>
              <Typography sx={{ fontWeight: 800, fontSize: { xs: "1.4rem", sm: "1.75rem" }, letterSpacing: "-0.02em" }}>
                Welcome back, {firstName}
              </Typography>
              <Typography sx={{ color: "rgba(255,255,255,0.75)", fontSize: "0.88rem", mt: 0.4 }}>
                Track your earnings, delivery performance, acceptance rate, and document compliance in one place.
              </Typography>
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
                  "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" },
                }}
              >
                Live Map
              </Button>
              <Tooltip title="Refresh stats">
                <IconButton
                  onClick={() => loadStats(true)}
                  disabled={refreshing}
                  sx={{ color: "#fff", bgcolor: "rgba(255,255,255,0.12)", "&:hover": { bgcolor: "rgba(255,255,255,0.2)" } }}
                >
                  <RefreshRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>
        </Box>
      </motion.div>

      {/* Compliance warnings */}
      {warnings.length > 0 ? (
        <Alert
          severity="warning"
          icon={<WarningAmberRoundedIcon />}
          action={
            <Button color="inherit" size="small" sx={{ fontWeight: 700 }} onClick={() => navigate("/driver/setup")}>
              Update docs
            </Button>
          }
          sx={{ mb: 3, borderRadius: 3 }}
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
        <Box sx={{ py: 10, display: "grid", placeItems: "center" }}>
          <CircularProgress />
        </Box>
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
              label="Total Earnings"
              value={kes(kpis.earnings_all_kes)}
              sub={`This month: ${kes(kpis.earnings_month_kes)} · Today: ${kes(kpis.earnings_today_kes)}`}
              accent="#16A34A"
            />
            <KpiCard
              index={1}
              icon={<TrendingUpRoundedIcon fontSize="small" />}
              label="This Week"
              value={kes(kpis.earnings_week_kes)}
              sub="From completed deliveries in the last 7 days"
              accent={HOME.gold}
            />
            <KpiCard
              index={2}
              icon={<CheckCircleRoundedIcon fontSize="small" />}
              label="Completed Deliveries"
              value={kpis.completed_deliveries ?? 0}
              sub={`${kpis.active_deliveries ?? 0} active · ${kpis.failed_deliveries ?? 0} failed`}
              accent={HOME.navyDeep}
            />
            <KpiCard
              index={3}
              icon={<WorkHistoryRoundedIcon fontSize="small" />}
              label="Offer Acceptance Rate"
              value={`${kpis.acceptance_rate_pct ?? 100}%`}
              sub="Accepted vs declined job offers"
              accent="#2563EB"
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
              icon={<LocalShippingRoundedIcon fontSize="small" />}
              label="Active Jobs"
              value={kpis.active_deliveries ?? 0}
              sub="Tap Open Workspace or Live Map to manage"
              accent="#7C3AED"
            />
          </Box>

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
                p: 2.5,
                boxSizing: "border-box",
                borderRadius: 3.5,
                border: "1px solid rgba(11, 31, 58, 0.08)",
                bgcolor: "#fff",
              }}
            >
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem", mb: 0.25 }}>
                14-Day Earnings Trend (KES)
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 2 }}>
                Daily earnings from delivered jobs
              </Typography>
              <Box sx={{ width: "100%", height: 260 }}>
                <BarChart
                  xAxis={[{ scaleType: "band", data: trend.map((d) => d.label) }]}
                  series={[{ data: trend.map((d) => d.amount), label: "Earned (KES)", color: "#16A34A" }]}
                  height={250}
                  margin={{ top: 10, right: 16, bottom: 28, left: 52 }}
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
                Performance Rates
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 2.25 }}>
                Your reliability & completion metrics
              </Typography>
              <Stack spacing={2}>
                <ProgressRow
                  label="Delivery completion rate"
                  pct={kpis.completion_rate_pct ?? 0}
                  detail={`${kpis.completed_deliveries ?? 0} / ${kpis.total_deliveries ?? 0}`}
                  color="#16A34A"
                />
                <ProgressRow
                  label="Offer acceptance rate"
                  pct={kpis.acceptance_rate_pct ?? 100}
                  detail="Responded offers"
                  color="#2563EB"
                />
              </Stack>
            </Card>
          </Box>

          {/* Recent Deliveries */}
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
                Recent Deliveries
              </Typography>
              <Button size="small" onClick={() => navigate("/driver/jobs")} sx={{ fontWeight: 700, textTransform: "none" }}>
                View all jobs
              </Button>
            </Stack>
            {recent.length === 0 ? (
              <Typography sx={{ color: HOME.inkSoft, fontSize: "0.88rem" }}>
                No deliveries yet. Head to your Workspace to receive job offers.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {recent.map((d) => {
                  const tone = DELIVERY_TONE[d.status] || { label: d.status, color: HOME.navyDeep };
                  return (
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
                        </Typography>
                      </Stack>
                      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.3 }} noWrap>
                        {d.pickup} → {d.dropoff}
                      </Typography>
                      <Chip
                        size="small"
                        label={tone.label}
                        sx={{
                          mt: 0.85,
                          height: 22,
                          fontSize: "0.7rem",
                          fontWeight: 800,
                          bgcolor: `${tone.color}18`,
                          color: tone.color,
                        }}
                      />
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Card>
        </Stack>
      )}
    </Box>
  );
}
