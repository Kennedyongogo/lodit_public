import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  Dialog,
  Skeleton,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Rating,
  Snackbar,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import TripOriginRoundedIcon from "@mui/icons-material/TripOriginRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import StarBorderRoundedIcon from "@mui/icons-material/StarBorderRounded";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import KeyRoundedIcon from "@mui/icons-material/KeyRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import { HOME } from "../components/Home/homeShared";
import { DELIVERY_STATUS_LABEL } from "../components/driver/DeliveryActions";
import { sessionAuthHeaders } from "../auth/sessionAuth";

const MotionButton = motion.create(Button);

const actionRowVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.06 },
  },
};

const actionItemVariants = {
  hidden: { opacity: 0, y: 10, scale: 0.97 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 420, damping: 28 },
  },
};

const NAVY_BAND = "linear-gradient(120deg, #0B1F3A 0%, #163E78 70%, #2563B8 100%)";
const TINT = "#F3F7FD";
const TINT_LINE = "#DCE7F5";
const BLUE = "#2563B8";
const CARD_PX = { xs: 1.75, sm: 2.5 };

const ACTION_TONES = {
  primary: {
    bgcolor: HOME.gold,
    color: "#fff",
    borderColor: HOME.gold,
    "&:hover": { bgcolor: "#d94e1c", borderColor: "#d94e1c" },
  },
  accent: {
    bgcolor: HOME.navy,
    color: "#fff",
    borderColor: HOME.navy,
    "& .MuiButton-startIcon": { color: "#FBBF24" },
    "&:hover": { bgcolor: "#163E78", borderColor: "#163E78" },
  },
  danger: {
    bgcolor: "#fff",
    color: HOME.inkMuted,
    borderColor: "#C9D7EA",
    "&:hover": { borderColor: "#c62828", color: "#c62828", bgcolor: "rgba(198, 40, 40, 0.05)" },
  },
};

function DeliveryActionButton({ children, startIcon, onClick, tone = "danger", sx }) {
  return (
    <MotionButton
      variants={actionItemVariants}
      whileTap={{ scale: 0.98 }}
      variant="outlined"
      startIcon={startIcon}
      onClick={onClick}
      sx={{
        textTransform: "none",
        fontWeight: 750,
        fontSize: "0.8rem",
        borderRadius: 0,
        px: { xs: 1, sm: 1.75 },
        minHeight: 38,
        lineHeight: 1.2,
        flex: { xs: "1 1 auto", md: "0 0 auto" },
        whiteSpace: "nowrap",
        "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: "1rem" },
        ...ACTION_TONES[tone],
        ...sx,
      }}
    >
      {children}
    </MotionButton>
  );
}

function mediaHref(url) {
  if (!url) return null;
  if (url.startsWith("http") || url.startsWith("blob:") || url.startsWith("data:")) return url;
  if (url.startsWith("/")) return url;
  return `/${url}`;
}

const BOOKING_LABEL = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  in_transit: "In transit",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_TONE = {
  pending_payment: "#b26a00",
  confirmed: "#1565c0",
  in_transit: "#1565c0",
  completed: "#2e7d32",
  cancelled: "#c62828",
};

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      ...sessionAuthHeaders({ json: body !== undefined }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || "Something went wrong. Please try again.");
  }
  return json.data;
}

async function fetchInvoicePdfBlob(invoice) {
  const res = await fetch(`/api/invoices/${invoice.id}/pdf`, {
    headers: {
      ...sessionAuthHeaders({ json: false }),
    },
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.message || "Could not load invoice PDF");
  }
  return res.blob();
}

