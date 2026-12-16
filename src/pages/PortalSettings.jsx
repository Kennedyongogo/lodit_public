import React, { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import Swal from "sweetalert2";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  LinearProgress,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EmailRoundedIcon from "@mui/icons-material/EmailRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import SecurityRoundedIcon from "@mui/icons-material/SecurityRounded";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import { HOME } from "../components/Home/homeShared";
import {
  getUser,
  hasSession,
  sessionAuthHeaders,
  updateStoredUser,
} from "../auth/sessionAuth";
import { sessionLogout } from "../utils/sessionLogout";
import { disconnectRealtime } from "../hooks/realtimeSocket";

async function privacyApi(path, { method = "GET", body } = {}) {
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

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.07, duration: 0.42, ease: [0.22, 1, 0.36, 1] },
  }),
};

function initialsFromName(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "U";
  return parts
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function PasswordCriterion({ met, label }) {
  return (
    <Chip
      size="small"
      icon={
        met ? (
          <CheckRoundedIcon sx={{ fontSize: "14px !important" }} />
        ) : (
          <CloseRoundedIcon sx={{ fontSize: "14px !important" }} />
        )
      }
      label={label}
      sx={{
        fontFamily: HOME.fontBody,
        fontSize: "0.7rem",
        fontWeight: 650,
        height: 26,
        bgcolor: met ? "rgba(21,128,61,0.1)" : "rgba(11,31,58,0.04)",
        color: met ? "#15803d" : HOME.inkSoft,
        border: `1px solid ${met ? "rgba(21,128,61,0.22)" : "rgba(11,31,58,0.08)"}`,
        "& .MuiChip-icon": { color: "inherit", ml: 0.5 },
      }}
    />
  );
}

function SettingsSection({ icon, title, subtitle, children, footer, delay = 0 }) {
  return (
    <Box
      component={motion.div}
      variants={fadeUp}
      custom={delay}
      initial="hidden"
      animate="visible"
      sx={{
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        borderRadius: "14px",
        bgcolor: "#fff",
        border: `1px solid ${HOME.border}`,
        boxShadow: "0 14px 36px -18px rgba(11,31,58,0.14)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Box
        sx={{
          px: { xs: 2, sm: 2.25 },
          py: { xs: 1.5, sm: 1.65 },
          borderBottom: `1px solid ${HOME.border}`,
          background: `linear-gradient(135deg, ${HOME.warmWhite} 0%, #fff 100%)`,
        }}
      >
        <Stack direction="row" spacing={1.35} alignItems="center">
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: "12px",
              display: "grid",
              placeItems: "center",
              background: HOME.goldGradient,
              color: "#fff",
              boxShadow: "0 6px 16px rgba(241,90,34,0.28)",
              flexShrink: 0,
              "& .MuiSvgIcon-root": { fontSize: "1.2rem" },
            }}
          >
            {icon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 800,
                fontSize: { xs: "1.02rem", sm: "1.1rem" },
                color: HOME.navyDeep,
                letterSpacing: "-0.02em",
                lineHeight: 1.2,
              }}
            >
              {title}
            </Typography>
            {subtitle ? (
              <Typography
                sx={{
                  fontSize: "0.78rem",
                  color: HOME.inkMuted,
                  mt: 0.2,
                  lineHeight: 1.35,
                }}
              >
                {subtitle}
              </Typography>
            ) : null}
          </Box>
        </Stack>
      </Box>
      <Box sx={{ p: { xs: 2, sm: 2.25 } }}>{children}</Box>
      {footer ? (
        <Box
          sx={{
            px: { xs: 2, sm: 2.25 },
            py: 1.35,
            borderTop: `1px solid ${HOME.border}`,
            bgcolor: HOME.warmWhite,
            display: "flex",
            justifyContent: { xs: "stretch", sm: "flex-end" },
          }}
        >
          {footer}
        </Box>
      ) : null}
    </Box>
  );
}

