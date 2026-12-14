import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import { HOME } from "../Home/homeShared";
import { sessionAuthHeaders } from "../../auth/sessionAuth";

// Which actions a driver can take from each delivery status (mirrors policy.js DELIVERY_ACTIONS).
const ACTIONS_BY_STATUS = {
  assigned: [{ action: "pickup", label: "Picked up" }],
  picked_up: [
    { action: "transit", label: "On the way" },
    { action: "deliver", label: "Delivered", opensDialog: true },
  ],
  in_transit: [{ action: "deliver", label: "Delivered", opensDialog: true }],
};
const FAILABLE = ["assigned", "picked_up", "in_transit"];

export const DELIVERY_STATUS_LABEL = {
  assigned: "Assigned",
  picked_up: "Picked up",
  in_transit: "In transit",
  delivered: "Delivered",
  failed: "Failed",
};

async function postDeliveryAction(deliveryId, action, fields = {}) {
  // Always multipart: the API parses the optional photo with multer.
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value instanceof Blob) form.append(key, value);
    else if (value != null && value !== "") form.append(key, String(value));
  });
  const res = await fetch(`/api/deliveries/${deliveryId}/${action}`, {
    method: "POST",
    headers: sessionAuthHeaders({ json: false }),
    body: form,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    const error = new Error(body.message || "Could not update the delivery");
    error.code = body.code;
    throw error;
  }
  return body.data;
}