async function downloadInvoicePdf(invoice) {
  const blob = await fetchInvoicePdfBlob(invoice);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${invoice.invoice_number || "invoice"}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const money = (value, currency = "KES") =>
  `${currency} ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function fmtInvoiceDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildInvoiceLineItems(detail) {
  const invoice = detail || {};
  const booking = invoice.booking || {};
  const quote = booking.quote || {};
  const currency = invoice.currency || booking.currency || "KES";
  const base = Number(quote.base_amount ?? 0);
  const fee = Number(quote.booking_fee ?? 0);
  const premium = Number(booking.insurance_premium ?? 0);
  const breakdown = quote.pricing_breakdown_json || {};
  const distanceKm =
    breakdown.distance_km != null
      ? Number(breakdown.distance_km)
      : breakdown.trip_distance_km != null
        ? Number(breakdown.trip_distance_km)
        : null;

  const items = [
    {
      label: "Delivery / transport service",
      detail:
        distanceKm != null && Number.isFinite(distanceKm)
          ? `Quoted trip · ~${distanceKm.toFixed(1)} km`
          : null,
      amount: base > 0 ? base : Number(invoice.total || 0) - fee - premium,
    },
  ];
  if (fee > 0) items.push({ label: "Platform booking fee", detail: null, amount: fee });
  if (booking.insurance_selected && premium > 0) {
    items.push({
      label: "Cargo insurance premium",
      detail: booking.insured_value
        ? `Cover up to ${money(booking.insured_value, currency)}`
        : null,
      amount: premium,
    });
  }
  return items;
}

/** Mobile-friendly HTML invoice preview (PDF iframes often fail on phones). */
function InvoiceViewDialog({ invoice, onClose, onDownload }) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setDetail(null);
    api(`/api/invoices/${invoice.id}`)
      .then((row) => {
        if (alive) setDetail(row);
      })
      .catch((err) => {
        if (alive) setError(err.message || "Could not open invoice");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [invoice.id]);

  const handleDownload = async () => {
    if (!onDownload || downloading) return;
    setDownloading(true);
    try {
      await onDownload(invoice);
    } finally {
      setDownloading(false);
    }
  };

  const currency = detail?.currency || invoice.currency || "KES";
  const customer = detail?.customer;
  const booking = detail?.booking;
  const transport = booking?.quote?.transport_request;
  const payments = booking?.payments || [];
  const lineItems = detail ? buildInvoiceLineItems(detail) : [];
  const paidTotal = payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const balance = Math.max(0, Number(detail?.total || invoice.total || 0) - paidTotal);
  const vatRate = Number(detail?.vat_rate || invoice.vat_rate || 16);

  return (
    <Dialog
      open
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="sm"
      PaperProps={{
        sx: {
          borderRadius: fullScreen ? 0 : 3,
          overflow: "hidden",
          height: fullScreen ? "100%" : { sm: "90vh" },
          maxHeight: fullScreen ? "100%" : 820,
          m: fullScreen ? 0 : undefined,
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          pr: 1.25,
          py: 1.35,
          borderBottom: "1px solid rgba(11, 31, 58, 0.08)",
          bgcolor: "#fff",
        }}
      >
        <ReceiptLongOutlinedIcon sx={{ color: HOME.gold, fontSize: 22 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "0.98rem", lineHeight: 1.2 }}>
            Invoice {invoice.invoice_number}
          </Typography>
          <Typography sx={{ fontSize: "0.72rem", color: HOME.inkMuted }}>
            {money(invoice.total, invoice.currency)} incl. VAT
          </Typography>
        </Box>
        <Tooltip title="Download PDF">
          <span>
            <IconButton
              size="small"
              onClick={handleDownload}
              disabled={downloading}
              sx={{ color: HOME.navyDeep }}
            >
              {downloading ? (
                <CircularProgress size={18} color="inherit" />
              ) : (
                <DownloadRoundedIcon fontSize="small" />
              )}
            </IconButton>
          </span>
        </Tooltip>
        <IconButton size="small" onClick={onClose} aria-label="Close">
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent
        sx={{
          p: { xs: 1.5, sm: 2 },
          flex: 1,
          minHeight: 0,
          bgcolor: HOME.warmWhite,
          overflow: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {loading ? (
          <Stack alignItems="center" justifyContent="center" spacing={1.5} sx={{ py: 8 }}>
            <CircularProgress size={28} sx={{ color: HOME.navyDeep }} />
            <Typography sx={{ color: HOME.inkMuted, fontSize: "0.85rem" }}>
              Loading invoice…
            </Typography>
          </Stack>
        ) : error ? (
          <Alert severity="error" sx={{ borderRadius: 2, mt: 1 }}>
            {error}
          </Alert>
        ) : (
          <Box
            sx={{
              bgcolor: "#fff",
              borderRadius: 2.5,
              border: "1px solid rgba(11, 31, 58, 0.08)",
              overflow: "hidden",
              boxShadow: "0 10px 28px -16px rgba(11, 31, 58, 0.18)",
            }}
          >
            <Box
              sx={{
                px: { xs: 1.75, sm: 2.25 },
                py: 1.75,
                background: `linear-gradient(135deg, ${HOME.navyDeep} 0%, ${HOME.navy} 100%)`,
                color: "#fff",
                borderBottom: `3px solid ${HOME.gold}`,
              }}
            >
              <Typography sx={{ fontWeight: 800, fontSize: "1.05rem", letterSpacing: "-0.01em" }}>
                LODIT Logistics
              </Typography>
              <Typography sx={{ fontSize: "0.72rem", opacity: 0.78, mt: 0.25 }}>
                Smarter Logistics. A Faster Kenya.
              </Typography>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-end"
                spacing={1}
                sx={{ mt: 1.5 }}
              >
                <Typography sx={{ fontSize: "0.7rem", opacity: 0.75, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Tax invoice
                </Typography>
                <Typography sx={{ fontWeight: 800, fontSize: "0.9rem" }}>
                  {detail.invoice_number}
                </Typography>
              </Stack>
            </Box>

            <Box sx={{ p: { xs: 1.75, sm: 2.25 } }}>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 1.25,
                  mb: 1.75,
                }}
              >
                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    bgcolor: HOME.warmWhite,
                    border: "1px solid rgba(11, 31, 58, 0.06)",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.65rem",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: HOME.inkSoft,
                      mb: 0.5,
                    }}
                  >
                    Bill to
                  </Typography>
                  <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "0.9rem" }}>
                    {customer?.full_name || detail.payload_json?.customer_name || "Customer"}
                  </Typography>
                  {customer?.email ? (
                    <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>{customer.email}</Typography>
                  ) : null}
                  {customer?.phone ? (
                    <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>{customer.phone}</Typography>
                  ) : null}
                </Box>

                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    border: "1px solid rgba(11, 31, 58, 0.08)",
                  }}
                >
                  {[
                    ["Issued", fmtInvoiceDate(detail.issued_at)],
                    ["Booking", booking?.booking_number || detail.payload_json?.booking_number || "—"],
                    ["Status", String(detail.status || "issued").replace(/_/g, " ")],
                    [
                      "eTIMS",
                      detail.etims_reference ||
                        (detail.etims_status === "simulated" ? "Simulated (test)" : detail.etims_status || "—"),
                    ],
                  ].map(([label, value]) => (
                    <Stack
                      key={label}
                      direction="row"
                      justifyContent="space-between"
                      spacing={1}
                      sx={{ py: 0.35 }}
                    >
                      <Typography sx={{ fontSize: "0.72rem", color: HOME.inkSoft }}>{label}</Typography>
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          color: HOME.navyDeep,
                          textAlign: "right",
                          textTransform: label === "Status" ? "capitalize" : "none",
                        }}
                      >
                        {value}
                      </Typography>
                    </Stack>
                  ))}
                </Box>
              </Box>

              {transport?.pickup_address_text || transport?.delivery_address_text ? (
                <Box
                  sx={{
                    mb: 1.75,
                    p: 1.25,
                    borderRadius: 2,
                    border: "1px solid rgba(11, 31, 58, 0.08)",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.65rem",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: HOME.inkSoft,
                      mb: 0.75,
                    }}
                  >
                    Delivery route
                  </Typography>
                  <Stack spacing={0.85}>
                    <Box>
                      <Typography sx={{ fontSize: "0.65rem", color: HOME.gold, fontWeight: 800 }}>
                        PICKUP
                      </Typography>
                      <Typography sx={{ fontSize: "0.8rem", color: HOME.navyDeep, fontWeight: 650 }}>
                        {transport.pickup_address_text || "—"}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography sx={{ fontSize: "0.65rem", color: HOME.navyDeep, fontWeight: 800 }}>
                        DROPOFF
                      </Typography>
                      <Typography sx={{ fontSize: "0.8rem", color: HOME.navyDeep, fontWeight: 650 }}>
                        {transport.delivery_address_text || "—"}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              ) : null}

              <Typography
                sx={{
                  fontSize: "0.65rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: HOME.inkSoft,
                  mb: 0.75,
                }}
              >
                Charges
              </Typography>
              <Stack
                spacing={0}
                sx={{
                  mb: 1.5,
                  borderRadius: 2,
                  overflow: "hidden",
                  border: "1px solid rgba(11, 31, 58, 0.08)",
                }}
              >
                {lineItems.map((item, idx) => (
                  <Stack
                    key={`${item.label}-${idx}`}
                    direction="row"
                    justifyContent="space-between"
                    spacing={1.5}
                    sx={{
                      px: 1.25,
                      py: 1,
                      bgcolor: idx % 2 === 0 ? HOME.warmWhite : "#fff",
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: HOME.navyDeep }}>
                        {item.label}
                      </Typography>
                      {item.detail ? (
                        <Typography sx={{ fontSize: "0.7rem", color: HOME.inkMuted }}>{item.detail}</Typography>
                      ) : null}
                    </Box>
                    <Typography sx={{ fontSize: "0.8rem", fontWeight: 800, color: HOME.navyDeep, whiteSpace: "nowrap" }}>
                      {money(item.amount, currency)}
                    </Typography>
                  </Stack>
                ))}
              </Stack>

              <Stack spacing={0.55} sx={{ mb: 1.75, alignItems: "flex-end" }}>
                <Stack direction="row" spacing={2} justifyContent="space-between" sx={{ width: "100%", maxWidth: 280 }}>
                  <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>Subtotal (ex VAT)</Typography>
                  <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: HOME.navyDeep }}>
                    {money(detail.subtotal, currency)}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2} justifyContent="space-between" sx={{ width: "100%", maxWidth: 280 }}>
                  <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>VAT @ {vatRate}%</Typography>
                  <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: HOME.navyDeep }}>
                    {money(detail.vat_amount, currency)}
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    width: "100%",
                    maxWidth: 280,
                    mt: 0.5,
                    px: 1.25,
                    py: 1,
                    borderRadius: 2,
                    bgcolor: HOME.navyDeep,
                    color: "#fff",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 1,
                  }}
                >
                  <Typography sx={{ fontSize: "0.82rem", fontWeight: 800 }}>Total due</Typography>
                  <Typography sx={{ fontSize: "0.9rem", fontWeight: 800 }}>
                    {money(detail.total, currency)}
                  </Typography>
                </Box>
              </Stack>

              <Typography
                sx={{
                  fontSize: "0.65rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: HOME.inkSoft,
                  mb: 0.75,
                }}
              >
                Payment details
              </Typography>
              {payments.length === 0 ? (
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mb: 1.5 }}>
                  No payment recorded yet.
                </Typography>
              ) : (
                <Stack spacing={0.85} sx={{ mb: 1.25 }}>
                  {payments.map((p) => {
                    const meta = p.metadata_json || {};
                    const receipt = meta.receipt || meta.mpesa_receipt;
                    return (
                      <Box
                        key={p.id}
                        sx={{
                          p: 1.15,
                          borderRadius: 2,
                          border: "1px solid rgba(11, 31, 58, 0.08)",
                          bgcolor: HOME.warmWhite,
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="flex-start">
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: "0.78rem", fontWeight: 800, color: HOME.navyDeep }}>
                              {String(p.provider || "mpesa").toUpperCase()} · {String(p.status || "").toUpperCase()}
                            </Typography>
                            <Typography sx={{ fontSize: "0.7rem", color: HOME.inkMuted, wordBreak: "break-all" }}>
                              {p.provider_reference || "—"}
                              {receipt ? ` · Rcpt ${receipt}` : ""}
                              {meta.phone ? ` · ${meta.phone}` : ""}
                            </Typography>
                            <Typography sx={{ fontSize: "0.68rem", color: HOME.inkSoft, mt: 0.2 }}>
                              {fmtInvoiceDate(p.paid_at || p.created_at)}
                            </Typography>
                          </Box>
                          <Typography sx={{ fontSize: "0.8rem", fontWeight: 800, color: HOME.navyDeep, whiteSpace: "nowrap" }}>
                            {money(p.amount, p.currency || currency)}
                          </Typography>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              )}

              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 1.5,
                  p: 1.15,
                  borderRadius: 2,
                  bgcolor: "rgba(21, 128, 61, 0.08)",
                  border: "1px solid rgba(21, 128, 61, 0.18)",
                  mb: 1.5,
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: "0.65rem", fontWeight: 800, color: "#15803d", textTransform: "uppercase" }}>
                    Amount paid
                  </Typography>
                  <Typography sx={{ fontSize: "0.95rem", fontWeight: 800, color: "#15803d" }}>
                    {money(paidTotal, currency)}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography sx={{ fontSize: "0.65rem", fontWeight: 800, color: HOME.inkSoft, textTransform: "uppercase" }}>
                    Balance
                  </Typography>
                  <Typography sx={{ fontSize: "0.95rem", fontWeight: 800, color: HOME.navyDeep }}>
                    {money(balance, currency)}
                  </Typography>
                </Box>
              </Box>

              <Typography sx={{ fontSize: "0.68rem", color: HOME.inkSoft, lineHeight: 1.45 }}>
                Amounts are VAT-inclusive at {vatRate}%. Tax invoice issued by LODIT Logistics.
              </Typography>
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions
        sx={{
          px: 2,
          py: 1.25,
          borderTop: "1px solid rgba(11, 31, 58, 0.08)",
          bgcolor: "#fff",
          gap: 1,
        }}
      >
        <Button onClick={onClose} sx={{ textTransform: "none", fontWeight: 700, color: HOME.inkMuted }}>
          Close
        </Button>
        <Button
          variant="contained"
          startIcon={
            downloading ? <CircularProgress size={14} color="inherit" /> : <DownloadRoundedIcon />
          }
          disabled={downloading}
          onClick={handleDownload}
          sx={{
            textTransform: "none",
            fontWeight: 800,
            borderRadius: 2,
            bgcolor: HOME.navyDeep,
            "&:hover": { bgcolor: HOME.navy },
          }}
        >
          {downloading ? "Preparing…" : "Download PDF"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Chipped({ label, color, solid = false }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.75,
        px: 0.9,
        height: 22,
        flexShrink: 0,
        fontWeight: 750,
        fontSize: "0.72rem",
        whiteSpace: "nowrap",
        bgcolor: solid ? "#fff" : `${color}14`,
        color,
        border: solid ? "none" : `1px solid ${color}33`,
      }}
    >
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color }} />
      {label}
    </Box>
  );
}

function PayDialog({ booking, onClose, onChanged }) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(null); // { payment_id, mode, amount }

  const start = async () => {
    setError("");
    setBusy(true);
    try {
      const data = await api(`/api/bookings/${booking.id}/pay`, { method: "POST", body: { phone } });
      if (data.mode !== "live" && data.payment_id) {
        await api(`/api/payments/${data.payment_id}/simulate-confirm`, { method: "POST" });
        onChanged();
        onClose();
        return;
      }
      setStarted(data);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmSimulated = async () => {
    setError("");
    setBusy(true);
    try {
      await api(`/api/payments/${started.payment_id}/simulate-confirm`, { method: "POST" });
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 800, color: HOME.navyDeep }}>Pay with M-Pesa</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {!started ? (
            <>
              <Typography sx={{ fontSize: "0.9rem", color: HOME.inkMuted }}>
                Amount due: <strong>{money(booking.total_amount)}</strong> (VAT included)
              </Typography>
              <TextField
                label="M-Pesa phone number"
                placeholder="07XX XXX XXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                fullWidth
                disabled={busy}
                inputProps={{ inputMode: "tel" }}
              />
            </>
          ) : started.mode === "live" ? (
            <Alert severity="info">Check your phone and enter your M-Pesa PIN to complete payment.</Alert>
          ) : (
            <>
              <Alert severity="info">
                Test mode: no real money moves. Confirm to simulate a successful M-Pesa payment.
              </Alert>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none" }}>
          Close
        </Button>
        {!started ? (
          <Button
            variant="contained"
            onClick={start}
            disabled={busy || !phone.trim()}
            sx={{ textTransform: "none", fontWeight: 800, bgcolor: HOME.navyDeep }}
          >
            {busy ? "Sending…" : "Send M-Pesa prompt"}
          </Button>
        ) : started.mode !== "live" ? (
          <Button
            variant="contained"
            onClick={confirmSimulated}
            disabled={busy}
            sx={{ textTransform: "none", fontWeight: 800, bgcolor: HOME.green }}
          >
            {busy ? "Confirming…" : "Confirm simulated payment"}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}

const RATING_COPY = {
  1: { label: "Poor", hint: "Something went wrong on this trip." },
  2: { label: "Fair", hint: "Below what you expected." },
  3: { label: "Okay", hint: "Got the job done." },
  4: { label: "Good", hint: "Solid delivery experience." },
  5: { label: "Excellent", hint: "Would gladly book again." },
};

function RateDialog({ booking, onClose, onChanged, onSuccess }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = RATING_COPY[rating] || RATING_COPY[5];
  const bookingNo = booking?.booking_number || "your delivery";

  const submit = async () => {
    setError("");
    setBusy(true);
    try {
      await api("/api/reviews", {
        method: "POST",
        body: { booking_id: booking.id, rating, comment },
      });
      onChanged?.();
      onSuccess?.(rating);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      PaperProps={{
        sx: {
          borderRadius: 3.5,
          overflow: "hidden",
          boxShadow: "0 24px 56px rgba(7, 20, 38, 0.28)",
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          px: 2.25,
          pt: 2,
          pb: 1.75,
          color: "#fff",
          background: `linear-gradient(135deg, ${HOME.navyDeep} 0%, ${HOME.navy} 58%, #16355F 100%)`,
        }}
      >
        <IconButton
          aria-label="Close"
          onClick={onClose}
          disabled={busy}
          size="small"
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            color: "rgba(255,255,255,0.85)",
            bgcolor: "rgba(255,255,255,0.1)",
            "&:hover": { bgcolor: "rgba(255,255,255,0.18)" },
          }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>

        <Stack spacing={0.6} alignItems="center" sx={{ textAlign: "center", px: 1, pr: 3 }}>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: "1.2rem",
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
            }}
          >
            Rate your driver
          </Typography>
          <Typography sx={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.76)", maxWidth: 280, lineHeight: 1.4 }}>
            How was delivery <strong style={{ color: "#fff" }}>{bookingNo}</strong>?
          </Typography>
        </Stack>
      </Box>

      <DialogContent sx={{ px: 2.25, pt: 1.75, pb: 1 }}>
        <Stack spacing={1.5} alignItems="center">
          {error ? (
            <Alert severity="error" sx={{ width: "100%", borderRadius: 2 }}>
              {error}
            </Alert>
          ) : null}

          <Box sx={{ textAlign: "center", width: "100%" }}>
            <Rating
              value={rating}
              onChange={(_, value) => setRating(value || 1)}
              size="large"
              icon={<StarRoundedIcon fontSize="inherit" />}
              emptyIcon={<StarBorderRoundedIcon fontSize="inherit" />}
              sx={{
                fontSize: { xs: "2rem", sm: "2.2rem" },
                color: HOME.gold,
                "& .MuiRating-iconFilled": { color: HOME.gold },
                "& .MuiRating-iconHover": { color: HOME.goldMuted },
                "& .MuiRating-iconEmpty": { color: "rgba(11,31,58,0.22)" },
              }}
            />
            <Typography
              sx={{
                mt: 0.75,
                fontWeight: 800,
                fontSize: "0.95rem",
                color: HOME.navyDeep,
              }}
            >
              {copy.label}
            </Typography>
            <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.15 }}>
              {copy.hint}
            </Typography>
          </Box>

          <TextField
            label="Share more (optional)"
            placeholder="Safe driving, on time, careful with cargo…"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            multiline
            minRows={1}
            maxRows={3}
            fullWidth
            inputProps={{ maxLength: 1000 }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
                bgcolor: HOME.warmWhite,
              },
            }}
          />
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          px: 2.25,
          pb: 2,
          pt: 0.25,
          gap: 1,
          flexDirection: { xs: "column-reverse", sm: "row" },
        }}
      >
        <Button
          onClick={onClose}
          disabled={busy}
          fullWidth
          sx={{
            textTransform: "none",
            fontWeight: 700,
            borderRadius: 2,
            color: HOME.inkMuted,
            minHeight: 36,
          }}
        >
          Not now
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={busy || !rating}
          fullWidth
          sx={{
            textTransform: "none",
            fontWeight: 800,
            borderRadius: 2,
            minHeight: 36,
            background: HOME.goldGradient,
            boxShadow: "0 8px 18px rgba(241,90,34,0.26)",
            "&:hover": {
              background: `linear-gradient(135deg, ${HOME.goldMuted} 0%, ${HOME.gold} 100%)`,
              boxShadow: "0 10px 22px rgba(241,90,34,0.34)",
            },
          }}
        >
          {busy ? "Sending…" : "Submit rating"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function DisputeDialog({ booking, onClose, onChanged, onSuccess }) {
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const insured = Boolean(booking.insurance_selected);
  const bookingNo = booking?.booking_number || "your delivery";

  const submit = async () => {
    setError("");
    if (description.trim().length < 10) {
      setError("Describe the problem (at least 10 characters).");
      return;
    }
    setBusy(true);
    try {
      await api("/api/disputes", {
        method: "POST",
        body: {
          booking_id: booking.id,
          description: description.trim(),
        },
      });
      onChanged?.();
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fieldSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: 2,
      bgcolor: HOME.warmWhite,
    },
  };

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      PaperProps={{
        sx: {
          borderRadius: 3.5,
          overflow: "hidden",
          boxShadow: "0 24px 56px rgba(7, 20, 38, 0.28)",
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          px: 2.25,
          pt: 2,
          pb: 1.75,
          color: "#fff",
          background: `linear-gradient(135deg, ${HOME.navyDeep} 0%, ${HOME.navy} 58%, #16355F 100%)`,
        }}
      >
        <IconButton
          aria-label="Close"
          onClick={onClose}
          disabled={busy}
          size="small"
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            color: "rgba(255,255,255,0.85)",
            bgcolor: "rgba(255,255,255,0.1)",
            "&:hover": { bgcolor: "rgba(255,255,255,0.18)" },
          }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>

        <Stack spacing={0.6} alignItems="center" sx={{ textAlign: "center", px: 1, pr: 3 }}>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: "1.2rem",
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
            }}
          >
            Report a problem
          </Typography>
          <Typography sx={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.76)", maxWidth: 300, lineHeight: 1.4 }}>
            Tell us what went wrong with <strong style={{ color: "#fff" }}>{bookingNo}</strong>. We’ll review it quickly.
          </Typography>
        </Stack>
      </Box>

      <DialogContent sx={{ px: 2.25, pt: 1.75, pb: 1 }}>
        <Stack spacing={1.35}>
          {error ? (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              {error}
            </Alert>
          ) : null}

          <TextField
            label="Describe the problem"
            placeholder="What went wrong, when, and any details that help us review…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            minRows={3}
            maxRows={6}
            fullWidth
            size="small"
            autoFocus
            sx={fieldSx}
          />

          {insured ? (
            <Box
              sx={{
                px: 1.25,
                py: 1,
                borderRadius: 2,
                bgcolor: "rgba(241,90,34,0.08)",
                border: "1px solid rgba(241,90,34,0.2)",
              }}
            >
              <Typography sx={{ fontSize: "0.76rem", color: HOME.navyDeep, lineHeight: 1.45 }}>
                Cargo insurance is on this booking. Eligible claims are paid up to the insured value after review.
              </Typography>
            </Box>
          ) : null}
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          px: 2.25,
          pb: 2,
          pt: 0.25,
          gap: 1,
          flexDirection: { xs: "column-reverse", sm: "row" },
        }}
      >
        <Button
          onClick={onClose}
          disabled={busy}
          fullWidth
          sx={{
            textTransform: "none",
            fontWeight: 700,
            borderRadius: 2,
            color: HOME.inkMuted,
            minHeight: 36,
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={busy}
          fullWidth
          sx={{
            textTransform: "none",
            fontWeight: 800,
            borderRadius: 2,
            minHeight: 36,
            bgcolor: HOME.navyDeep,
            boxShadow: "0 8px 18px rgba(7,20,38,0.22)",
            "&:hover": {
              bgcolor: HOME.navy,
              boxShadow: "0 10px 22px rgba(7,20,38,0.28)",
            },
          }}
        >
          {busy ? "Sending…" : "Submit report"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const eyebrowSx = {
  fontSize: "0.68rem",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: HOME.inkSoft,
  lineHeight: 1.3,
};

function RouteStop({ label, address, landmark, last = false }) {
  return (
    <Box sx={{ display: "flex", gap: 1.25, minWidth: 0, flex: 1 }}>
      <Box sx={{ width: 16, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
        {last ? (
          <PlaceRoundedIcon sx={{ fontSize: 19, color: HOME.gold }} />
        ) : (
          <>
            <TripOriginRoundedIcon sx={{ fontSize: 14, color: BLUE, mt: "2px" }} />
            <Box sx={{ display: { sm: "none" }, flex: 1, minHeight: 14, my: 0.5, borderLeft: "2px dashed #A9C1E4" }} />
          </>
        )}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1, pb: last ? 0 : { xs: 1.25, sm: 0 } }}>
        <Typography sx={{ ...eyebrowSx, mb: 0.4 }}>{label}</Typography>
        <Typography
          sx={{
            fontWeight: 700,
            color: HOME.navyDeep,
            fontSize: "0.95rem",
            lineHeight: 1.4,
            overflowWrap: "anywhere",
          }}
        >
          {address || label}
        </Typography>
        {landmark ? (
          <Typography sx={{ mt: 0.25, fontSize: "0.76rem", color: HOME.inkMuted, lineHeight: 1.4 }}>
            Landmark: {landmark}
          </Typography>
        ) : null}
      </Box>
    </Box>
  );
}

function RouteLink({ distanceKm }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.5}
      sx={{ display: { xs: "none", sm: "flex" }, flex: "0 1 160px", minWidth: 100, px: 1.5, alignSelf: "center" }}
    >
      <Box sx={{ flex: 1, borderTop: "2px dashed #A9C1E4" }} />
      {distanceKm > 0 ? (
        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, color: BLUE, whiteSpace: "nowrap" }}>
          ~{distanceKm.toFixed(1)} km
        </Typography>
      ) : null}
      <Box sx={{ flex: 1, borderTop: "2px dashed #A9C1E4" }} />
      <ArrowForwardRoundedIcon sx={{ fontSize: 14, color: "#7C9CCB", ml: "0 !important" }} />
    </Stack>
  );
}

