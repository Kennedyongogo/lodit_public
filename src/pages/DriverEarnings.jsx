import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Chip,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import HourglassTopRoundedIcon from "@mui/icons-material/HourglassTopRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PercentRoundedIcon from "@mui/icons-material/PercentRounded";
import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import SavingsRoundedIcon from "@mui/icons-material/SavingsRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import { HOME } from "../components/Home/homeShared";
import { sessionAuthHeaders, getUser, hasSession } from "../auth/sessionAuth";

const LIVE_POLL_MS = 10000;

const STATUS_META = {
  awaiting_customer_payment: {
    label: "Awaiting payment",
    color: "#b45309",
    bg: "rgba(180,83,9,0.12)",
  },
  in_progress: {
    label: "In progress",
    color: "#1d4ed8",
    bg: "rgba(29,78,216,0.12)",
  },
  ready_for_payout: {
    label: "Ready for payout",
    color: "#7c3aed",
    bg: "rgba(124,58,237,0.12)",
  },
  pending_payout: {
    label: "Pending payout",
    color: "#0369a1",
    bg: "rgba(3,105,161,0.12)",
  },
  releasing: {
    label: "Releasing",
    color: "#0369a1",
    bg: "rgba(3,105,161,0.12)",
  },
  paid: {
    label: "Paid",
    color: "#15803d",
    bg: "rgba(21,128,61,0.12)",
  },
  payout_failed: {
    label: "Payout failed",
    color: "#b91c1c",
    bg: "rgba(185,28,28,0.12)",
  },
  delivery_failed: {
    label: "Delivery failed",
    color: "#64748b",
    bg: "rgba(100,116,139,0.12)",
  },
};

const PIPELINE_COLOR = {
  paid: "#16A34A",
  waiting: HOME.gold,
  failed: "#b91c1c",
  in_progress: "#1d4ed8",
  awaiting_payment: "#b45309",
  delivery_failed: "#64748b",
};

