import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import RequestQuoteRoundedIcon from "@mui/icons-material/RequestQuoteRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import { HOME } from "../components/Home/homeShared";
import { sessionAuthHeaders, getUser } from "../auth/sessionAuth";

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

const STATUS_TONE = {
  pending_payment: { label: "Awaiting payment", color: "#b45309" },
  confirmed: { label: "Confirmed", color: "#0369a1" },
  in_transit: { label: "In transit", color: "#1d4ed8" },
  completed: { label: "Completed", color: "#15803d" },
  cancelled: { label: "Cancelled", color: "#b91c1c" },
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

export default function CustomerStatsHome() {
  const navigate = useNavigate();
  const user = getUser();
  const firstName = String(user?.full_name || "Customer").trim().split(/\s+/)[0] || "Customer";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    try {
      const res = await apiFetch("/api/bookings/me/stats");
      setData(res.data || null);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load your shipping summary");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const kpis = data?.kpis || {};
  const trend = data?.daily_trend || [];
  const recent = data?.recent_bookings || [];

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
      {/* Hero Banner */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <Box
          sx={{
            mb: 2,
            p: { xs: 2, sm: 2.5 },
            borderRadius: 4,
            color: "#fff",
            background: `linear-gradient(135deg, #071426 0%, ${HOME.navyDeep} 55%, #16355F 100%)`,
            boxShadow: "0 16px 36px rgba(7, 20, 38, 0.18)",
          }}
        >
          <Stack
            direction={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "flex-start", md: "center" }}
            spacing={2}
          >
            <Box>
              <Chip
                size="small"
                label="CUSTOMER HOME"
                sx={{
                  mb: 1,
                  height: 22,
                  fontSize: "0.66rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  bgcolor: "rgba(241, 90, 34, 0.25)",
                  color: "#fed7aa",
                }}
              />
              <Typography sx={{ fontWeight: 800, fontSize: { xs: "1.4rem", sm: "1.75rem" }, letterSpacing: "-0.02em" }}>
                Welcome back, {firstName}
              </Typography>
              <Typography sx={{ color: "rgba(255,255,255,0.75)", fontSize: "0.88rem", mt: 0.4 }}>
                Overview of your shipments, M-Pesa payments, VAT invoices, and cargo insurance coverage.
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
              <Button
                variant="contained"
                startIcon={<RequestQuoteRoundedIcon />}
                onClick={() => navigate("/customer/book")}
                sx={{
                  bgcolor: HOME.gold,
                  color: "#fff",
                  fontWeight: 800,
                  textTransform: "none",
                  borderRadius: 2.5,
                  "&:hover": { bgcolor: "#d94e1a" },
                }}
              >
                Book a move
              </Button>
              <Button
                variant="outlined"
                startIcon={<MapRoundedIcon />}
                onClick={() => navigate("/customer/map")}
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
            </Stack>
          </Stack>
        </Box>
      </motion.div>

      {error ? (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
          {error}
        </Alert>
      ) : null}

      {loading && !data ? (
        <Stack spacing={2}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(3, minmax(0, 1fr))",
              },
              gap: 1.75,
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
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.5fr) minmax(0, 1fr)" },
              gap: 2.5,
            }}
          >
            <Skeleton
              variant="rounded"
              animation="wave"
              sx={{ height: 320, borderRadius: 3.5, bgcolor: "rgba(11,31,58,0.06)" }}
            />
            <Skeleton
              variant="rounded"
              animation="wave"
              sx={{ height: 320, borderRadius: 3.5, bgcolor: "rgba(11,31,58,0.06)" }}
            />
          </Box>
          <Skeleton
            variant="rounded"
            animation="wave"
            sx={{ height: 220, borderRadius: 3.5, bgcolor: "rgba(11,31,58,0.06)" }}
          />
        </Stack>
      ) : (
        <Stack spacing={2}>
          {/* KPI Grid */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(3, minmax(0, 1fr))",
              },
              gap: 1.75,
            }}
          >
            <KpiCard
              index={0}
              icon={<PaymentsRoundedIcon fontSize="small" />}
              label="Total Spend"
              value={kes(kpis.total_spend_kes)}
              sub={`Paid: ${kes(kpis.paid_spend_kes)} · Unpaid: ${kes(kpis.unpaid_spend_kes)}`}
              accent="#16A34A"
            />
            <KpiCard
              index={1}
              icon={<LocalShippingRoundedIcon fontSize="small" />}
              label="Active Deliveries"
              value={kpis.active_bookings ?? 0}
              sub={`${kpis.total_bookings ?? 0} total bookings`}
              accent="#2563EB"
            />
            <KpiCard
              index={2}
              icon={<CheckCircleRoundedIcon fontSize="small" />}
              label="Completed Moves"
              value={kpis.completed_bookings ?? 0}
              sub={`${kpis.cancelled_bookings ?? 0} cancelled`}
              accent={HOME.navyDeep}
            />
            <KpiCard
              index={3}
              icon={<VerifiedUserRoundedIcon fontSize="small" />}
              label="Cargo Insurance"
              value={`${kpis.insured_bookings ?? 0} insured`}
              sub={`Covered: ${kes(kpis.total_insured_value_kes)} · Premiums: ${kes(kpis.total_insurance_premium_kes)}`}
              accent="#7C3AED"
            />
            <KpiCard
              index={4}
              icon={<ReceiptLongRoundedIcon fontSize="small" />}
              label="VAT Invoices (16%)"
              value={`${kpis.invoices_count ?? 0} issued`}
              sub={`Total VAT: ${kes(kpis.total_vat_kes)}`}
              accent={HOME.gold}
            />
            <KpiCard
              index={5}
              icon={<StarRoundedIcon fontSize="small" />}
              label="Ratings Given"
              value={kpis.reviews_given ?? 0}
              sub="Driver reviews submitted"
              accent="#d97706"
            />
          </Box>

          {/* Chart + Progress */}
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
                  14-Day Shipping Spend (KES)
                </Typography>
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                  Daily booking spend across your moves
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
                      label: "Spend (KES)",
                      color: HOME.navyDeep,
                    },
                  ]}
                  height={270}
                  /* Match driver chart: Y flush left, extra bottom room for day labels. */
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
                Account Summary
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 2.25 }}>
                Payment and delivery completion rates
              </Typography>
              <Stack spacing={2}>
                <ProgressRow
                  label="Payments settled"
                  pct={kpis.payment_rate_pct ?? 0}
                  detail={`${kes(kpis.paid_spend_kes)} / ${kes(kpis.total_spend_kes)}`}
                  color="#16A34A"
                />
                <ProgressRow
                  label="Deliveries completed"
                  pct={kpis.completion_rate_pct ?? 0}
                  detail={`${kpis.completed_bookings ?? 0} / ${kpis.total_bookings ?? 0}`}
                  color="#2563EB"
                />
              </Stack>
            </Card>
          </Box>

          {/* Recent Bookings */}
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
                onClick={() => navigate("/customer/deliveries")}
                sx={{ fontWeight: 700, textTransform: "none" }}
              >
                View all
              </Button>
            </Stack>
            {recent.length === 0 ? (
              <Typography sx={{ color: HOME.inkSoft, fontSize: "0.88rem" }}>
                No completed shipments yet. Finish a move and it will show here.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {recent.map((b) => {
                  const tone = STATUS_TONE[b.status] || { label: b.status, color: HOME.navyDeep };
                  return (
                    <Box
                      key={b.id}
                      sx={{
                        p: 1.5,
                        borderRadius: 2.5,
                        bgcolor: "#F4F7FB",
                        border: "1px solid rgba(11, 31, 58, 0.07)",
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Typography sx={{ fontWeight: 800, fontSize: "0.86rem", color: HOME.navyDeep }}>
                          {b.booking_number}
                        </Typography>
                        <Typography sx={{ fontWeight: 800, fontSize: "0.88rem", color: HOME.navyDeep }}>
                          {kes(b.total_amount)}
                        </Typography>
                      </Stack>
                      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.3 }} noWrap>
                        {b.pickup} → {b.dropoff}
                      </Typography>
                      <Stack direction="row" spacing={0.75} sx={{ mt: 0.85 }} flexWrap="wrap" useFlexGap>
                        <Chip
                          size="small"
                          label={tone.label}
                          sx={{ height: 22, fontSize: "0.7rem", fontWeight: 800, bgcolor: `${tone.color}18`, color: tone.color }}
                        />
                        <Chip
                          size="small"
                          label={b.paid ? "Paid" : "Unpaid"}
                          sx={{
                            height: 22,
                            fontSize: "0.7rem",
                            fontWeight: 800,
                            bgcolor: b.paid ? "rgba(22,163,74,0.12)" : "rgba(220,38,38,0.1)",
                            color: b.paid ? "#15803d" : "#dc2626",
                          }}
                        />
                        {b.insured ? (
                          <Chip
                            size="small"
                            label="Insured"
                            sx={{ height: 22, fontSize: "0.7rem", fontWeight: 800, bgcolor: "rgba(124,58,237,0.12)", color: "#7C3AED" }}
                          />
                        ) : null}
                      </Stack>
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