const TRACK_STEPS = ["Confirmed", "Picked up", "In transit", "Delivered"];

function trackStep(booking, delivery) {
  if (booking.status === "cancelled" || booking.status === "pending_payment") return -1;
  if (delivery?.status === "failed") return -1;
  if (booking.status === "completed" || delivery?.status === "delivered") return 3;
  if (delivery?.status === "in_transit" || booking.status === "in_transit") return 2;
  if (delivery?.status === "picked_up") return 1;
  return booking.status === "confirmed" ? 0 : -1;
}

function DeliveryProgress({ step }) {
  const color = step === TRACK_STEPS.length - 1 ? "#16A34A" : BLUE;
  return (
    <Box
      role="list"
      aria-label="Delivery progress"
      sx={{ display: "grid", gridTemplateColumns: `repeat(${TRACK_STEPS.length}, minmax(0, 1fr))`, gap: 0.6 }}
    >
      {TRACK_STEPS.map((label, i) => (
        <Box key={label} role="listitem" aria-current={i === step ? "step" : undefined}>
          <Box sx={{ height: 5, bgcolor: i <= step ? color : TINT_LINE }} />
          <Typography
            sx={{
              mt: 0.75,
              fontSize: { xs: "0.68rem", sm: "0.74rem" },
              fontWeight: i === step ? 800 : 600,
              color: i <= step ? HOME.navyDeep : HOME.inkSoft,
              lineHeight: 1.2,
              whiteSpace: "nowrap",
            }}
          >
            {label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

const detailTitleSx = { fontSize: "0.8rem", fontWeight: 750, color: HOME.navyDeep, lineHeight: 1.35 };
const detailTextSx = { mt: 0.25, fontSize: "0.76rem", color: HOME.inkMuted, lineHeight: 1.45 };

function DetailRow({ icon, color, children, action, sx }) {
  return (
    <Stack
      direction="row"
      spacing={1.25}
      alignItems="center"
      sx={{ px: 1.25, py: 1.1, minWidth: 0, bgcolor: TINT, border: `1px solid ${TINT_LINE}`, ...sx }}
    >
      <Box
        sx={{
          width: 30,
          height: 30,
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          bgcolor: `${color}14`,
          color,
          "& .MuiSvgIcon-root": { fontSize: 17 },
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>{children}</Box>
      {action}
    </Stack>
  );
}

const smallBtnSx = {
  textTransform: "none",
  fontWeight: 700,
  fontSize: "0.75rem",
  borderRadius: 0,
  minWidth: 32,
  minHeight: 30,
  px: 1,
  py: 0,
  bgcolor: "#fff",
  borderColor: "#C9D7EA",
  color: HOME.navyDeep,
  "& .MuiButton-startIcon": { mr: 0.5, ml: 0 },
  "&:hover": { borderColor: BLUE, color: BLUE, bgcolor: "#fff" },
};

function BookingCard({
  booking,
  trackingItem,
  invoices,
  onPay,
  onRate,
  onDispute,
  onDownloadInvoice,
  onViewInvoice,
}) {
  const [pdfBusyId, setPdfBusyId] = useState(null);
  const transport = booking.quote?.transport_request;
  const payments = booking.payments || [];
  const paid = payments.some((p) => p.status === "paid");
  const pending = payments.some((p) => p.status === "pending");
  const delivery = booking.deliveries?.[0];
  const proofPhotos = (delivery?.proofs || []).filter(
    (p) => p.proof_type === "photo" && p.proof_url
  );
  const hasReview = (booking.reviews || []).length > 0;
  const rating = Number(booking.reviews?.[0]?.rating) || 0;
  const disputes = booking.disputes || [];
  const bookingInvoices = invoices.filter((inv) => inv.booking_id === booking.id);
  const statusColor = STATUS_TONE[booking.status] || HOME.navyDeep;
  const showPay = !paid && booking.status !== "cancelled";
  const showRate = booking.status === "completed" && !hasReview;
  const showDispute = Boolean(delivery || booking.status === "completed");
  const showActions = showPay || showRate || showDispute;

  const bookingLabel = BOOKING_LABEL[booking.status] || booking.status;
  const deliveryLabel = delivery ? DELIVERY_STATUS_LABEL[delivery.status] || delivery.status : null;
  const bookedAt = booking.createdAt || booking.created_at;
  const breakdown = booking.quote?.pricing_breakdown_json || {};
  const distanceKm = Number(breakdown.distance_km ?? breakdown.trip_distance_km);
  const step = trackStep(booking, delivery);
  const hasFooter = step >= 0 || showActions;
  const hasDetails =
    Boolean(trackingItem?.receiver_code) ||
    proofPhotos.length > 0 ||
    bookingInvoices.length > 0 ||
    disputes.length > 0;

  const handleDownloadPdf = async (inv) => {
    if (!onDownloadInvoice || pdfBusyId) return;
    setPdfBusyId(inv.id);
    try {
      await onDownloadInvoice(inv);
    } finally {
      setPdfBusyId(null);
    }
  };

  return (
    <Card
      component="article"
      elevation={0}
      sx={{
        width: "100%",
        borderRadius: 0,
        bgcolor: "#fff",
        border: `1px solid ${TINT_LINE}`,
        boxShadow: "0 8px 22px -18px rgba(11, 31, 58, 0.4)",
        overflow: "hidden",
        transition: "border-color 0.2s ease",
        "&:hover": { borderColor: "#A9C1E4" },
      }}
    >
      {/* Reference and status */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        useFlexGap
        sx={{ px: CARD_PX, py: 1.1, background: NAVY_BAND, columnGap: 1 }}
      >
        <Stack direction="row" alignItems="center" useFlexGap sx={{ minWidth: 0, flexWrap: "wrap", columnGap: 1.25, rowGap: 0.4 }}>
          <LocalShippingRoundedIcon sx={{ fontSize: 18, color: HOME.goldMuted, display: { xs: "none", sm: "block" } }} />
          <Typography sx={{ color: "#fff", fontWeight: 800, fontSize: "0.9rem", overflowWrap: "anywhere" }}>
            {booking.booking_number || "Delivery"}
          </Typography>
          {bookedAt ? (
            <Typography sx={{ color: "#C9D8EE", fontSize: "0.74rem" }}>
              Booked {fmtInvoiceDate(bookedAt)}
            </Typography>
          ) : null}
          {booking.insurance_selected ? (
            <Typography sx={{ color: "#fff", fontSize: "0.74rem", fontWeight: 600, px: 0.75, bgcolor: "rgba(255,255,255,0.14)" }}>
              Insured to {money(booking.insured_value)}
            </Typography>
          ) : null}
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-end", sm: "center" }} spacing={0.5} useFlexGap sx={{ flexShrink: 0 }}>
          <Chipped label={bookingLabel} color={statusColor} solid />
          {deliveryLabel && deliveryLabel !== bookingLabel && !(delivery.status === "delivered" && booking.status === "completed") ? (
            <Chipped label={deliveryLabel} color={delivery.status === "failed" ? "#c62828" : "#1565c0"} solid />
          ) : null}
        </Stack>
      </Stack>

      <Box
        sx={{
          px: CARD_PX,
          py: { xs: 1.75, sm: 2 },
          display: "grid",
          alignItems: "center",
          columnGap: { md: 2.5, lg: 4 },
          rowGap: 1.5,
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: step < 0 && showActions ? "minmax(0, 1fr) auto auto" : "minmax(0, 1fr) minmax(190px, auto)",
          },
          gridTemplateAreas: {
            xs: ["route", step >= 0 && "progress", "fare", showActions && "actions"]
              .filter(Boolean)
              .map((area) => `"${area}"`)
              .join(" "),
            // Without a progress bar the actions share the row with the fare.
            md:
              step >= 0
                ? '"route fare" "footer footer"'
                : showActions
                  ? '"route fare footer"'
                  : '"route fare"',
          },
        }}
      >
        <Box sx={{ gridArea: "route", display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { sm: "flex-start" } }}>
          <RouteStop label="Pickup" address={transport?.pickup_address_text} landmark={transport?.pickup_landmark} />
          <RouteLink distanceKm={distanceKm} />
          <RouteStop label="Drop-off" address={transport?.delivery_address_text} landmark={transport?.delivery_landmark} last />
        </Box>

        {/* Fare */}
        <Box
          sx={{
            gridArea: "fare",
            pt: { xs: 1.5, md: 0 },
            pl: { md: 3 },
            borderTop: { xs: `1px solid ${TINT_LINE}`, md: "none" },
            borderLeft: { md: `1px solid ${TINT_LINE}` },
          }}
        >
          <Box sx={{ textAlign: { md: "right" } }}>
            <Typography
              aria-label={`Total fare ${money(booking.total_amount)}`}
              sx={{
                fontWeight: 900,
                color: HOME.navyDeep,
                fontSize: "1.3rem",
                letterSpacing: "-0.02em",
                lineHeight: 1.25,
                whiteSpace: "nowrap",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {money(booking.total_amount)}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent={{ md: "flex-end" }}
              useFlexGap
              sx={{ mt: 0.6, flexWrap: "wrap", columnGap: 1, rowGap: 0.5 }}
            >
              {distanceKm > 0 ? (
                <Typography sx={{ ...detailTextSx, mt: 0, display: { sm: "none" } }}>~{distanceKm.toFixed(1)} km</Typography>
              ) : null}
              {rating > 0 ? (
                <Rating value={rating} readOnly size="small" aria-label={`Your rating: ${rating} of 5`} sx={{ fontSize: "0.95rem" }} />
              ) : null}
              <Chipped
                label={paid ? "Paid" : pending ? "Payment pending" : "Unpaid"}
                color={paid ? "#2e7d32" : pending ? "#b26a00" : "#c62828"}
              />
            </Stack>
          </Box>
        </Box>

        {/* Progress and actions */}
        {hasFooter ? (
          <Box
            sx={{
              gridArea: "footer",
              // On phones the progress bar sits above the fare.
              display: { xs: "contents", md: "flex" },
              alignItems: "center",
              gap: { md: 3, lg: 5 },
              pt: { md: step >= 0 ? 1.5 : 0 },
              borderTop: { md: step >= 0 ? `1px solid ${TINT_LINE}` : "none" },
            }}
          >
              {step >= 0 ? (
                <Box sx={{ gridArea: { xs: "progress", md: "auto" }, flex: { md: 1 }, minWidth: 0, maxWidth: { lg: "calc(100% - 380px)" } }}>
                  <DeliveryProgress step={step} />
                </Box>
              ) : null}
              {showActions ? (
                <Box
                  component={motion.div}
                  variants={actionRowVariants}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true, amount: 0.2 }}
                  sx={{ gridArea: { xs: "actions", md: "auto" }, display: "flex", gap: 1, flexShrink: 0, ml: { md: "auto" }, flexWrap: { xs: "wrap", sm: "nowrap" } }}
                >
                  {showDispute ? (
                    <DeliveryActionButton tone="danger" startIcon={<ReportProblemOutlinedIcon />} onClick={() => onDispute(booking)}>
                      Report a problem
                    </DeliveryActionButton>
                  ) : null}
                  {showRate ? (
                    <DeliveryActionButton tone="accent" startIcon={<StarRoundedIcon />} onClick={() => onRate(booking)}>
                      Rate driver
                    </DeliveryActionButton>
                  ) : null}
                  {showPay ? (
                    <DeliveryActionButton tone="primary" startIcon={<PaymentsRoundedIcon />} onClick={() => onPay(booking)}>
                      {pending ? "Complete payment" : "Pay now"}
                    </DeliveryActionButton>
                  ) : null}
                </Box>
              ) : null}
          </Box>
        ) : null}
      </Box>

      {hasDetails ? (
        <Box
          sx={{
            px: CARD_PX,
            pb: { xs: 1.75, sm: 2 },
            display: "flex",
            flexWrap: "wrap",
            gap: 1,
            // Items on the last row stretch to fill it.
            "& > *": { flex: "1 1 340px", boxSizing: "border-box" },
          }}
        >
          {trackingItem?.receiver_code ? (
            <DetailRow
              icon={<KeyRoundedIcon />}
              color={HOME.gold}
              sx={{ bgcolor: "rgba(241,90,34,0.06)", borderColor: "rgba(241,90,34,0.25)" }}
              action={
                <Box
                  sx={{
                    px: 1.25,
                    py: 0.3,
                    bgcolor: HOME.navy,
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: "0.95rem",
                    letterSpacing: "0.18em",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {trackingItem.receiver_code}
                </Box>
              }
            >
              <Typography sx={detailTitleSx}>Verification code</Typography>
              <Typography sx={detailTextSx}>Share it with the recipient</Typography>
            </DetailRow>
          ) : null}

          {proofPhotos.length > 0 ? (
            <DetailRow
              icon={<PhotoCameraRoundedIcon />}
              color="#15803d"
              action={
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {proofPhotos.map((proof) => {
                    const src = mediaHref(proof.proof_url);
                    return (
                      <Box
                        key={proof.id}
                        component="a"
                        href={src}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open proof photo"
                        sx={{
                          display: "block",
                          width: 44,
                          height: 44,
                          overflow: "hidden",
                          border: `1px solid ${TINT_LINE}`,
                          bgcolor: "#fff",
                          "&:hover img": { transform: "scale(1.08)" },
                        }}
                      >
                        <Box
                          component="img"
                          src={src}
                          alt="Proof of delivery"
                          loading="lazy"
                          sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform 0.25s ease" }}
                        />
                      </Box>
                    );
                  })}
                </Stack>
              }
            >
              <Typography sx={detailTitleSx}>Delivery proof photo</Typography>
              <Typography sx={detailTextSx}>
                {proofPhotos[0]?.recipient_name ? (
                  <>Received by <strong>{proofPhotos[0].recipient_name}</strong></>
                ) : (
                  "Tap the photo to view it"
                )}
              </Typography>
            </DetailRow>
          ) : null}

          {bookingInvoices.map((inv) => (
            <DetailRow
              key={inv.id}
              icon={<ReceiptLongOutlinedIcon />}
              color={BLUE}
              action={
                <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onViewInvoice?.(inv)}
                    aria-label="View invoice"
                    title="View invoice"
                    sx={{ ...smallBtnSx, px: 0 }}
                  >
                    <VisibilityOutlinedIcon sx={{ fontSize: 17 }} />
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    aria-label="Download PDF"
                    title="Download PDF"
                    startIcon={
                      pdfBusyId === inv.id ? (
                        <CircularProgress size={13} color="inherit" />
                      ) : (
                        <DownloadRoundedIcon />
                      )
                    }
                    disabled={pdfBusyId === inv.id}
                    onClick={() => handleDownloadPdf(inv)}
                    sx={smallBtnSx}
                  >
                    PDF
                  </Button>
                </Stack>
              }
            >
              <Typography sx={detailTitleSx}>Invoice {inv.invoice_number}</Typography>
              <Typography sx={detailTextSx}>
                {money(inv.total, inv.currency)} incl. VAT {money(inv.vat_amount, inv.currency)} · eTIMS{" "}
                {inv.etims_status === "simulated" ? "(test)" : inv.etims_status}
              </Typography>
            </DetailRow>
          ))}

          {disputes.map((d) => {
            const statusLabel = String(d.status || "").replace(/_/g, " ");
            const closed =
              d.status === "resolved" || d.status === "rejected" || d.status === "approved";
            const supportMessage = String(d.resolution_notes || "").trim();
            return (
              <DetailRow key={d.id} icon={<ReportProblemOutlinedIcon />} color="#b26a00">
                <Typography sx={detailTitleSx}>
                  Report · <Box component="span" sx={{ textTransform: "capitalize" }}>{statusLabel}</Box>
                  {d.approved_amount ? ` · approved ${money(d.approved_amount)}` : ""}
                </Typography>
                {d.description ? (
                  <Typography sx={detailTextSx}>
                    {d.description.length > 120 ? `${d.description.slice(0, 120)}…` : d.description}
                  </Typography>
                ) : null}
                {closed && supportMessage ? (
                  <Typography
                    sx={{ mt: 0.5, pl: 1, borderLeft: `2px solid ${HOME.gold}`, fontSize: "0.76rem", color: HOME.navyDeep, lineHeight: 1.4, whiteSpace: "pre-wrap" }}
                  >
                    <Box component="span" sx={{ fontWeight: 800, color: HOME.gold }}>LODIT support: </Box>
                    {supportMessage}
                  </Typography>
                ) : null}
              </DetailRow>
            );
          })}
        </Box>
      ) : null}
    </Card>
  );
}

export default function CustomerDeliveries() {
  const [bookings, setBookings] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [tracking, setTracking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [payFor, setPayFor] = useState(null);
  const [rateFor, setRateFor] = useState(null);
  const [disputeFor, setDisputeFor] = useState(null);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [snack, setSnack] = useState({ open: false, message: "", severity: "success" });

  const handleDownloadInvoice = useCallback(async (inv) => {
    try {
      await downloadInvoicePdf(inv);
      setSnack({
        open: true,
        severity: "success",
        message: `Invoice ${inv.invoice_number} downloaded.`,
      });
    } catch (err) {
      setSnack({
        open: true,
        severity: "error",
        message: err.message || "Could not download invoice PDF",
      });
    }
  }, []);

  const load = useCallback(async ({ force = false } = {}) => {
    const bust = force ? "?no_cache=true" : "";
    try {
      const [mine, invoiceRows, active] = await Promise.all([
        api(`/api/bookings/mine${bust}`),
        api(`/api/invoices${bust}`),
        api(`/api/jobs/customer/active${bust}`).catch(() => []),
      ]);
      setBookings(mine || []);
      setInvoices(invoiceRows || []);
      setTracking(active || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // First paint: allow Redis/memory cache. Poll only active tracking lightly.
    load({ force: false });
    const timer = setInterval(() => {
      api("/api/jobs/customer/active")
        .then((active) => setTracking(active || []))
        .catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [load]);

  const trackingByBooking = useMemo(() => {
    const map = new Map();
    tracking.forEach((item) => map.set(item.booking_id, item));
    return map;
  }, [tracking]);

  return (
    <Box
      sx={{
        width: "100%",
        minHeight: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
        bgcolor: "#EAF0F8",
        boxSizing: "border-box",
        fontFamily: HOME.fontBody,
        pb: 11,
      }}
    >
      <Box sx={{ px: 0.75, pt: 0, width: "100%", boxSizing: "border-box" }}>
        {error ? (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 0 }}>
            {error}
          </Alert>
        ) : null}

        {loading ? (
          <Stack spacing={1} sx={{ width: "100%" }}>
            {[0, 1, 2].map((i) => (
              <Box key={i} sx={{ bgcolor: "#fff", border: `1px solid ${TINT_LINE}` }}>
                <Skeleton variant="rectangular" height={40} sx={{ bgcolor: "rgba(22,62,120,0.14)" }} />
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ px: CARD_PX, py: 4 }}>
                  <Skeleton variant="text" width="45%" height={36} />
                  <Skeleton variant="rectangular" width={130} height={34} />
                </Stack>
              </Box>
            ))}
          </Stack>
        ) : bookings.length === 0 ? (
          <Card
            elevation={0}
            sx={{
              width: "100%",
              px: 3,
              py: { xs: 5, sm: 8 },
              borderRadius: 0,
              bgcolor: "#fff",
              border: `1px solid ${TINT_LINE}`,
              borderTop: `3px solid ${HOME.gold}`,
              textAlign: "center",
            }}
          >
            <Box sx={{ width: 72, height: 72, mx: "auto", mb: 2.5, display: "grid", placeItems: "center", background: NAVY_BAND }}>
              <LocalShippingRoundedIcon sx={{ fontSize: 34, color: "#fff" }} />
            </Box>
            <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1.25rem", letterSpacing: "-0.02em" }}>
              No deliveries yet
            </Typography>
            <Typography sx={{ color: HOME.inkMuted, fontSize: "0.92rem", mt: 0.75, maxWidth: 380, mx: "auto" }}>
              Book a move to track it, pay securely, and manage everything right here.
            </Typography>
            <Button
              component={RouterLink}
              to="/customer/book"
              variant="contained"
              disableElevation
              sx={{ mt: 3, px: 3, py: 1.1, borderRadius: 0, textTransform: "none", fontWeight: 750, bgcolor: HOME.gold, "&:hover": { bgcolor: "#d94e1c" } }}
            >
              Book a move
            </Button>
          </Card>
        ) : (
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "minmax(0, 1fr)" }}>
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                trackingItem={trackingByBooking.get(booking.id)}
                invoices={invoices}
                onPay={setPayFor}
                onRate={setRateFor}
                onDispute={setDisputeFor}
                onDownloadInvoice={handleDownloadInvoice}
                onViewInvoice={setViewInvoice}
              />
            ))}
          </Box>
        )}

      </Box>

      {viewInvoice ? (
        <InvoiceViewDialog
          invoice={viewInvoice}
          onClose={() => setViewInvoice(null)}
          onDownload={handleDownloadInvoice}
        />
      ) : null}

      {payFor ? (
        <PayDialog booking={payFor} onClose={() => setPayFor(null)} onChanged={() => load({ force: true })} />
      ) : null}
      {rateFor ? (
        <RateDialog
          booking={rateFor}
          onClose={() => setRateFor(null)}
          onChanged={() => load({ force: true })}
          onSuccess={(stars) =>
            setSnack({
              open: true,
              severity: "success",
              message: `Thanks — your ${stars}-star rating was submitted.`,
            })
          }
        />
      ) : null}
      {disputeFor ? (
        <DisputeDialog
          booking={disputeFor}
          onClose={() => setDisputeFor(null)}
          onChanged={() => load({ force: true })}
          onSuccess={() =>
            setSnack({
              open: true,
              severity: "success",
              message: "Report submitted. We’ll follow up soon.",
            })
          }
        />
      ) : null}

      <Snackbar
        open={snack.open}
        autoHideDuration={4200}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnack((s) => ({ ...s, open: false }))}
          severity={snack.severity || "success"}
          variant="filled"
          icon={
            snack.severity === "error" ? undefined : (
              <CheckCircleOutlineRoundedIcon fontSize="inherit" />
            )
          }
          sx={{
            width: "100%",
            borderRadius: 2.5,
            fontWeight: 700,
            ...(snack.severity === "error"
              ? {}
              : {
                  bgcolor: HOME.navyDeep,
                  color: "#fff",
                  "& .MuiAlert-icon": { color: HOME.gold },
                }),
          }}
        >
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