function PrivacyAction({
  icon,
  title,
  description,
  actionLabel,
  onClick,
  busy,
  tone = "default",
  disabled,
}) {
  const tones = {
    default: {
      iconBg: "rgba(11,31,58,0.07)",
      iconColor: HOME.navyDeep,
      btnColor: HOME.navyDeep,
      btnBorder: "rgba(11,31,58,0.22)",
      btnBg: "#fff",
      btnHover: "rgba(11,31,58,0.05)",
    },
    success: {
      iconBg: "rgba(22,163,74,0.1)",
      iconColor: "#15803d",
      btnColor: "#15803d",
      btnBorder: "rgba(22,163,74,0.35)",
      btnBg: "rgba(22,163,74,0.06)",
      btnHover: "rgba(22,163,74,0.12)",
    },
    danger: {
      iconBg: "rgba(198,40,40,0.08)",
      iconColor: "#c62828",
      btnColor: "#c62828",
      btnBorder: "rgba(198,40,40,0.35)",
      btnBg: "rgba(198,40,40,0.05)",
      btnHover: "rgba(198,40,40,0.1)",
    },
  };
  const t = tones[tone] || tones.default;

  return (
    <Box
      sx={{
        p: { xs: 1.5, sm: 1.65 },
        borderRadius: "14px",
        border: `1px solid ${HOME.border}`,
        bgcolor: HOME.warmWhite,
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        alignItems: { xs: "stretch", sm: "center" },
        gap: 1.35,
        transition: "border-color 0.2s ease, box-shadow 0.2s ease",
        "&:hover": {
          borderColor: "rgba(11,31,58,0.16)",
          boxShadow: "0 8px 20px -14px rgba(11,31,58,0.2)",
        },
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ flex: 1, minWidth: 0 }}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: "11px",
            display: "grid",
            placeItems: "center",
            bgcolor: t.iconBg,
            color: t.iconColor,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: "0.9rem",
              color: HOME.navyDeep,
              letterSpacing: "-0.01em",
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, mt: 0.25, lineHeight: 1.45 }}>
            {description}
          </Typography>
        </Box>
      </Stack>
      <Button
        variant="outlined"
        size="small"
        disabled={disabled}
        onClick={onClick}
        sx={{
          alignSelf: { xs: "stretch", sm: "center" },
          flexShrink: 0,
          textTransform: "none",
          fontWeight: 750,
          fontSize: "0.82rem",
          borderRadius: "10px",
          px: 1.75,
          py: 0.85,
          minWidth: { sm: 148 },
          color: t.btnColor,
          borderColor: t.btnBorder,
          bgcolor: t.btnBg,
          "&:hover": {
            borderColor: t.btnColor,
            bgcolor: t.btnHover,
          },
        }}
      >
        {busy ? "Working…" : actionLabel}
      </Button>
    </Box>
  );
}

