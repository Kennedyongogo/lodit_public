import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import HourglassTopRoundedIcon from "@mui/icons-material/HourglassTopRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PercentRoundedIcon from "@mui/icons-material/PercentRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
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

const kes = (v) =>
  `KES ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

function KpiTile({ icon, label, value, hint, accent = HOME.navyDeep }) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 3,
        bgcolor: "#fff",
        border: `1px solid ${HOME.border}`,
        minWidth: 0,
        height: "100%",
        boxShadow: "0 8px 20px rgba(7,20,38,0.05)",
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            display: "grid",
            placeItems: "center",
            bgcolor: `${accent}14`,
            color: accent,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontSize: "0.72rem",
              fontWeight: 700,
              color: HOME.inkMuted,
              textTransform: "uppercase",
            }}
          >
            {label}
          </Typography>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: "1.2rem",
              color: HOME.navyDeep,
              mt: 0.25,
            }}
          >
            {value}
          </Typography>
          {hint ? (
            <Typography sx={{ fontSize: "0.75rem", color: HOME.inkMuted, mt: 0.35 }}>
              {hint}
            </Typography>
          ) : null}
        </Box>
      </Stack>
    </Box>
  );
}

export default function DriverEarnings() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [liveAt, setLiveAt] = useState(null);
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
      setLiveAt(new Date());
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

  return (
    <Box
      sx={{
        minHeight: "100%",
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        p: { xs: 1.5, sm: "19px" },
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        background: `
          radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.12) 0%, transparent 55%),
          radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.1) 0%, transparent 50%),
          linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
        `,
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1.5}
        sx={{ mb: 2.25 }}
      >
        <Typography
          sx={{
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
            fontSize: { xs: "1.45rem", md: "1.75rem" },
            lineHeight: 1.15,
          }}
        >
          Earnings
        </Typography>
        <Chip
          size="small"
          icon={<SensorsRoundedIcon sx={{ fontSize: "16px !important" }} />}
          label={
            liveAt
              ? `Live · ${liveAt.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}`
              : "Connecting…"
          }
          sx={{
            fontWeight: 700,
            bgcolor: "rgba(22,163,74,0.12)",
            color: "#15803d",
            "& .MuiChip-icon": { color: "#16A34A" },
          }}
        />
      </Stack>

      {error ? (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
          {error}
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: { xs: 1.75, md: 2 },
          mb: { xs: 2.5, md: 3 },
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
          icon={<AccountBalanceWalletRoundedIcon fontSize="small" />}
          label="Paid out"
          value={kes(kpis.paid_out_kes)}
          hint="Already sent to your bank"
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
          icon={<LocalShippingRoundedIcon fontSize="small" />}
          label="In progress"
          value={kes(kpis.in_progress_kes)}
          hint="Active jobs not delivered yet"
          accent="#1d4ed8"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 0.9fr) minmax(0, 1.4fr)" },
          gap: { xs: 2, md: 2.5 },
          alignItems: "start",
        }}
      >
        <Stack spacing={2}>
          <Box
            sx={{
              p: { xs: 2, md: 2.25 },
              borderRadius: 3.5,
              bgcolor: "#fff",
              border: `1px solid ${HOME.border}`,
              boxShadow: "0 12px 28px rgba(7,20,38,0.06)",
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: 2,
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(241,90,34,0.12)",
                  color: HOME.gold,
                  flexShrink: 0,
                }}
              >
                <PercentRoundedIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, fontSize: "1.02rem" }}>
                  How pay is split
                </Typography>
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                  {commission.note ||
                    `LODIT keeps ${commission.pct ?? 8}%. You receive the rest.`}
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              <Chip
                size="small"
                label={`LODIT ${commission.pct ?? 8}%`}
                sx={{ fontWeight: 800, bgcolor: "rgba(241,90,34,0.12)", color: HOME.gold }}
              />
              <Chip
                size="small"
                label={`You ${100 - Number(commission.pct ?? 8)}%`}
                sx={{ fontWeight: 800, bgcolor: "rgba(22,163,74,0.12)", color: "#15803d" }}
              />
            </Stack>
            <Typography sx={{ mt: 1.5, fontSize: "0.78rem", color: HOME.inkMuted }}>
              Example on KES 5,000: you get{" "}
              <strong>
                {kes(5000 - (5000 * Number(commission.pct ?? 8)) / 100)}
              </strong>
              , LODIT keeps{" "}
              <strong>{kes((5000 * Number(commission.pct ?? 8)) / 100)}</strong>.
            </Typography>
          </Box>

          <Box
            sx={{
              p: { xs: 2, md: 2.25 },
              borderRadius: 3.5,
              bgcolor: "#fff",
              border: `1px solid ${HOME.border}`,
              boxShadow: "0 12px 28px rgba(7,20,38,0.06)",
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.25 }}>
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: 2,
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(22,50,90,0.1)",
                  color: HOME.navyDeep,
                  flexShrink: 0,
                }}
              >
                <AccountBalanceRoundedIcon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, fontSize: "1.02rem" }}>
                  Payout account
                </Typography>
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                  Where LODIT sends your earnings after delivery.
                </Typography>
              </Box>
            </Stack>
            {account ? (
              <Stack spacing={0.75}>
                <Typography sx={{ fontSize: "0.88rem", fontWeight: 700 }}>
                  {account.bank_name}
                </Typography>
                <Typography sx={{ fontSize: "0.84rem", color: HOME.inkMuted }}>
                  {account.account_name} · {account.account_number_masked}
                </Typography>
                <Chip
                  size="small"
                  label={account.verification_status || "pending"}
                  sx={{ alignSelf: "flex-start", fontWeight: 700, textTransform: "capitalize" }}
                />
              </Stack>
            ) : (
              <Alert severity="info" sx={{ borderRadius: 2 }}>
                Add your bank details in Driver setup → Payout so earnings can be released.
              </Alert>
            )}
          </Box>
        </Stack>

        <Box
          sx={{
            p: { xs: 2, md: 2.25 },
            borderRadius: 3.5,
            bgcolor: "#fff",
            border: `1px solid ${HOME.border}`,
            boxShadow: "0 12px 28px rgba(7,20,38,0.06)",
            minWidth: 0,
          }}
        >
          <Typography sx={{ fontWeight: 800, fontSize: "1.02rem", mb: 0.35 }}>
            Trip earnings
          </Typography>
          <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 1.75 }}>
            Trip total, LODIT cut, your share, and payout status.
          </Typography>

          {loading && !data ? (
            <Box sx={{ py: 6, display: "grid", placeItems: "center" }}>
              <CircularProgress size={28} sx={{ color: HOME.gold }} />
            </Box>
          ) : trips.length === 0 ? (
            <Box
              sx={{
                py: 5,
                textAlign: "center",
                borderRadius: 3,
                border: `1px dashed ${HOME.border}`,
                color: HOME.inkMuted,
              }}
            >
              No trips yet. When you complete deliveries, earnings appear here.
            </Box>
          ) : (
            <Stack spacing={1.5} sx={{ maxHeight: { md: "70vh" }, overflowY: "auto", pr: 0.5 }}>
              {trips.map((trip) => {
                const meta = STATUS_META[trip.status] || STATUS_META.in_progress;
                return (
                  <Box
                    key={trip.delivery_id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2.5,
                      border: `1px solid ${HOME.border}`,
                      bgcolor: "#F7F9FC",
                    }}
                  >
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      justifyContent="space-between"
                      spacing={1}
                      alignItems={{ sm: "flex-start" }}
                    >
                      <Box sx={{ minWidth: 0 }}>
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
                        <Typography
                          sx={{
                            fontSize: "0.78rem",
                            color: HOME.inkMuted,
                            mt: 0.4,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {trip.pickup} → {trip.dropoff}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontWeight: 800, flexShrink: 0 }}>
                        {kes(trip.driver_share)}
                      </Typography>
                    </Stack>

                    <Box
                      sx={{
                        mt: 1.1,
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "repeat(2, minmax(0, 1fr))",
                          sm: "repeat(3, minmax(0, 1fr))",
                        },
                        gap: 1,
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: HOME.inkMuted }}>
                          Trip total
                        </Typography>
                        <Typography sx={{ fontSize: "0.85rem", fontWeight: 700 }}>
                          {kes(trip.trip_total)}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: HOME.inkMuted }}>
                          LODIT cut
                        </Typography>
                        <Typography sx={{ fontSize: "0.85rem", fontWeight: 700 }}>
                          {kes(trip.commission_amount)}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: HOME.inkMuted }}>
                          Your share
                        </Typography>
                        <Typography sx={{ fontSize: "0.85rem", fontWeight: 700 }}>
                          {kes(trip.driver_share)}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </Box>
    </Box>
  );
}
