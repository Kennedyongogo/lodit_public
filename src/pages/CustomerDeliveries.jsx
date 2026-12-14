import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  Skeleton,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Rating,
  Snackbar,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import TripOriginRoundedIcon from "@mui/icons-material/TripOriginRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import StarBorderRoundedIcon from "@mui/icons-material/StarBorderRounded";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import KeyRoundedIcon from "@mui/icons-material/KeyRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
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

function DeliveryActionButton({
  children,
  startIcon,
  onClick,
  tone = "secondary",
  fullWidth = false,
}) {
  const isPrimary = tone === "primary";
  const isDanger = tone === "danger";
  const isAccent = tone === "accent";

  return (
    <MotionButton
      variants={actionItemVariants}
      whileHover={{ y: -2, scale: 1.015 }}
      whileTap={{ scale: 0.98 }}
      size="small"
      variant={isPrimary ? "contained" : "outlined"}
      startIcon={startIcon}
      onClick={onClick}
      fullWidth={fullWidth}
      sx={{
        textTransform: "none",
        fontWeight: isPrimary || isAccent ? 800 : 700,
        fontSize: "0.8rem",
        borderRadius: fullWidth ? 2 : "999px",
        px: fullWidth ? 1.5 : 1.75,
        py: fullWidth ? 0.7 : 0.45,
        minHeight: fullWidth ? 36 : 32,
        lineHeight: 1.2,
        justifyContent: fullWidth ? "center" : undefined,
        "& .MuiButton-startIcon": {
          marginRight: 0.75,
          "& > *:nth-of-type(1)": { fontSize: "1rem" },
        },
        ...(isPrimary
          ? {
              background: HOME.goldGradient,
              color: "#fff",
              boxShadow: "0 8px 18px rgba(241, 90, 34, 0.28)",
              "&:hover": {
                background: `linear-gradient(135deg, ${HOME.goldMuted} 0%, ${HOME.gold} 100%)`,
                boxShadow: "0 12px 24px rgba(241, 90, 34, 0.36)",
              },
            }
          : null),
        ...(isAccent
          ? {
              color: HOME.navyDeep,
              borderColor: "rgba(11, 31, 58, 0.22)",
              bgcolor: "rgba(11, 31, 58, 0.03)",
              "&:hover": {
                borderColor: HOME.gold,
                color: HOME.gold,
                bgcolor: "rgba(241, 90, 34, 0.06)",
              },
            }
          : null),
        ...(isDanger
          ? {
              color: HOME.inkMuted,
              borderColor: "rgba(11, 31, 58, 0.18)",
              bgcolor: "rgba(11, 31, 58, 0.02)",
              "&:hover": {
                borderColor: "#c62828",
                color: "#c62828",
                bgcolor: "rgba(198, 40, 40, 0.05)",
              },
            }
          : null),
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

const DISPUTE_KINDS = [
  { value: "damage", label: "Damaged goods" },
  { value: "loss", label: "Lost goods" },
  { value: "late", label: "Late delivery" },
  { value: "delivery_issue", label: "Delivery problem" },
  { value: "other", label: "Something else" },
];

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

const money = (value, currency = "KES") => `${currency} ${Number(value || 0).toLocaleString()}`;

function Chipped({ label, color }) {
  return (
    <Chip
      size="small"
      label={label}
      sx={{
        fontWeight: 700,
        fontSize: "0.75rem",
        height: 26,
        borderRadius: "999px",
        bgcolor: `${color}14`,
        color,
        border: `1px solid ${color}33`,
      }}
    />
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
  const [kind, setKind] = useState("damage");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const insured = Boolean(booking.insurance_selected);
  const bookingNo = booking?.booking_number || "your delivery";
  const kindLabel = DISPUTE_KINDS.find((k) => k.value === kind)?.label || "Issue";

  const submit = async () => {
    setError("");
    if (description.trim().length < 10) {
      setError("Describe what happened (at least 10 characters).");
      return;
    }
    setBusy(true);
    try {
      await api("/api/disputes", {
        method: "POST",
        body: {
          booking_id: booking.id,
          kind,
          description: description.trim(),
        },
      });
      onChanged?.();
      onSuccess?.(kindLabel);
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
            select
            label="What happened"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            fullWidth
            size="small"
            sx={fieldSx}
          >
            {DISPUTE_KINDS.map((item) => (
              <MenuItem key={item.value} value={item.value}>
                {item.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Describe the problem"
            placeholder="What happened, when, and any details that help us review…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            minRows={2}
            maxRows={4}
            fullWidth
            size="small"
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
                Cargo insurance is on this booking. Damage and loss claims are paid up to the insured value after review.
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

function BookingCard({ booking, trackingItem, invoices, onPay, onRate, onDispute }) {
  const theme = useTheme();
  const isCompact = useMediaQuery(theme.breakpoints.down("sm"));
  const transport = booking.quote?.transport_request;
  const payments = booking.payments || [];
  const paid = payments.some((p) => p.status === "paid");
  const pending = payments.some((p) => p.status === "pending");
  const delivery = booking.deliveries?.[0];
  const proofPhotos = (delivery?.proofs || []).filter(
    (p) => p.proof_type === "photo" && p.proof_url
  );
  const hasReview = (booking.reviews || []).length > 0;
  const disputes = booking.disputes || [];
  const bookingInvoices = invoices.filter((inv) => inv.booking_id === booking.id);
  const statusColor = STATUS_TONE[booking.status] || HOME.navyDeep;
  const showPay = !paid && booking.status !== "cancelled";
  const showRate = booking.status === "completed" && !hasReview;
  const showDispute = Boolean(delivery || booking.status === "completed");
  const showActions = showPay || showRate || showDispute;

  return (
    <Card
      sx={{
        width: "100%",
        borderRadius: 3.5,
        bgcolor: "#fff",
        border: "1px solid rgba(11, 31, 58, 0.09)",
        boxShadow: "0 10px 30px -12px rgba(11, 31, 58, 0.12)",
        overflow: "hidden",
        position: "relative",
        transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
        "&:hover": {
          transform: "translateY(-2px)",
          boxShadow: "0 18px 40px -14px rgba(11, 31, 58, 0.18)",
          borderColor: "rgba(241, 90, 34, 0.28)",
        },
        "&::before": {
          content: '""',
          position: "absolute",
          top: 0,
          left: 0,
          bottom: 0,
          width: 4,
          bgcolor: statusColor,
        },
      }}
    >
      <Box sx={{ p: { xs: 2, sm: 2.5, md: 3 }, pl: { xs: 2.5, sm: 3, md: 3.5 } }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", md: "flex-start" }}
          spacing={2}
        >
          {/* Route timeline */}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack spacing={1.25}>
              <Stack direction="row" spacing={1.25} alignItems="flex-start">
                <Box
                  sx={{
                    mt: 0.3,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <TripOriginRoundedIcon sx={{ fontSize: 16, color: HOME.navy }} />
                  <Box
                    sx={{
                      width: 2,
                      height: 18,
                      my: 0.35,
                      borderRadius: 99,
                      background: `linear-gradient(180deg, ${HOME.navy} 0%, ${HOME.gold} 100%)`,
                      opacity: 0.45,
                    }}
                  />
                  <PlaceRoundedIcon sx={{ fontSize: 18, color: HOME.gold }} />
                </Box>

                <Stack spacing={1.25} sx={{ minWidth: 0, flex: 1 }}>
                  <Box>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        color: HOME.inkSoft,
                        lineHeight: 1.2,
                      }}
                    >
                      Pickup
                    </Typography>
                    <Typography
                      sx={{
                        fontWeight: 700,
                        color: HOME.navyDeep,
                        fontSize: { xs: "0.94rem", sm: "1rem" },
                        lineHeight: 1.35,
                        wordBreak: "break-word",
                      }}
                    >
                      {transport?.pickup_address_text || "Pickup"}
                    </Typography>
                    {transport?.pickup_landmark ? (
                      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.2 }}>
                        Landmark: {transport.pickup_landmark}
                      </Typography>
                    ) : null}
                  </Box>

                  <Box>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        color: HOME.inkSoft,
                        lineHeight: 1.2,
                      }}
                    >
                      Drop-off
                    </Typography>
                    <Typography
                      sx={{
                        fontWeight: 700,
                        color: HOME.navyDeep,
                        fontSize: { xs: "0.94rem", sm: "1rem" },
                        lineHeight: 1.35,
                        wordBreak: "break-word",
                      }}
                    >
                      {transport?.delivery_address_text || "Drop-off"}
                    </Typography>
                    {transport?.delivery_landmark ? (
                      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.2 }}>
                        Landmark: {transport.delivery_landmark}
                      </Typography>
                    ) : null}
                  </Box>
                </Stack>
              </Stack>
            </Stack>
          </Box>

          {/* Price & status summary */}
          <Stack
            alignItems={{ xs: "flex-start", md: "flex-end" }}
            spacing={1}
            sx={{
              flexShrink: 0,
              minWidth: { md: 200 },
              pt: { xs: 1, md: 0 },
              borderTop: { xs: "1px dashed rgba(11,31,58,0.1)", md: "none" },
            }}
          >
            <Box sx={{ textAlign: { xs: "left", md: "right" } }}>
              <Typography
                sx={{
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: HOME.inkSoft,
                }}
              >
                Total fare
              </Typography>
              <Typography
                sx={{
                  fontWeight: 900,
                  color: HOME.navyDeep,
                  fontSize: { xs: "1.25rem", sm: "1.4rem" },
                  letterSpacing: "-0.02em",
                  lineHeight: 1.15,
                }}
              >
                {money(booking.total_amount)}
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              sx={{ flexWrap: "wrap", justifyContent: { xs: "flex-start", md: "flex-end" } }}
            >
              <Chipped label={BOOKING_LABEL[booking.status] || booking.status} color={statusColor} />
              <Chipped
                label={paid ? "Paid" : pending ? "Payment pending" : "Unpaid"}
                color={paid ? "#2e7d32" : pending ? "#b26a00" : "#c62828"}
              />
              {delivery ? (
                <Chipped label={DELIVERY_STATUS_LABEL[delivery.status] || delivery.status} color="#1565c0" />
              ) : null}
              {booking.insurance_selected ? (
                <Chipped label={`Insured to ${money(booking.insured_value)}`} color="#6a1b9a" />
              ) : null}
            </Stack>
          </Stack>
        </Stack>

        {trackingItem?.receiver_code ? (
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
            spacing={1}
            sx={{
              mt: 2,
              px: 2,
              py: 1.25,
              borderRadius: 2.5,
              bgcolor: "rgba(11, 31, 58, 0.04)",
              border: "1px solid rgba(11, 31, 58, 0.1)",
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <KeyRoundedIcon sx={{ fontSize: 18, color: HOME.gold }} />
              <Typography sx={{ fontSize: "0.84rem", color: HOME.navyDeep, fontWeight: 600 }}>
                Share this verification code with the recipient:
              </Typography>
            </Stack>
            <Box
              sx={{
                px: 1.5,
                py: 0.4,
                borderRadius: 1.5,
                bgcolor: HOME.navyDeep,
                color: "#fff",
                fontWeight: 800,
                fontSize: "0.9rem",
                letterSpacing: "0.18em",
              }}
            >
              {trackingItem.receiver_code}
            </Box>
          </Stack>
        ) : null}

        {proofPhotos.length > 0 ? (
          <Stack
            spacing={1}
            sx={{
              mt: 1.75,
              p: 1.5,
              borderRadius: 2.5,
              bgcolor: "rgba(46, 125, 50, 0.05)",
              border: "1px solid rgba(46, 125, 50, 0.18)",
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <PhotoCameraRoundedIcon sx={{ fontSize: 18, color: "#2e7d32" }} />
              <Typography sx={{ fontSize: "0.84rem", fontWeight: 800, color: HOME.navyDeep }}>
                Delivery proof photo
              </Typography>
            </Stack>
            {proofPhotos[0]?.recipient_name ? (
              <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
                Received by <strong>{proofPhotos[0].recipient_name}</strong>
              </Typography>
            ) : null}
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              {proofPhotos.map((proof) => {
                const src = mediaHref(proof.proof_url);
                return (
                  <Box
                    key={proof.id}
                    component="a"
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      display: "block",
                      width: { xs: 112, sm: 140 },
                      height: { xs: 112, sm: 140 },
                      borderRadius: 2,
                      overflow: "hidden",
                      border: "1px solid rgba(11, 31, 58, 0.12)",
                      boxShadow: "0 6px 16px rgba(8,22,43,0.12)",
                      bgcolor: "#fff",
                    }}
                  >
                    <Box
                      component="img"
                      src={src}
                      alt="Proof of delivery"
                      sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </Box>
                );
              })}
            </Stack>
          </Stack>
        ) : null}

        {bookingInvoices.length > 0 || disputes.length > 0 ? (
          <Stack
            spacing={0.6}
            sx={{
              mt: 1.75,
              p: 1.5,
              borderRadius: 2,
              bgcolor: HOME.warmWhite,
              border: "1px solid rgba(11, 31, 58, 0.07)",
            }}
          >
            {bookingInvoices.map((inv) => (
              <Stack key={inv.id} direction="row" spacing={1} alignItems="center">
                <ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: HOME.inkSoft }} />
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                  Invoice <strong>{inv.invoice_number}</strong>: {money(inv.total, inv.currency)} incl. VAT{" "}
                  {money(inv.vat_amount, inv.currency)} · eTIMS{" "}
                  {inv.etims_status === "simulated" ? "(test)" : inv.etims_status}
                </Typography>
              </Stack>
            ))}
            {disputes.map((d) => (
              <Stack key={d.id} direction="row" spacing={1} alignItems="center">
                <ReportProblemOutlinedIcon sx={{ fontSize: 16, color: "#b26a00" }} />
                <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted }}>
                  Report: <strong>{DISPUTE_KINDS.find((k) => k.value === d.kind)?.label || d.kind}</strong> ·{" "}
                  {d.status.replace("_", " ")}
                  {d.approved_amount ? ` · approved ${money(d.approved_amount)}` : ""}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ) : null}

        {showActions ? (
          <>
            <Divider sx={{ my: 2, borderColor: "rgba(11, 31, 58, 0.08)" }} />
            <Box
              component={motion.div}
              variants={actionRowVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.4 }}
              sx={{
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                flexWrap: { xs: "nowrap", sm: "wrap" },
                alignItems: { xs: "stretch", sm: "center" },
                gap: { xs: 1.1, sm: 1.25 },
                width: "100%",
              }}
            >
              {showPay ? (
                <DeliveryActionButton
                  tone="primary"
                  fullWidth={isCompact}
                  startIcon={<PaymentsRoundedIcon />}
                  onClick={() => onPay(booking)}
                >
                  {pending ? "Complete payment" : "Pay now"}
                </DeliveryActionButton>
              ) : null}
              {showRate ? (
                <DeliveryActionButton
                  tone="accent"
                  fullWidth={isCompact}
                  startIcon={<StarRoundedIcon />}
                  onClick={() => onRate(booking)}
                >
                  Rate driver
                </DeliveryActionButton>
              ) : null}
              {showDispute ? (
                <DeliveryActionButton
                  tone="danger"
                  fullWidth={isCompact}
                  startIcon={<ReportProblemOutlinedIcon />}
                  onClick={() => onDispute(booking)}
                >
                  Report a problem
                </DeliveryActionButton>
              ) : null}
            </Box>
          </>
        ) : null}
      </Box>
    </Card>
  );
}

function DataCard() {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const exportData = async () => {
    setBusy("export");
    setError("");
    try {
      const data = await api("/api/privacy/me/export?no_cache=true");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "my-lodit-data.json";
      link.click();
      URL.revokeObjectURL(url);
      setNotice("Your data file has been downloaded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const consent = async () => {
    setBusy("consent");
    setError("");
    try {
      await api("/api/privacy/consent", { method: "POST" });
      setNotice("Thanks. Your privacy consent is recorded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const requestDeletion = async () => {
    if (!window.confirm("Ask LODIT to delete your account? Our team will review and contact you before anything is removed.")) return;
    setBusy("delete");
    setError("");
    try {
      await api("/api/privacy/delete-request", { method: "POST" });
      setNotice("Your deletion request was received. Our team will confirm within 30 days.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <Card
      sx={{
        width: "100%",
        borderRadius: 3.5,
        bgcolor: "#fff",
        border: "1px solid rgba(11, 31, 58, 0.09)",
        boxShadow: "0 10px 30px -12px rgba(11, 31, 58, 0.1)",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          px: { xs: 2, sm: 2.5, md: 3 },
          py: 1.75,
          bgcolor: HOME.warmWhite,
          borderBottom: "1px solid rgba(11, 31, 58, 0.07)",
          display: "flex",
          alignItems: "center",
          gap: 1.25,
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            display: "grid",
            placeItems: "center",
            bgcolor: "rgba(11, 31, 58, 0.08)",
            color: HOME.navyDeep,
            flexShrink: 0,
          }}
        >
          <ShieldOutlinedIcon sx={{ fontSize: 20 }} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1rem", lineHeight: 1.2 }}>
            Your data & privacy
          </Typography>
          <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted }}>
            Read how we use your information in the{" "}
            <Box
              component={RouterLink}
              to="/privacy"
              state={{ from: "/customer/deliveries" }}
              sx={{
                color: HOME.gold,
                fontWeight: 700,
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
              }}
            >
              privacy policy
            </Box>
            .
          </Typography>
        </Box>
      </Box>

      <Box sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        {notice ? (
          <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 1.75, borderRadius: 2 }}>
            {notice}
          </Alert>
        ) : null}
        {error ? (
          <Alert severity="error" onClose={() => setError("")} sx={{ mb: 1.75, borderRadius: 2 }}>
            {error}
          </Alert>
        ) : null}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
            gap: 1.25,
            width: "100%",
          }}
        >
          <Button
            fullWidth
            variant="outlined"
            startIcon={<DownloadRoundedIcon />}
            disabled={Boolean(busy)}
            onClick={exportData}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              fontSize: "0.85rem",
              borderRadius: 2.5,
              py: 1.15,
              px: 2,
              color: HOME.navyDeep,
              bgcolor: "rgba(11, 31, 58, 0.04)",
              borderColor: "rgba(11, 31, 58, 0.2)",
              transition: "all 0.2s ease",
              "&:hover": {
                borderColor: HOME.navy,
                bgcolor: "rgba(11, 31, 58, 0.09)",
                transform: "translateY(-1px)",
              },
            }}
          >
            {busy === "export" ? "Preparing…" : "Download my data"}
          </Button>
          <Button
            fullWidth
            variant="outlined"
            startIcon={<CheckCircleOutlineRoundedIcon />}
            disabled={Boolean(busy)}
            onClick={consent}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              fontSize: "0.85rem",
              borderRadius: 2.5,
              py: 1.15,
              px: 2,
              color: "#15803d",
              bgcolor: "rgba(22, 163, 74, 0.07)",
              borderColor: "rgba(22, 163, 74, 0.3)",
              transition: "all 0.2s ease",
              "&:hover": {
                borderColor: "#15803d",
                bgcolor: "rgba(22, 163, 74, 0.14)",
                transform: "translateY(-1px)",
              },
            }}
          >
            I agree to the privacy policy
          </Button>
          <Button
            fullWidth
            color="error"
            variant="outlined"
            startIcon={<DeleteOutlineRoundedIcon />}
            disabled={Boolean(busy)}
            onClick={requestDeletion}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              fontSize: "0.85rem",
              borderRadius: 2.5,
              py: 1.15,
              px: 2,
              bgcolor: "rgba(198, 40, 40, 0.05)",
              borderColor: "rgba(198, 40, 40, 0.32)",
              transition: "all 0.2s ease",
              "&:hover": {
                borderColor: "#c62828",
                bgcolor: "rgba(198, 40, 40, 0.12)",
                transform: "translateY(-1px)",
              },
            }}
          >
            Request account deletion
          </Button>
        </Box>
      </Box>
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
  const [snack, setSnack] = useState({ open: false, message: "" });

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
        minHeight: "100%",
        bgcolor: HOME.warmWhite,
        boxSizing: "border-box",
        fontFamily: HOME.fontBody,
        pb: { xs: 2, sm: 2.5, md: 3 },
      }}
    >
      {/* Full-bleed hero — flush under the navbar, same as Book a move */}
      <Box
        sx={{
          width: "100%",
          borderRadius: 0,
          px: { xs: 2.5, sm: 4, md: 6, lg: 8 },
          pt: { xs: 3.5, md: 4.5 },
          pb: { xs: 3, md: 3.5 },
          mb: 2.5,
          color: "#fff",
          background: `${HOME.heroBackgroundAccent}, ${HOME.navyGradient}`,
          boxShadow: "0 16px 36px -14px rgba(6, 20, 40, 0.35)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          alignItems={{ xs: "flex-start", sm: "center" }}
          justifyContent="space-between"
          spacing={2}
        >
          <Stack direction="row" spacing={1.75} alignItems="center">
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: 2.5,
                display: "grid",
                placeItems: "center",
                bgcolor: "rgba(241, 90, 34, 0.18)",
                border: "1px solid rgba(241, 90, 34, 0.38)",
                color: HOME.goldMuted,
                flexShrink: 0,
              }}
            >
              <LocalShippingRoundedIcon sx={{ fontSize: 26 }} />
            </Box>
            <Box>
              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 900,
                  color: "#fff",
                  fontSize: { xs: "1.35rem", sm: "1.6rem" },
                  letterSpacing: "-0.02em",
                  lineHeight: 1.15,
                }}
              >
                My deliveries
              </Typography>
              <Typography sx={{ color: "rgba(255,255,255,0.78)", fontSize: "0.9rem", mt: 0.35 }}>
                Pay, track, rate and report problems without leaving LODIT.
              </Typography>
            </Box>
          </Stack>

          {!loading ? (
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Chip
                size="small"
                label={`${bookings.length} ${bookings.length === 1 ? "delivery" : "deliveries"}`}
                sx={{
                  bgcolor: "rgba(255,255,255,0.12)",
                  color: "#fff",
                  fontWeight: 700,
                  border: "1px solid rgba(255,255,255,0.2)",
                }}
              />
            </Stack>
          ) : null}
        </Stack>
      </Box>

      <Box sx={{ px: { xs: 1.5, sm: 2.5, md: 3.5 }, width: "100%", boxSizing: "border-box" }}>
        {error ? (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
            {error}
          </Alert>
        ) : null}

        {loading ? (
          <Stack spacing={2.25} sx={{ width: "100%" }}>
            {[0, 1, 2].map((i) => (
              <Card
                key={i}
                elevation={0}
                sx={{
                  width: "100%",
                  p: { xs: 2, sm: 2.5 },
                  borderRadius: 3.5,
                  border: "1px solid rgba(11, 31, 58, 0.08)",
                  bgcolor: "#fff",
                }}
              >
                <Stack spacing={1.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Skeleton variant="text" width={160} height={28} />
                    <Skeleton variant="rounded" width={72} height={24} sx={{ borderRadius: 999 }} />
                  </Stack>
                  <Skeleton variant="text" width="80%" height={20} />
                  <Skeleton variant="text" width="65%" height={20} />
                  <Stack direction="row" spacing={1} sx={{ pt: 0.5 }}>
                    <Skeleton variant="rounded" width={88} height={34} sx={{ borderRadius: 2 }} />
                    <Skeleton variant="rounded" width={88} height={34} sx={{ borderRadius: 2 }} />
                    <Skeleton variant="rounded" width={100} height={34} sx={{ borderRadius: 2 }} />
                  </Stack>
                </Stack>
              </Card>
            ))}
          </Stack>
        ) : bookings.length === 0 ? (
          <Card
            sx={{
              width: "100%",
              p: { xs: 3.5, sm: 5 },
              borderRadius: 3.5,
              bgcolor: "#fff",
              border: "1px dashed rgba(11, 31, 58, 0.2)",
              boxShadow: "none",
              textAlign: "center",
            }}
          >
            <LocalShippingRoundedIcon sx={{ fontSize: 40, color: HOME.inkSoft, mb: 1 }} />
            <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "1.05rem" }}>
              No deliveries yet
            </Typography>
            <Typography sx={{ color: HOME.inkMuted, fontSize: "0.9rem", mt: 0.5 }}>
              Book a move to track it, pay securely, and manage everything right here.
            </Typography>
          </Card>
        ) : (
          <Stack spacing={2.25} sx={{ width: "100%" }}>
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                trackingItem={trackingByBooking.get(booking.id)}
                invoices={invoices}
                onPay={setPayFor}
                onRate={setRateFor}
                onDispute={setDisputeFor}
              />
            ))}
          </Stack>
        )}

        <Box sx={{ mt: 2.5, width: "100%" }}>
          <DataCard />
        </Box>
      </Box>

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
          onSuccess={(label) =>
            setSnack({
              open: true,
              message: `Report submitted (${label}). We’ll follow up soon.`,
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
          severity="success"
          variant="filled"
          icon={<CheckCircleOutlineRoundedIcon fontSize="inherit" />}
          sx={{
            width: "100%",
            borderRadius: 2.5,
            fontWeight: 700,
            bgcolor: HOME.navyDeep,
            color: "#fff",
            "& .MuiAlert-icon": { color: HOME.gold },
          }}
        >
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