function PrivacyDataCard({ privacyFrom, delay = 3 }) {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const exportData = async () => {
    setBusy("export");
    setError("");
    try {
      const data = await privacyApi("/api/privacy/me/export?no_cache=true");
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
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
      await privacyApi("/api/privacy/consent", { method: "POST" });
      setNotice("Thanks. Your privacy consent is recorded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const requestDeletion = async () => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Request account deletion?",
      text: "Our team will review and contact you before anything is removed.",
      showCancelButton: true,
      confirmButtonText: "Send request",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#c62828",
      cancelButtonColor: HOME.navyDeep,
    });
    if (!result.isConfirmed) return;

    setBusy("delete");
    setError("");
    try {
      await privacyApi("/api/privacy/delete-request", { method: "POST" });
      setNotice(
        "Your deletion request was received. Our team will confirm within 30 days."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <SettingsSection
      delay={delay}
      icon={<ShieldOutlinedIcon />}
      title="Your data & privacy"
      subtitle="Export your information, record consent, or request deletion."
    >
      <Stack spacing={1.35}>
        <Box
          sx={{
            px: 1.5,
            py: 1.25,
            borderRadius: "12px",
            bgcolor: "rgba(241,90,34,0.06)",
            border: "1px solid rgba(241,90,34,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.25,
            flexWrap: "wrap",
          }}
        >
          <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, lineHeight: 1.45, flex: 1 }}>
            Read how we use your information in the privacy policy.
          </Typography>
          <Button
            component={RouterLink}
            to="/privacy"
            state={{ from: privacyFrom }}
            size="small"
            endIcon={<OpenInNewRoundedIcon sx={{ fontSize: "16px !important" }} />}
            sx={{
              textTransform: "none",
              fontWeight: 750,
              color: HOME.gold,
              borderRadius: "10px",
              px: 1.25,
              "&:hover": { bgcolor: "rgba(241,90,34,0.1)" },
            }}
          >
            Privacy policy
          </Button>
        </Box>

        {error ? (
          <Alert severity="error" onClose={() => setError("")} sx={{ borderRadius: "12px" }}>
            {error}
          </Alert>
        ) : null}

        <PrivacyAction
          icon={<DownloadRoundedIcon sx={{ fontSize: 20 }} />}
          title="Download my data"
          description="Get a JSON copy of the account data LODIT holds about you."
          actionLabel={busy === "export" ? "Preparing…" : "Download"}
          onClick={exportData}
          busy={busy === "export"}
          disabled={Boolean(busy)}
        />
        <PrivacyAction
          icon={<CheckCircleOutlineRoundedIcon sx={{ fontSize: 20 }} />}
          title="Privacy consent"
          description="Confirm that you agree to our privacy policy."
          actionLabel={busy === "consent" ? "Saving…" : "I agree"}
          onClick={consent}
          busy={busy === "consent"}
          disabled={Boolean(busy)}
          tone="success"
        />
        <PrivacyAction
          icon={<DeleteOutlineRoundedIcon sx={{ fontSize: 20 }} />}
          title="Delete my account"
          description="Ask our team to remove your account. We’ll confirm before anything is deleted."
          actionLabel={busy === "delete" ? "Sending…" : "Request deletion"}
          onClick={requestDeletion}
          busy={busy === "delete"}
          disabled={Boolean(busy)}
          tone="danger"
        />
      </Stack>

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3500}
        onClose={(_, reason) => {
          if (reason === "clickaway") return;
          setNotice("");
        }}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        message={notice}
        ContentProps={{
          sx: {
            bgcolor: HOME.navyDeep,
            color: "#fff",
            fontFamily: HOME.fontBody,
            fontWeight: 650,
            fontSize: "0.88rem",
            borderRadius: "12px",
            boxShadow: "0 12px 28px rgba(7,20,38,0.28)",
          },
        }}
      />
    </SettingsSection>
  );
}

/**
 * Customer: profile (photo, name, email, phone) + password.
 * Driver: password only.
 */