function DeliveryDialog({ open, mode, deliveryId, onClose, onDone }) {
  const isFail = mode === "fail";
  const [recipientName, setRecipientName] = useState("");
  const [otp, setOtp] = useState("");
  const [reason, setReason] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const reset = () => {
    setRecipientName("");
    setOtp("");
    setReason("");
    setPhoto(null);
    setError("");
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const submit = async () => {
    setError("");
    if (isFail) {
      if (reason.trim().length < 5) {
        setError("Explain why the delivery could not be completed (at least 5 characters).");
        return;
      }
    } else {
      if (!/^\d{6}$/.test(otp.trim())) {
        setError("Enter the 6-digit code shown on the customer's My deliveries page.");
        return;
      }
      if (!recipientName.trim()) {
        setError("Enter the name of the person who received the goods.");
        return;
      }
    }
    setBusy(true);
    try {
      const result = await postDeliveryAction(
        deliveryId,
        isFail ? "fail" : "deliver",
        isFail
          ? { reason: reason.trim() }
          : { otp: otp.trim(), recipient_name: recipientName.trim(), photo }
      );
      if (!isFail && result?.payout?.status === "failed") {
        setError(
          result.payout.error ||
            "Delivery saved, but payout failed. Check Earnings / bank details."
        );
        onDone?.(result);
        return;
      }
      reset();
      onDone?.(result);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="xs"
      PaperProps={{
        sx: {
          borderRadius: 3.5,
          overflow: "hidden",
          boxShadow: HOME.shadowLg,
        },
      }}
    >
      {/* Colored header */}
      <Box
        sx={{
          px: 2.5,
          py: 2,
          background: isFail
            ? "linear-gradient(135deg, #991b1b 0%, #c62828 100%)"
            : HOME.navyGradient,
          color: "#fff",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              bgcolor: "rgba(255,255,255,0.14)",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            {isFail ? (
              <ReportProblemOutlinedIcon fontSize="small" />
            ) : (
              <CheckCircleOutlineRoundedIcon fontSize="small" />
            )}
          </Box>
          <Box>
            <Typography sx={{ fontFamily: HOME.fontDisplay, fontWeight: 800, fontSize: "1.08rem", lineHeight: 1.2 }}>
              {isFail ? "Could not deliver" : "Confirm delivery"}
            </Typography>
            <Typography sx={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.78)", mt: 0.25 }}>
              {isFail
                ? "Record why this handover could not be completed."
                : "Get the 6-digit code from the customer's My deliveries page."}
            </Typography>
          </Box>
        </Stack>
        <IconButton
          size="small"
          onClick={close}
          disabled={busy}
          sx={{ color: "rgba(255,255,255,0.8)", "&:hover": { bgcolor: "rgba(255,255,255,0.12)" } }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ px: 2.5, py: 2.5 }}>
        <Stack spacing={2}>
          {error ? (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              {error}
            </Alert>
          ) : null}

          {isFail ? (
            <TextField
              label="Reason"
              placeholder="e.g. Receiver not reachable, goods damaged"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={3}
              fullWidth
              disabled={busy}
            />
          ) : (
            <>
              <Box>
                <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: HOME.navyDeep, mb: 0.75 }}>
                  Receiver 6-digit code
                </Typography>
                <TextField
                  placeholder="0 0 0 0 0 0"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputProps={{
                    inputMode: "numeric",
                    maxLength: 6,
                    style: {
                      textAlign: "center",
                      letterSpacing: "0.45em",
                      fontSize: "1.3rem",
                      fontWeight: 800,
                      paddingTop: 12,
                      paddingBottom: 12,
                    },
                  }}
                  fullWidth
                  disabled={busy}
                />
              </Box>

              <TextField
                label="Received by (full name)"
                placeholder="e.g. Carl Mart"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                fullWidth
                disabled={busy}
              />

              {/* Proof photo upload + live preview */}
              <Box>
                <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: HOME.navyDeep, mb: 0.75 }}>
                  Proof of delivery photo (optional)
                </Typography>

                {photoPreview ? (
                  <Box
                    sx={{
                      position: "relative",
                      borderRadius: 2.5,
                      overflow: "hidden",
                      border: `1px solid ${HOME.border}`,
                      bgcolor: HOME.sky,
                    }}
                  >
                    <Box
                      component="img"
                      src={photoPreview}
                      alt="Proof of delivery preview"
                      sx={{
                        width: "100%",
                        maxHeight: 200,
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      spacing={1}
                      sx={{ px: 1.5, py: 1, bgcolor: "#fff", borderTop: `1px solid ${HOME.border}` }}
                    >
                      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, fontWeight: 600 }} noWrap>
                        {photo?.name}
                      </Typography>
                      <Stack direction="row" spacing={0.5} flexShrink={0}>
                        <Button
                          component="label"
                          size="small"
                          disabled={busy}
                          sx={{ textTransform: "none", fontWeight: 700, minWidth: 0 }}
                        >
                          Change
                          <input
                            hidden
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                          />
                        </Button>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={busy}
                          onClick={() => setPhoto(null)}
                          aria-label="Remove photo"
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    </Stack>
                  </Box>
                ) : (
                  <Button
                    component="label"
                    variant="outlined"
                    fullWidth
                    disabled={busy}
                    startIcon={<PhotoCameraRoundedIcon />}
                    sx={{
                      py: 1.75,
                      borderRadius: 2.5,
                      borderStyle: "dashed",
                      borderColor: HOME.border,
                      color: HOME.navyDeep,
                      bgcolor: HOME.warmWhite,
                      textTransform: "none",
                      fontWeight: 700,
                      "&:hover": { borderColor: HOME.navyDeep, bgcolor: HOME.sky },
                    }}
                  >
                    Take or upload proof photo
                    <input
                      hidden
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                    />
                  </Button>
                )}
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.75, bgcolor: HOME.warmWhite, borderTop: `1px solid ${HOME.border}` }}>
        <Button onClick={close} disabled={busy} sx={{ textTransform: "none", fontWeight: 700, color: HOME.inkMuted }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={busy}
          color={isFail ? "error" : "primary"}
          sx={{
            textTransform: "none",
            fontWeight: 800,
            borderRadius: 2,
            px: 2.5,
            bgcolor: isFail ? undefined : HOME.navyDeep,
            "&:hover": isFail ? undefined : { bgcolor: HOME.green },
          }}
        >
          {busy ? "Saving…" : isFail ? "Mark as failed" : "Confirm delivered"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Status actions for one active job. `job` comes from GET /api/jobs/driver
 * (delivery_id, delivery_status). `onChanged` lets the parent refresh its list.
 */
export default function DeliveryActions({ job, onChanged }) {
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null); // "deliver" | "fail"

  if (!job?.delivery_id) return null;
  const status = job.delivery_status || "assigned";
  const quick = ACTIONS_BY_STATUS[status] || [];
  const canFail = FAILABLE.includes(status);
  const paymentPaid = job.payment_status === "paid";
  const awaitingPayment = status === "assigned" && job.payment_status === "unpaid";

  const run = async (action) => {
    setError("");
    setBusyAction(action);
    try {
      const result = await postDeliveryAction(job.delivery_id, action);
      if (action === "deliver" && result?.payout?.status === "failed") {
        setError(
          result.payout.error ||
            "Delivery saved, but payout failed. Check Earnings / bank details."
        );
      } else if (action === "deliver" && result?.payout?.status === "paid") {
        setError("");
      }
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction("");
    }
  };

  if (!quick.length && !canFail) {
    return (
      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
        {DELIVERY_STATUS_LABEL[status] || status}
      </Typography>
    );
  }

  return (
    <Box>
      <Typography sx={{ fontSize: "0.74rem", color: HOME.inkMuted, mb: 0.75 }}>
        Status: {DELIVERY_STATUS_LABEL[status] || status}
        {paymentPaid ? " · Paid" : status === "assigned" ? " · Awaiting payment" : ""}
      </Typography>
      {awaitingPayment ? (
        <Alert severity="info" sx={{ mb: 1, py: 0, fontSize: "0.8rem" }}>
          Customer payment required before pickup. You’ll be notified when it’s paid.
        </Alert>
      ) : null}
      {error ? (
        <Alert severity="warning" sx={{ mb: 1, py: 0, fontSize: "0.8rem" }}>
          {error}
        </Alert>
      ) : null}
      <Stack
        direction="row"
        spacing={{ xs: 0.75, md: 1 }}
        useFlexGap
        sx={{
          flexWrap: { xs: "wrap", md: "nowrap" },
          alignItems: "stretch",
        }}
      >
        {quick.map((item) => {
          const blockPickup = item.action === "pickup" && awaitingPayment;
          return (
          <Button
            key={item.action}
            size="small"
            variant="contained"
            disabled={Boolean(busyAction) || blockPickup}
            onClick={() => (item.opensDialog ? setDialog(item.action) : run(item.action))}
            sx={{
              textTransform: "none",
              fontWeight: 800,
              bgcolor: HOME.navyDeep,
              flex: { xs: "1 1 auto", md: "1 1 0" },
              minWidth: 0,
              px: { xs: 1.25, md: 1 },
              whiteSpace: "nowrap",
              "&:hover": { bgcolor: HOME.green },
            }}
          >
            {busyAction === item.action ? "Saving…" : item.label}
          </Button>
          );
        })}
        {canFail ? (
          <Button
            size="small"
            variant="outlined"
            color="error"
            disabled={Boolean(busyAction)}
            onClick={() => setDialog("fail")}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              flex: { xs: "1 1 auto", md: "1 1 0" },
              minWidth: 0,
              px: { xs: 1.25, md: 1 },
              whiteSpace: "nowrap",
            }}
          >
            Could not deliver
          </Button>
        ) : null}
      </Stack>
      <DeliveryDialog
        open={dialog !== null}
        mode={dialog}
        deliveryId={job.delivery_id}
        onClose={() => setDialog(null)}
        onDone={() => onChanged?.()}
      />
    </Box>
  );
}