const kes = (v) =>
  `KES ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const cardSx = {
  p: { xs: 2, md: 2.35 },
  borderRadius: "18px",
  bgcolor: "#fff",
  border: "1px solid rgba(11, 31, 58, 0.08)",
  boxShadow: "0 10px 28px rgba(11, 31, 58, 0.05)",
  minWidth: 0,
  position: "relative",
  overflow: "hidden",
  "&::before": {
    content: '""',
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    background: `linear-gradient(90deg, ${HOME.gold} 0%, ${HOME.navy} 78%)`,
  },
};

function KpiTile({ icon, label, value, hint, accent = HOME.navyDeep }) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: "18px",
        bgcolor: "#fff",
        border: "1px solid rgba(11, 31, 58, 0.08)",
        minWidth: 0,
        height: "100%",
        boxShadow: "0 8px 22px rgba(11, 31, 58, 0.04)",
        position: "relative",
        overflow: "hidden",
        transition: "transform 0.2s ease, box-shadow 0.2s ease",
        "&:hover": {
          transform: "translateY(-2px)",
          boxShadow: "0 16px 32px rgba(11, 31, 58, 0.1)",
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
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: HOME.inkSoft,
            textTransform: "uppercase",
          }}
        >
          {label}
        </Typography>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: "12px",
            display: "grid",
            placeItems: "center",
            bgcolor: `${accent}16`,
            color: accent,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
      </Stack>
      <Typography
        sx={{
          mt: 1.15,
          fontFamily: HOME.fontDisplay,
          fontWeight: 800,
          fontSize: { xs: "1.35rem", md: "1.45rem" },
          color: HOME.navyDeep,
          letterSpacing: "-0.03em",
          lineHeight: 1.1,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </Typography>
      {hint ? (
        <Typography sx={{ fontSize: "0.75rem", color: HOME.inkMuted, mt: 0.55, lineHeight: 1.4 }}>
          {hint}
        </Typography>
      ) : null}
    </Box>
  );
}

function RouteStops({ pickup, dropoff }) {
  return (
    <Stack spacing={0.55} sx={{ mt: 0.9 }}>
      <Stack direction="row" spacing={0.8} alignItems="flex-start">
        <PlaceRoundedIcon sx={{ fontSize: 16, color: HOME.gold, mt: "1px", flexShrink: 0 }} />
        <Typography
          sx={{
            fontSize: "0.78rem",
            color: HOME.navyDeep,
            fontWeight: 700,
            lineHeight: 1.35,
          }}
        >
          {pickup}
        </Typography>
      </Stack>
      <Stack direction="row" spacing={0.8} alignItems="flex-start">
        <FlagRoundedIcon sx={{ fontSize: 16, color: HOME.navyDeep, mt: "1px", flexShrink: 0 }} />
        <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, lineHeight: 1.35 }}>
          {dropoff}
        </Typography>
      </Stack>
    </Stack>
  );
}

function EarningsSkeleton() {
  return (
    <Stack spacing={2.25}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: { xs: 1.5, md: 1.75 },
        }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Skeleton key={i} variant="rounded" animation="wave" sx={{ height: 128, borderRadius: "18px" }} />
        ))}
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.15fr) minmax(0, 0.85fr)" },
          gap: { xs: 1.75, md: 2.25 },
        }}
      >
        <Skeleton variant="rounded" animation="wave" sx={{ height: 292, borderRadius: "18px" }} />
        <Skeleton variant="rounded" animation="wave" sx={{ height: 292, borderRadius: "18px" }} />
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 0.9fr) minmax(0, 1.4fr)" },
          gap: { xs: 1.75, md: 2.25 },
        }}
      >
        <Stack spacing={1.75}>
          <Skeleton variant="rounded" animation="wave" sx={{ height: 188, borderRadius: "18px" }} />
          <Skeleton variant="rounded" animation="wave" sx={{ height: 168, borderRadius: "18px" }} />
        </Stack>
        <Skeleton variant="rounded" animation="wave" sx={{ height: 280, borderRadius: "18px" }} />
      </Box>
    </Stack>
  );
}

export default function DriverEarnings() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const inFlightRef = React.useRef(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const res = await fetch("/api/drivers/me/earnings", {
        headers: sessionAuthHeaders({ json: false }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Could not load earnings");
      }
      setData(json.data);
      if (silent) setError("");
    } catch (err) {
      if (!silent) setError(err.message || "Could not load earnings");
    } finally {
      inFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hasSession()) {
      navigate("/login", { replace: true });
      return undefined;
    }
    const user = getUser();
    if (user?.role !== "driver" && user?.role !== "admin") {
      navigate("/customer/home", { replace: true });
      return undefined;
    }
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      load({ silent: true });
    }, LIVE_POLL_MS);
    return () => clearInterval(timer);
  }, [navigate, load]);

  const kpis = data?.kpis || {};
  const commission = data?.commission || {};
  const account = data?.payout_account;
  const trips = data?.trips || [];
  const analysis = data?.analysis || {};
  const pipeline = analysis.pipeline || [];
  const paidTrend = analysis.paid_trend || [];
  const pipelineMax = Math.max(...pipeline.map((row) => Number(row.amount || 0)), 1);
  const splitPct = Math.min(100, Math.max(0, Number(commission.pct ?? 8)));
  const paidTotal = paidTrend.reduce((sum, day) => sum + Number(day.amount || 0), 0);

  return (
    <Box
      sx={{
        minHeight: "100%",
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        p: { xs: 1.5, sm: "19px" },
        pb: { xs: 10, sm: 11 },
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        background: `
          radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.12) 0%, transparent 55%),
          radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.1) 0%, transparent 50%),
          linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
        `,
      }}
    >
      {error ? (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
          {error}
        </Alert>
      ) : null}

      {loading && !data ? (
        <EarningsSkeleton />
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(4, minmax(0, 1fr))",
              },
              gap: { xs: 1.5, md: 1.75 },
              mb: { xs: 2, md: 2.5 },
            }}
          >
            <KpiTile
              icon={<PaymentsRoundedIcon fontSize="small" />}
              label="This week"
              value={kes(kpis.earned_week_kes)}
              hint="Your share after LODIT commission"
              accent="#16A34A"
            />
            <KpiTile
              icon={<CalendarMonthRoundedIcon fontSize="small" />}
              label="This month"
              value={kes(kpis.earned_month_kes)}
              hint="Share from delivered jobs this month"
              accent={HOME.gold}
            />
            <KpiTile
              icon={<SavingsRoundedIcon fontSize="small" />}
              label="Lifetime share"
              value={kes(kpis.earned_all_kes)}
              hint={`${analysis.earned_trips ?? 0} delivered trips · avg ${kes(analysis.avg_share_kes)}`}
              accent="#0F766E"
            />
            <KpiTile
              icon={<AccountBalanceWalletRoundedIcon fontSize="small" />}
              label="Paid out"
              value={kes(kpis.paid_out_kes)}
              hint={`Already sent to your bank · Today ${kes(kpis.paid_today_kes)}`}
              accent={HOME.navyDeep}
            />
            <KpiTile
              icon={<HourglassTopRoundedIcon fontSize="small" />}
              label="Pending payout"
              value={kes(kpis.pending_payout_kes)}
              hint="Delivered, waiting release"
              accent="#7c3aed"
            />
            <KpiTile
              icon={<ErrorOutlineRoundedIcon fontSize="small" />}
              label="Payout failed"
              value={kes(kpis.failed_payout_kes)}
              hint="Needs the payout account checked"
              accent="#b91c1c"
            />
            <KpiTile
              icon={<LocalShippingRoundedIcon fontSize="small" />}
              label="In progress"
              value={kes(kpis.in_progress_kes)}
              hint="Active jobs not delivered yet"
              accent="#1d4ed8"
            />
            <KpiTile
              icon={<PercentRoundedIcon fontSize="small" />}
              label="Awaiting payment"
              value={kes(kpis.awaiting_payment_kes)}
              hint="Customer has not paid yet"
              accent="#b45309"
            />
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.15fr) minmax(0, 0.85fr)" },
              gap: { xs: 1.75, md: 2.25 },
              mb: { xs: 2, md: 2.5 },
              alignItems: "stretch",
            }}
          >
            <Box sx={{ ...cardSx, display: "flex", flexDirection: "column" }}>
              <Box sx={{ mt: 0.4 }}>
                <Typography sx={{ fontWeight: 800, fontSize: "1.02rem" }}>Paid out over 14 days</Typography>
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mt: 0.25 }}>
                  Money already released to your bank · {kes(paidTotal)}
                </Typography>
              </Box>
              <Box sx={{ width: "100%", height: 250, mt: 0.5, flex: 1 }}>
                <BarChart
                  xAxis={[
                    {
                      scaleType: "band",
                    data: paidTrend.map((d) => d.label),
                    categoryGapRatio: 0.38,
                    tickLabelInterval: (_value, index) => index % 2 === 0,
                  },
                  ]}
                  yAxis={[{ width: 42 }]}
                  series={[{ data: paidTrend.map((d) => d.amount), label: "Paid out (KES)", color: HOME.gold }]}
                  height={240}
                  margin={{ top: 12, right: 8, bottom: 42, left: 0 }}
                  borderRadius={6}
                  sx={{
                    "& .MuiChartsAxis-directionX .MuiChartsAxis-line": {
                      stroke: "rgba(11,31,58,0.14)",
                    },
                    "& .MuiChartsAxis-tickLabel": {
                      fill: "rgba(11,31,58,0.62)",
                      fontSize: 11,
                    },
                  }}
                />
              </Box>
            </Box>

            <Box sx={{ ...cardSx, display: "flex", flexDirection: "column" }}>
              <Typography sx={{ fontWeight: 800, fontSize: "1.02rem", mt: 0.4 }}>Where the money is</Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 1.5, mt: 0.25 }}>
                {analysis.paid_share_pct ?? 0}% of earned share has been paid out
              </Typography>
              <Stack spacing={1.15} sx={{ flex: 1 }}>
                {pipeline.map((row) => {
                  const color = PIPELINE_COLOR[row.key] || HOME.gold;
                  return (
                    <Box key={row.key}>
                      <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="center">
                        <Stack direction="row" spacing={0.8} alignItems="center" sx={{ minWidth: 0 }}>
                          <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
                          <Typography sx={{ fontSize: "0.8rem", fontWeight: 700 }}>{row.label}</Typography>
                        </Stack>
                        <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                          {kes(row.amount)} · {row.count}
                        </Typography>
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, (Number(row.amount || 0) / pipelineMax) * 100)}
                        sx={{
                          mt: 0.5,
                          height: 8,
                          borderRadius: 999,
                          bgcolor: "rgba(11,31,58,0.08)",
                          "& .MuiLinearProgress-bar": {
                            bgcolor: color,
                            borderRadius: 999,
                          },
                        }}
                      />
                    </Box>
                  );
                })}
              </Stack>
              <Box
                sx={{
                  mt: 2,
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 1,
                }}
              >
                {[
                  { label: "Trip fares", value: kes(analysis.fare_all_kes) },
                  { label: "LODIT cut", value: kes(analysis.commission_all_kes) },
                  { label: "Your share", value: kes(analysis.share_all_kes), accent: true },
                ].map((item) => (
                  <Box
                    key={item.label}
                    sx={{
                      p: 1.05,
                      borderRadius: "12px",
                      bgcolor: item.accent ? "rgba(241,90,34,0.1)" : "#F4F7FB",
                      border: item.accent ? "1px solid rgba(241,90,34,0.18)" : "1px solid transparent",
                    }}
                  >
                    <Typography sx={{ fontSize: "0.66rem", fontWeight: 800, color: HOME.inkMuted }}>
                      {item.label}
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: "0.88rem", mt: 0.2 }}>{item.value}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "minmax(0, 0.9fr) minmax(0, 1.4fr)" },
              gap: { xs: 1.75, md: 2.25 },
              alignItems: "start",
            }}
          >
            <Stack spacing={1.75}>
              <Box sx={cardSx}>
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5, mt: 0.35 }}>
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: "12px",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: HOME.navyDeep,
                      color: "#fff",
                      boxShadow: "inset 0 -2px 0 rgba(241,90,34,0.9)",
                      flexShrink: 0,
                    }}
                  >
                    <PercentRoundedIcon />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "1.02rem" }}>How pay is split</Typography>
                    <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                      {commission.note || `LODIT keeps ${splitPct}%. You receive the rest.`}
                    </Typography>
                  </Box>
                </Stack>
                <Box
                  sx={{
                    height: 12,
                    borderRadius: 999,
                    overflow: "hidden",
                    display: "flex",
                    bgcolor: "rgba(11,31,58,0.08)",
                    mb: 1.25,
                  }}
                >
                  <Box sx={{ width: `${splitPct}%`, bgcolor: HOME.gold }} />
                  <Box sx={{ width: `${100 - splitPct}%`, bgcolor: "#15803d" }} />
                </Box>
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                  <Chip
                    size="small"
                    label={`LODIT ${splitPct}%`}
                    sx={{ fontWeight: 800, bgcolor: "rgba(241,90,34,0.12)", color: HOME.gold }}
                  />
                  <Chip
                    size="small"
                    label={`You ${100 - splitPct}%`}
                    sx={{ fontWeight: 800, bgcolor: "rgba(22,163,74,0.12)", color: "#15803d" }}
                  />
                </Stack>
                <Typography sx={{ mt: 1.5, fontSize: "0.78rem", color: HOME.inkMuted }}>
                  Example on KES 5,000: you get <strong>{kes(5000 - (5000 * splitPct) / 100)}</strong>, LODIT keeps{" "}
                  <strong>{kes((5000 * splitPct) / 100)}</strong>.
                </Typography>
              </Box>

              <Box sx={cardSx}>
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.25, mt: 0.35 }}>
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: "12px",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: HOME.navyDeep,
                      color: "#fff",
                      boxShadow: "inset 0 -2px 0 rgba(241,90,34,0.9)",
                      flexShrink: 0,
                    }}
                  >
                    <AccountBalanceRoundedIcon />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "1.02rem" }}>Payout account</Typography>
                    <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                      Where LODIT sends your earnings after delivery.
                    </Typography>
                  </Box>
                </Stack>
                {account ? (
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: "14px",
                      bgcolor: "#F4F7FB",
                      border: `1px solid ${HOME.border}`,
                    }}
                  >
                    <Typography sx={{ fontSize: "0.95rem", fontWeight: 800 }}>{account.bank_name}</Typography>
                    <Typography sx={{ fontSize: "0.84rem", color: HOME.inkMuted, mt: 0.3 }}>
                      {account.account_name} · {account.account_number_masked}
                    </Typography>
                    <Chip
                      size="small"
                      label={account.verification_status || "pending"}
                      sx={{
                        mt: 1,
                        fontWeight: 800,
                        textTransform: "capitalize",
                        bgcolor:
                          account.verification_status === "verified"
                            ? "rgba(21,128,61,0.12)"
                            : "rgba(241,90,34,0.12)",
                        color: account.verification_status === "verified" ? "#15803d" : HOME.navyDeep,
                      }}
                    />
                  </Box>
                ) : (
                  <Box
                    sx={{
                      p: 1.4,
                      pr: { xs: 7, sm: 1.4 },
                      borderRadius: "14px",
                      bgcolor: "#F4F7FB",
                      border: `1px dashed ${HOME.borderGold}`,
                    }}
                  >
                    <Typography sx={{ fontSize: "0.84rem", color: HOME.navyDeep, lineHeight: 1.5, fontWeight: 600 }}>
                      Add your bank details in Driver setup → Payout so earnings can be released.
                    </Typography>
                  </Box>
                )}
              </Box>
            </Stack>

            <Box sx={cardSx}>
              <Typography sx={{ fontWeight: 800, fontSize: "1.02rem", mt: 0.4 }}>Trip earnings</Typography>
              <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 1.75, mt: 0.25 }}>
                Trip total, LODIT cut, your share, and payout status.
              </Typography>

              {trips.length === 0 ? (
                <Box
                  sx={{
                    py: 5.5,
                    px: 2,
                    textAlign: "center",
                    borderRadius: "16px",
                    border: `1px dashed ${HOME.border}`,
                    bgcolor: "#F7F9FC",
                  }}
                >
                  <Box
                    sx={{
                      width: 48,
                      height: 48,
                      borderRadius: "14px",
                      bgcolor: "rgba(11,31,58,0.06)",
                      color: HOME.navyDeep,
                      display: "grid",
                      placeItems: "center",
                      mx: "auto",
                      mb: 1.25,
                    }}
                  >
                    <LocalShippingRoundedIcon />
                  </Box>
                  <Typography sx={{ fontWeight: 800, color: HOME.navyDeep }}>No trips yet</Typography>
                  <Typography sx={{ fontSize: "0.84rem", color: HOME.inkMuted, mt: 0.4 }}>
                    When you complete deliveries, earnings appear here.
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={1.35} sx={{ maxHeight: { md: "70vh" }, overflowY: "auto", pr: 0.5 }}>
                  {trips.map((trip) => {
                    const meta = STATUS_META[trip.status] || STATUS_META.in_progress;
                    return (
                      <Box
                        key={trip.delivery_id}
                        sx={{
                          p: 1.6,
                          borderRadius: "16px",
                          border: `1px solid ${HOME.border}`,
                          bgcolor: "#F8FAFC",
                          transition: "border-color 0.2s ease, box-shadow 0.2s ease",
                          "&:hover": {
                            borderColor: "rgba(241,90,34,0.35)",
                            boxShadow: "0 10px 22px rgba(11,31,58,0.06)",
                          },
                        }}
                      >
                        <Stack
                          direction={{ xs: "column", sm: "row" }}
                          justifyContent="space-between"
                          spacing={1}
                          alignItems={{ sm: "flex-start" }}
                        >
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                              <Typography sx={{ fontWeight: 800 }}>{trip.booking_number}</Typography>
                              <Chip
                                size="small"
                                label={meta.label}
                                sx={{
                                  fontWeight: 700,
                                  height: 22,
                                  bgcolor: meta.bg,
                                  color: meta.color,
                                }}
                              />
                            </Stack>
                            <RouteStops pickup={trip.pickup} dropoff={trip.dropoff} />
                            {trip.delivered_at ? (
                              <Typography sx={{ fontSize: "0.72rem", color: HOME.inkMuted, mt: 0.7 }}>
                                Delivered{" "}
                                {new Date(trip.delivered_at).toLocaleString("en-KE", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </Typography>
                            ) : null}
                            {trip.payout?.failure_reason ? (
                              <Typography sx={{ fontSize: "0.74rem", color: "#b91c1c", fontWeight: 700, mt: 0.35 }}>
                                {trip.payout.failure_reason}
                              </Typography>
                            ) : null}
                          </Box>
                          <Box
                            sx={{
                              px: 1.2,
                              py: 0.85,
                              borderRadius: "12px",
                              bgcolor: "#fff",
                              border: `1px solid ${HOME.border}`,
                              flexShrink: 0,
                            }}
                          >
                            <Typography sx={{ fontSize: "0.62rem", fontWeight: 800, color: HOME.inkMuted, letterSpacing: "0.06em" }}>
                              YOUR SHARE
                            </Typography>
                            <Typography sx={{ fontWeight: 800, fontSize: "1rem" }}>{kes(trip.driver_share)}</Typography>
                          </Box>
                        </Stack>

                        <Box
                          sx={{
                            mt: 1.2,
                            display: "grid",
                            gridTemplateColumns: {
                              xs: "repeat(2, minmax(0, 1fr))",
                              sm: "repeat(3, minmax(0, 1fr))",
                            },
                            gap: 1,
                          }}
                        >
                          {[
                            { label: "Trip total", value: kes(trip.trip_total) },
                            { label: "LODIT cut", value: kes(trip.commission_amount) },
                            { label: "Your share", value: kes(trip.driver_share) },
                          ].map((item) => (
                            <Box key={item.label} sx={{ p: 0.9, borderRadius: "10px", bgcolor: "#fff" }}>
                              <Typography sx={{ fontSize: "0.66rem", fontWeight: 800, color: HOME.inkMuted }}>
                                {item.label}
                              </Typography>
                              <Typography sx={{ fontSize: "0.85rem", fontWeight: 800 }}>{item.value}</Typography>
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </Box>
          </Box>
        </>
      )}
    </Box>
  );
}