export default function PortalSettings() {
  const navigate = useNavigate();
  const sessionUser = getUser();
  const isCustomer = sessionUser?.role === "customer";

  const [form, setForm] = useState({
    full_name: sessionUser?.full_name || "",
    email: sessionUser?.email || "",
    phone: sessionUser?.phone || "",
  });
  const [profileFile, setProfileFile] = useState(null);
  const [profilePreview, setProfilePreview] = useState(
    sessionUser?.profile_image_url || ""
  );
  const [profileBusy, setProfileBusy] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPasswords, setShowPasswords] = useState({
    oldPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  useEffect(() => {
    if (!hasSession() || !sessionUser) {
      navigate("/login", { replace: true });
      return;
    }
    if (sessionUser.role !== "customer" && sessionUser.role !== "driver") {
      navigate("/", { replace: true });
    }
  }, [navigate, sessionUser]);

  useEffect(() => {
    if (!isCustomer) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/users/me", {
          headers: sessionAuthHeaders({ json: false }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled || !res.ok || !data.success || !data.data) return;
        const me = data.data;
        setForm({
          full_name: me.full_name || "",
          email: me.email || "",
          phone: me.phone || "",
        });
        if (!profileFile) {
          setProfilePreview(me.profile_image_url || "");
        }
        updateStoredUser({ ...sessionUser, ...me });
        window.dispatchEvent(new Event("lodit-auth-user"));
      } catch {
        /* keep cached session user */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCustomer]);

  useEffect(() => {
    return () => {
      if (profilePreview?.startsWith("blob:")) {
        URL.revokeObjectURL(profilePreview);
      }
    };
  }, [profilePreview]);

  const passwordCriteria = useMemo(
    () => ({
      length: newPassword.length >= 8,
      uppercase: /[A-Z]/.test(newPassword),
      lowercase: /[a-z]/.test(newPassword),
      digit: /\d/.test(newPassword),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(newPassword),
    }),
    [newPassword]
  );

  const passwordStrength = useMemo(() => {
    const met = Object.values(passwordCriteria).filter(Boolean).length;
    return Math.round((met / 5) * 100);
  }, [passwordCriteria]);

  const togglePasswordVisibility = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const publishUser = (next) => {
    updateStoredUser(next);
    window.dispatchEvent(new Event("lodit-auth-user"));
  };

  const logoutAndRedirect = async () => {
    disconnectRealtime();
    await sessionLogout();
    navigate("/login", { replace: true });
  };

  const handleProfilePhotoPick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (profilePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(profilePreview);
    }
    setProfileFile(file);
    setProfilePreview(URL.createObjectURL(file));
  };

  const handleProfileUpdate = async () => {
    if (!form.full_name.trim() || !form.email.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Missing fields",
        text: "Full name and email are required.",
        confirmButtonColor: HOME.navyDeep,
      });
      return;
    }

    setProfileBusy(true);
    try {
      let nextUser = { ...(sessionUser || {}) };
      let uploadedPhoto = false;

      if (profileFile) {
        const avatarBody = new FormData();
        avatarBody.append("avatar", profileFile);
        const avatarRes = await fetch("/api/users/me/avatar", {
          method: "POST",
          headers: sessionAuthHeaders({ json: false }),
          body: avatarBody,
        });
        const avatarData = await avatarRes.json().catch(() => ({}));
        if (!avatarRes.ok || !avatarData.success) {
          throw new Error(avatarData.message || "Could not upload profile photo");
        }
        if (avatarData.data?.profile_image_url) {
          nextUser = {
            ...nextUser,
            profile_image_url: avatarData.data.profile_image_url,
          };
          uploadedPhoto = true;
          publishUser(nextUser);
          setProfilePreview(avatarData.data.profile_image_url);
          setProfileFile(null);
        }
      }

      const res = await fetch("/api/users/me", {
        method: "PUT",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          phone: form.phone?.trim() || "",
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success && data.data) {
        publishUser({
          ...nextUser,
          ...data.data,
          profile_image_url:
            data.data.profile_image_url || nextUser.profile_image_url || null,
        });
        setForm({
          full_name: data.data.full_name || form.full_name,
          email: data.data.email || form.email,
          phone: data.data.phone || "",
        });
        Swal.fire({
          icon: "success",
          title: "Profile saved",
          text: "Your profile has been updated successfully.",
          confirmButtonColor: HOME.navyDeep,
          timer: 1600,
          showConfirmButton: false,
        });
      } else if (uploadedPhoto) {
        Swal.fire({
          icon: "success",
          title: "Photo updated",
          text:
            data.message ||
            "Profile photo saved. Other profile fields could not be updated yet.",
          confirmButtonColor: HOME.navyDeep,
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Update failed",
          text: data.message || "Failed to update profile.",
          confirmButtonColor: HOME.navyDeep,
        });
      }
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Update failed",
        text: error.message || "Failed to update profile. Please try again.",
        confirmButtonColor: HOME.navyDeep,
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePasswordUpdate = async (event) => {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      Swal.fire({
        icon: "error",
        title: "Passwords do not match",
        text: "Make sure your new password and confirmation are identical.",
        confirmButtonColor: HOME.navyDeep,
      });
      return;
    }

    if (!Object.values(passwordCriteria).every(Boolean)) {
      Swal.fire({
        icon: "error",
        title: "Weak password",
        text: "Enter a strong password matching all requirements.",
        confirmButtonColor: HOME.navyDeep,
      });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/users/me/password", {
        method: "PUT",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({
          current_password: oldPassword,
          new_password: newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        await Swal.fire({
          icon: "success",
          title: "Password updated",
          html: "Your password has been changed.<br/><br/>You will be signed out — sign in again with your <strong>new password</strong>.",
          confirmButtonColor: HOME.navyDeep,
          timer: 4000,
          timerProgressBar: true,
          allowOutsideClick: false,
        });
        await logoutAndRedirect();
      } else {
        Swal.fire({
          icon: "error",
          title: "Update failed",
          text: data.message || "Could not update password.",
          confirmButtonColor: HOME.navyDeep,
        });
      }
    } catch {
      Swal.fire({
        icon: "error",
        title: "Update failed",
        text: "Something went wrong. Please try again.",
        confirmButtonColor: HOME.navyDeep,
      });
    } finally {
      setBusy(false);
    }
  };

  const fieldSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: "12px",
      bgcolor: "#fff",
      fontFamily: HOME.fontBody,
      transition: "box-shadow 0.2s ease, border-color 0.2s ease",
      "& fieldset": { borderColor: "rgba(11,31,58,0.12)" },
      "&:hover fieldset": { borderColor: "rgba(11,31,58,0.28)" },
      "&.Mui-focused": {
        boxShadow: "0 0 0 3px rgba(241,90,34,0.14)",
        "& fieldset": { borderColor: HOME.gold, borderWidth: 1.5 },
      },
    },
    "& .MuiInputLabel-root": {
      fontFamily: HOME.fontBody,
      "&.Mui-focused": { color: HOME.navyDeep },
    },
  };

  const primaryBtnSx = {
    width: { xs: "100%", sm: "auto" },
    textTransform: "none",
    fontWeight: 800,
    borderRadius: "12px",
    px: 2.75,
    py: 1.05,
    bgcolor: HOME.navyDeep,
    boxShadow: "0 10px 22px rgba(7,20,38,0.2)",
    "&:hover": { bgcolor: HOME.navy, boxShadow: "0 12px 26px rgba(7,20,38,0.26)" },
    "&.Mui-disabled": { bgcolor: "rgba(11,31,58,0.35)", color: "#fff" },
  };

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        minHeight: "100%",
        mx: 0,
        overflowX: "hidden",
        boxSizing: "border-box",
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        background: `
          radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.1) 0%, transparent 55%),
          radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.08) 0%, transparent 50%),
          linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
        `,
      }}
    >
      <Box
        component={motion.div}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        sx={{
          width: "100%",
          px: { xs: 2.25, sm: 3.5, md: 5 },
          pt: { xs: 2.75, md: 3.5 },
          pb: { xs: 2.5, md: 3 },
          color: "#fff",
          background: `${HOME.heroBackgroundAccent}, ${HOME.navyGradient}`,
          boxShadow: "0 16px 36px -14px rgba(6, 20, 40, 0.32)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Stack
          direction="row"
          spacing={1.75}
          alignItems="center"
          sx={{ position: "relative", zIndex: 1 }}
        >
          {isCustomer ? (
            <Avatar
              src={profilePreview || undefined}
              alt={form.full_name || "Profile"}
              sx={{
                width: 56,
                height: 56,
                bgcolor: "rgba(255,255,255,0.14)",
                border: "2px solid rgba(255,255,255,0.28)",
                fontFamily: HOME.fontDisplay,
                fontWeight: 800,
                fontSize: "1.1rem",
              }}
            >
              {initialsFromName(form.full_name || sessionUser?.full_name)}
            </Avatar>
          ) : (
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: "14px",
                display: "grid",
                placeItems: "center",
                bgcolor: "rgba(241,90,34,0.18)",
                border: "1px solid rgba(241,90,34,0.35)",
                color: HOME.goldMuted,
                flexShrink: 0,
              }}
            >
              <SecurityRoundedIcon sx={{ fontSize: 26 }} />
            </Box>
          )}
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 900,
                fontSize: { xs: "1.35rem", sm: "1.55rem" },
                letterSpacing: "-0.025em",
                lineHeight: 1.15,
              }}
            >
              Settings
            </Typography>
            <Typography
              sx={{
                color: "rgba(255,255,255,0.78)",
                fontSize: "0.9rem",
                mt: 0.35,
                maxWidth: 420,
                lineHeight: 1.4,
              }}
            >
              {isCustomer
                ? "Manage your profile, password, and privacy preferences."
                : "Update your password and manage privacy preferences."}
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Stack
        spacing={{ xs: 1.25, sm: 1.5 }}
        sx={{
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          mx: 0,
          boxSizing: "border-box",
          p: { xs: 1.25, sm: 1.5, md: 2 },
          pb: { xs: 2.5, sm: 3, md: 3.5 },
        }}
      >
        {isCustomer ? (
          <SettingsSection
            delay={1}
            icon={<PersonRoundedIcon />}
            title="Profile"
            subtitle="Photo, name, and contact details"
            footer={
              <Button
                variant="contained"
                onClick={handleProfileUpdate}
                disabled={profileBusy}
                startIcon={
                  profileBusy ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <SaveRoundedIcon />
                  )
                }
                sx={primaryBtnSx}
              >
                {profileBusy ? "Saving…" : "Save profile"}
              </Button>
            }
          >
            <Stack spacing={2}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                alignItems={{ xs: "center", sm: "center" }}
              >
                <Box sx={{ position: "relative", flexShrink: 0 }}>
                  <Avatar
                    src={profilePreview || undefined}
                    alt={form.full_name || "Profile"}
                    sx={{
                      width: 88,
                      height: 88,
                      bgcolor: HOME.navyDeep,
                      fontFamily: HOME.fontDisplay,
                      fontWeight: 800,
                      fontSize: "1.5rem",
                      border: "3px solid #fff",
                      boxShadow: "0 10px 24px rgba(11,31,58,0.18)",
                    }}
                  >
                    {initialsFromName(form.full_name)}
                  </Avatar>
                  <Tooltip title={profilePreview ? "Change photo" : "Upload photo"}>
                    <IconButton
                      component="label"
                      size="small"
                      sx={{
                        position: "absolute",
                        right: -2,
                        bottom: -2,
                        bgcolor: HOME.gold,
                        color: "#fff",
                        border: "2px solid #fff",
                        boxShadow: "0 6px 14px rgba(241,90,34,0.35)",
                        "&:hover": { bgcolor: HOME.goldMuted },
                      }}
                    >
                      <PhotoCameraRoundedIcon sx={{ fontSize: 16 }} />
                      <input
                        type="file"
                        hidden
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleProfilePhotoPick}
                      />
                    </IconButton>
                  </Tooltip>
                </Box>
                <Box sx={{ textAlign: { xs: "center", sm: "left" }, minWidth: 0 }}>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: "1.05rem",
                      color: HOME.navyDeep,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {form.full_name?.trim() || "Your profile"}
                  </Typography>
                  <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted, mt: 0.25 }}>
                    {form.email || "Add your contact details below"}
                  </Typography>
                  <Typography sx={{ fontSize: "0.72rem", color: HOME.inkSoft, mt: 0.75 }}>
                    JPEG, PNG, or WebP · max 5MB
                    {profileFile ? " · New photo ready to save" : ""}
                  </Typography>
                </Box>
              </Stack>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 1.5,
                }}
              >
                <TextField
                  label="Full name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  fullWidth
                  required
                  size="small"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <PersonRoundedIcon sx={{ color: HOME.navyDeep, fontSize: 20 }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ ...fieldSx, gridColumn: { xs: "1", sm: "1 / -1" } }}
                />
                <TextField
                  label="Email address"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  fullWidth
                  required
                  size="small"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <EmailRoundedIcon sx={{ color: HOME.navyDeep, fontSize: 20 }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={fieldSx}
                />
                <TextField
                  label="Phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  fullWidth
                  size="small"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <PhoneRoundedIcon sx={{ color: HOME.navyDeep, fontSize: 20 }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={fieldSx}
                />
              </Box>
            </Stack>
          </SettingsSection>
        ) : null}

        <SettingsSection
          delay={isCustomer ? 2 : 1}
          icon={<LockRoundedIcon />}
          title="Security"
          subtitle="Change your password. You’ll be signed out after updating."
          footer={
            <Button
              type="submit"
              form="portal-password-form"
              variant="contained"
              disabled={busy}
              startIcon={
                busy ? <CircularProgress size={18} color="inherit" /> : <LockRoundedIcon />
              }
              sx={primaryBtnSx}
            >
              {busy ? "Updating…" : "Update password"}
            </Button>
          }
        >
          <Box component="form" id="portal-password-form" onSubmit={handlePasswordUpdate}>
            <Stack spacing={1.75}>
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: "14px",
                  bgcolor: HOME.warmWhite,
                  border: `1px solid ${HOME.border}`,
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mb: 0.85 }}
                >
                  <Typography
                    sx={{
                      fontWeight: 750,
                      fontSize: "0.8rem",
                      color: HOME.navyDeep,
                      display: "flex",
                      alignItems: "center",
                      gap: 0.75,
                    }}
                  >
                    <LockRoundedIcon sx={{ fontSize: 16 }} />
                    Password strength
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      color: passwordStrength === 100 ? "#15803d" : HOME.inkMuted,
                    }}
                  >
                    {passwordStrength}%
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={passwordStrength}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    mb: 1.25,
                    bgcolor: "rgba(11,31,58,0.06)",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 4,
                      background:
                        passwordStrength === 100
                          ? "linear-gradient(90deg, #15803d, #22C55E)"
                          : HOME.goldGradient,
                    },
                  }}
                />
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.65 }}>
                  <PasswordCriterion met={passwordCriteria.length} label="8+ chars" />
                  <PasswordCriterion met={passwordCriteria.uppercase} label="Uppercase" />
                  <PasswordCriterion met={passwordCriteria.lowercase} label="Lowercase" />
                  <PasswordCriterion met={passwordCriteria.digit} label="Digit" />
                  <PasswordCriterion met={passwordCriteria.special} label="Special" />
                </Box>
              </Box>

              {[
                {
                  key: "oldPassword",
                  label: "Current password",
                  value: oldPassword,
                  setter: setOldPassword,
                },
                {
                  key: "newPassword",
                  label: "New password",
                  value: newPassword,
                  setter: setNewPassword,
                },
                {
                  key: "confirmPassword",
                  label: "Confirm password",
                  value: confirmPassword,
                  setter: setConfirmPassword,
                },
              ].map((field) => (
                <TextField
                  key={field.key}
                  label={field.label}
                  type={showPasswords[field.key] ? "text" : "password"}
                  value={field.value}
                  onChange={(e) => field.setter(e.target.value)}
                  fullWidth
                  size="small"
                  required
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockRoundedIcon sx={{ color: HOME.navyDeep, fontSize: 20 }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title={showPasswords[field.key] ? "Hide" : "Show"}>
                          <IconButton
                            onClick={() => togglePasswordVisibility(field.key)}
                            edge="end"
                            size="small"
                            sx={{ color: HOME.inkSoft, "&:hover": { color: HOME.navyDeep } }}
                          >
                            {showPasswords[field.key] ? (
                              <VisibilityOffRoundedIcon fontSize="small" />
                            ) : (
                              <VisibilityRoundedIcon fontSize="small" />
                            )}
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  }}
                  sx={fieldSx}
                />
              ))}

              <Box
                sx={{
                  p: 1.35,
                  borderRadius: "12px",
                  bgcolor: "rgba(11,31,58,0.04)",
                  border: `1px solid ${HOME.border}`,
                  display: "flex",
                  gap: 1,
                  alignItems: "flex-start",
                }}
              >
                <ShieldRoundedIcon
                  sx={{ fontSize: 18, color: HOME.navyDeep, mt: 0.1, flexShrink: 0 }}
                />
                <Typography sx={{ fontSize: "0.76rem", color: HOME.inkMuted, lineHeight: 1.5 }}>
                  Use a unique password you don’t reuse elsewhere. After updating, you’ll need to
                  sign in again.
                </Typography>
              </Box>
            </Stack>
          </Box>
        </SettingsSection>

        <PrivacyDataCard
          privacyFrom={isCustomer ? "/customer/settings" : "/driver/settings"}
          delay={isCustomer ? 3 : 2}
        />
      </Stack>
    </Box>
  );
}
