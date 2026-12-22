import React, { useEffect, useMemo, useRef, useState } from "react";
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
  useMediaQuery,
  useTheme,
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

function SettingsSection({ icon, title, subtitle, children, footer, delay = 0, fill = true }) {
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
        height: fill ? "100%" : "auto",
        minHeight: { md: 0 },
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
          px: { xs: 2, sm: 1.15 },
          py: { xs: 1.5, sm: 0.9 },
          borderBottom: `1px solid ${HOME.border}`,
          background: `linear-gradient(135deg, ${HOME.warmWhite} 0%, #fff 100%)`,
          flexShrink: 0,
        }}
      >
        <Stack direction="row" spacing={1.15} alignItems="center">
          <Box
            sx={{
              width: { xs: 40, md: 34 },
              height: { xs: 40, md: 34 },
              borderRadius: "12px",
              display: "grid",
              placeItems: "center",
              background: HOME.goldGradient,
              color: "#fff",
              boxShadow: "0 6px 16px rgba(241,90,34,0.28)",
              flexShrink: 0,
              "& .MuiSvgIcon-root": { fontSize: { xs: "1.2rem", md: "1.05rem" } },
            }}
          >
            {icon}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 800,
                fontSize: { xs: "1.02rem", md: "1rem" },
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
                  overflowWrap: "anywhere",
                }}
              >
                {subtitle}
              </Typography>
            ) : null}
          </Box>
        </Stack>
      </Box>
      <Box
        sx={{
          p: { xs: 2, sm: 1.25 },
          flex: fill ? 1 : "none",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </Box>
      {footer ? (
        <Box
          sx={{
            px: { xs: 2, sm: 1.15 },
            py: { xs: 1.35, sm: 0.85 },
            borderTop: `1px solid ${HOME.border}`,
            bgcolor: HOME.warmWhite,
            display: "flex",
            justifyContent: { xs: "stretch", sm: "flex-end" },
            flexShrink: 0,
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
  settled,
  stacked = false,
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
        p: { xs: 1.5, sm: 1.35 },
        borderRadius: "14px",
        border: `1px solid ${HOME.border}`,
        bgcolor: HOME.warmWhite,
        display: "flex",
        flexDirection: stacked ? "column" : { xs: "column", sm: "row" },
        alignItems: stacked ? "stretch" : { xs: "stretch", sm: "center" },
        justifyContent: stacked ? "space-between" : "flex-start",
        gap: 1.35,
        flex: stacked ? 1 : "none",
        minHeight: stacked ? 0 : "auto",
        transition: "border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease",
        "&:hover": {
          borderColor: "rgba(11,31,58,0.16)",
          boxShadow: "0 10px 22px -14px rgba(11,31,58,0.24)",
          transform: "translateY(-2px)",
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
          alignSelf: stacked ? "stretch" : { xs: "stretch", sm: "center" },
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
          ...(settled
            ? {
                "&.Mui-disabled": {
                  opacity: 1,
                  color: HOME.navyDeep,
                  WebkitTextFillColor: HOME.navyDeep,
                  borderColor: "rgba(11,31,58,0.22)",
                  bgcolor: "rgba(11,31,58,0.05)",
                },
              }
            : null),
        }}
      >
        {busy ? "Working…" : actionLabel}
      </Button>
    </Box>
  );
}

function PrivacyDataCard({ privacyFrom, delay = 3, stacked = false, band = false }) {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [deletionRequested, setDeletionRequested] = useState(false);
  const [consentSaved, setConsentSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/users/me?no_cache=true", {
          headers: sessionAuthHeaders({ json: false }),
        });
        const json = await res.json().catch(() => ({}));
        if (cancelled || !res.ok || !json.success) return;
        setDeletionRequested(Boolean(json.data?.deletion_requested_at));
      } catch {
        /* keep the default button until the user acts */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
      setConsentSaved(true);
      setNotice("Thanks. Your privacy consent is recorded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const requestDeletion = async () => {
    if (deletionRequested) return;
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
      setDeletionRequested(true);
      setNotice(
        "Your deletion request email was received. Our team will confirm within 30 days."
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
      title="Privacy"
      subtitle="Your data"
      fill
    >
      <Stack spacing={{ xs: 1.35, sm: 1.15 }} sx={{ flex: 1, minHeight: 0, height: "100%" }}>
        <Box
          sx={{
            px: 1.5,
            py: { xs: 1.25, md: 0.7 },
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
            How we use your information.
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

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: band ? { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" } : "1fr",
            gridTemplateRows: stacked ? "repeat(3, minmax(0, 1fr))" : undefined,
            gap: 1,
            flex: 1,
            minHeight: 0,
          }}
        >
        <PrivacyAction
          icon={<DownloadRoundedIcon sx={{ fontSize: 20 }} />}
          title="Download data"
          description="JSON copy of your account data."
          actionLabel={busy === "export" ? "Preparing…" : "Download"}
          onClick={exportData}
          busy={busy === "export"}
          disabled={Boolean(busy)}
          stacked={stacked}
        />
        <PrivacyAction
          icon={<CheckCircleOutlineRoundedIcon sx={{ fontSize: 20 }} />}
          title="Consent"
          description={
            consentSaved
              ? "Consent is recorded."
              : "Agree to the privacy policy."
          }
          actionLabel={consentSaved ? "Recorded" : busy === "consent" ? "Saving…" : "I agree"}
          onClick={consent}
          busy={busy === "consent"}
          disabled={Boolean(busy) || consentSaved}
          settled={consentSaved}
          tone="success"
          stacked={stacked}
        />
        <PrivacyAction
          icon={<DeleteOutlineRoundedIcon sx={{ fontSize: 20 }} />}
          title="Delete account"
          description={
            deletionRequested
              ? "Request is with our team."
              : "We’ll confirm before deleting."
          }
          actionLabel={
            deletionRequested
              ? "Requested"
              : busy === "delete"
                ? "Sending…"
                : "Request deletion"
          }
          onClick={requestDeletion}
          busy={busy === "delete"}
          disabled={Boolean(busy) || deletionRequested}
          settled={deletionRequested}
          tone="danger"
          stacked={stacked}
        />
        </Box>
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
 * Customer and driver: profile (photo, name, email, phone) + password.
 */
export default function PortalSettings() {
  const navigate = useNavigate();
  const sessionUser = getUser();
  const isCustomer = sessionUser?.role === "customer";
  const canEditProfile =
    sessionUser?.role === "customer" || sessionUser?.role === "driver";
  const theme = useTheme();
  const showAllPanels = useMediaQuery("(min-width:600px)");

  const [form, setForm] = useState({
    full_name: sessionUser?.full_name || "",
    email: sessionUser?.email || "",
    phone: sessionUser?.phone || "",
  });
  const [savedForm, setSavedForm] = useState({
    full_name: sessionUser?.full_name || "",
    email: sessionUser?.email || "",
    phone: sessionUser?.phone || "",
  });
  const [profileFile, setProfileFile] = useState(null);
  const [profilePreview, setProfilePreview] = useState(
    sessionUser?.profile_image_url || ""
  );
  const [savedPreview, setSavedPreview] = useState(sessionUser?.profile_image_url || "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [activeTab, setActiveTab] = useState(canEditProfile ? "profile" : "security");
  const [photoDragging, setPhotoDragging] = useState(false);
  const photoInputRef = useRef(null);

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
    if (!canEditProfile) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/users/me?no_cache=true", {
          headers: sessionAuthHeaders({ json: false }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled || !res.ok || !data.success || !data.data) return;
        const me = data.data;
        const nextForm = {
          full_name: me.full_name || "",
          email: me.email || "",
          phone: me.phone || "",
        };
        setForm(nextForm);
        setSavedForm(nextForm);
        if (!profileFile) {
          setProfilePreview(me.profile_image_url || "");
          setSavedPreview(me.profile_image_url || "");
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
  }, [canEditProfile]);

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

  const applyProfilePhoto = (file) => {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type) || file.size > 5 * 1024 * 1024) {
      Swal.fire({
        icon: "warning",
        title: "Photo not used",
        text: "Choose a JPEG, PNG, WebP, or GIF image under 5MB.",
        confirmButtonColor: HOME.navyDeep,
      });
      return;
    }
    if (profilePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(profilePreview);
    }
    setProfileFile(file);
    setProfilePreview(URL.createObjectURL(file));
  };

  const handleProfilePhotoPick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    applyProfilePhoto(file);
  };

  const discardProfileChanges = () => {
    if (profilePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(profilePreview);
    }
    setForm(savedForm);
    setProfileFile(null);
    setProfilePreview(savedPreview);
  };

  const profileDirty =
    Boolean(profileFile) ||
    form.full_name !== savedForm.full_name ||
    form.email !== savedForm.email ||
    form.phone !== savedForm.phone;

  const passwordsMatch = Boolean(confirmPassword) && newPassword === confirmPassword;
  const passwordReady =
    Boolean(oldPassword) && passwordStrength === 100 && newPassword === confirmPassword;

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
          setSavedPreview(avatarData.data.profile_image_url);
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
        const nextForm = {
          full_name: data.data.full_name || form.full_name,
          email: data.data.email || form.email,
          phone: data.data.phone || "",
        };
        setForm(nextForm);
        setSavedForm(nextForm);
        setSavedPreview(data.data.profile_image_url || nextUser.profile_image_url || profilePreview);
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
    "& .MuiOutlinedInput-input": {
      py: 1.35,
      fontSize: "0.9rem",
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
        height: { xs: "auto", md: "calc(100dvh - 72px)" },
        minHeight: { xs: "100%", md: "calc(100dvh - 72px)" },
        maxHeight: { md: "calc(100dvh - 72px)" },
        mx: 0,
        overflowX: "hidden",
        overflowY: { xs: "visible", md: "hidden" },
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        background: `
          radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.1) 0%, transparent 55%),
          radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.08) 0%, transparent 50%),
          linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
        `,
      }}
    >
      <Stack
        spacing={{ xs: 1.25, md: 1.15 }}
        sx={{
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          flex: 1,
          minHeight: 0,
          mx: 0,
          boxSizing: "border-box",
          px: { xs: 1.25, sm: 1.25 },
          py: { xs: 1.25, sm: 1.15 },
          pb: { sm: 1.25 },
          overflow: { md: "hidden" },
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          sx={{
            display: showAllPanels ? "none" : "flex",
            overflowX: "auto",
            pb: 0.25,
            flexShrink: 0,
          }}
        >
          {[
            canEditProfile
              ? { id: "profile", label: "Profile", hint: "Photo and contact", icon: <PersonRoundedIcon /> }
              : null,
            { id: "security", label: "Security", hint: "Password", icon: <LockRoundedIcon /> },
            { id: "privacy", label: "Privacy", hint: "Your data", icon: <ShieldOutlinedIcon /> },
          ]
            .filter(Boolean)
            .map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <Button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  startIcon={tab.icon}
                  sx={{
                    flex: { xs: "0 0 auto", sm: 1 },
                    justifyContent: "flex-start",
                    textTransform: "none",
                    borderRadius: "14px",
                    px: 1.5,
                    py: { xs: 1.05, md: 0.8 },
                    minWidth: 132,
                    bgcolor: selected ? HOME.navyDeep : "#fff",
                    color: selected ? "#fff" : HOME.navyDeep,
                    border: `1px solid ${selected ? HOME.navyDeep : HOME.border}`,
                    boxShadow: selected ? "0 10px 22px rgba(7,20,38,0.16)" : "none",
                    "&:hover": {
                      bgcolor: selected ? HOME.navy : "rgba(241,90,34,0.08)",
                      borderColor: selected ? HOME.navy : "rgba(241,90,34,0.35)",
                    },
                  }}
                >
                  <Box sx={{ textAlign: "left", minWidth: 0 }}>
                    <Typography
                      sx={{
                        fontWeight: 800,
                        fontSize: "0.88rem",
                        lineHeight: 1.15,
                        color: selected ? "#fff" : HOME.navyDeep,
                      }}
                    >
                      {tab.label}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: "0.68rem",
                        color: selected ? "rgba(255,255,255,0.78)" : HOME.inkMuted,
                        lineHeight: 1.2,
                      }}
                    >
                      {tab.id === "profile" && profileDirty ? "Unsaved changes" : tab.hint}
                    </Typography>
                  </Box>
                </Button>
              );
            })}
        </Stack>

        <Box
          sx={{
            flex: { md: 1 },
            minHeight: { md: 0 },
            display: showAllPanels ? "grid" : "flex",
            gridTemplateColumns: showAllPanels
              ? canEditProfile
                ? "repeat(3, minmax(0, 1fr))"
                : "repeat(2, minmax(0, 1fr))"
              : undefined,
            gridAutoRows: showAllPanels ? "1fr" : undefined,
            alignItems: "stretch",
            justifyItems: "stretch",
            flexDirection: "column",
            gap: showAllPanels ? 1 : 0,
            width: "100%",
            overflow: { md: "hidden" },
          }}
        >
        {canEditProfile && (showAllPanels || activeTab === "profile") ? (
          <SettingsSection
            key="profile"
            delay={0}
            icon={<PersonRoundedIcon />}
            title="Profile"
            subtitle={profileDirty ? "Unsaved changes" : "Photo and contact"}
            fill
            footer={
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ width: { xs: "100%", sm: "auto" } }}>
                <Button
                  variant="outlined"
                  onClick={discardProfileChanges}
                  disabled={!profileDirty || profileBusy}
                  sx={{
                    width: { xs: "100%", sm: "auto" },
                    textTransform: "none",
                    fontWeight: 750,
                    borderRadius: "12px",
                    color: HOME.navyDeep,
                    borderColor: "rgba(11,31,58,0.2)",
                  }}
                >
                  Discard
                </Button>
                <Button
                  variant="contained"
                  onClick={handleProfileUpdate}
                  disabled={profileBusy || !profileDirty}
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
              </Stack>
            }
          >
            <Stack
              spacing={1.5}
              sx={{
                flex: 1,
                minHeight: 0,
                height: "100%",
                justifyContent: "space-between",
              }}
            >
              <Box
                onDragOver={(event) => {
                  event.preventDefault();
                  setPhotoDragging(true);
                }}
                onDragLeave={() => setPhotoDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setPhotoDragging(false);
                  applyProfilePhoto(event.dataTransfer.files?.[0]);
                }}
                onClick={() => photoInputRef.current?.click()}
                sx={{
                  p: { xs: 1.5, md: 1.2 },
                  borderRadius: "16px",
                  border: `1.5px dashed ${photoDragging ? HOME.gold : "rgba(11,31,58,0.16)"}`,
                  bgcolor: photoDragging ? "rgba(241,90,34,0.08)" : HOME.warmWhite,
                  cursor: "pointer",
                  transition: "border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease",
                  "&:hover": { borderColor: HOME.gold, transform: "translateY(-1px)" },
                }}
              >
              <Stack
                direction={showAllPanels ? "column" : { xs: "column", sm: "row" }}
                spacing={1.25}
                alignItems={{ xs: "center", sm: "center" }}
              >
                <Box sx={{ position: "relative", flexShrink: 0 }}>
                  <Avatar
                    src={profilePreview || undefined}
                    alt={form.full_name || "Profile"}
                    sx={{
                      width: { xs: 88, md: 64 },
                      height: { xs: 88, md: 64 },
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
                  <Box
                    sx={{
                      position: "absolute",
                      right: -2,
                      bottom: -2,
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: HOME.gold,
                      color: "#fff",
                      border: "2px solid #fff",
                    }}
                  >
                    <PhotoCameraRoundedIcon sx={{ fontSize: 16 }} />
                  </Box>
                  <input
                    ref={photoInputRef}
                    type="file"
                    hidden
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleProfilePhotoPick}
                    onClick={(event) => event.stopPropagation()}
                  />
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
                  <Typography sx={{ fontSize: "0.72rem", color: HOME.inkSoft, mt: 0.45 }}>
                    {photoDragging
                      ? "Drop to preview"
                      : profileFile
                        ? "Save to keep this photo"
                        : "Click or drop a photo"}
                  </Typography>
                </Box>
              </Stack>
              </Box>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: showAllPanels ? "1fr" : { xs: "1fr", sm: "1fr 1fr" },
                  alignContent: "space-evenly",
                  gap: 1.5,
                  flex: 1,
                  minHeight: 0,
                }}
              >
                <TextField
                  label="Full name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  fullWidth
                  required
                  InputProps={{
                    startAdornment: showAllPanels ? undefined : (
                      <InputAdornment position="start">
                        <PersonRoundedIcon sx={{ color: HOME.navyDeep, fontSize: 20 }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ ...fieldSx, gridColumn: showAllPanels ? "1" : { xs: "1", sm: "1 / -1" } }}
                />
                <TextField
                  label="Email address"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  fullWidth
                  required
                  InputProps={{
                    startAdornment: showAllPanels ? undefined : (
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
                  InputProps={{
                    startAdornment: showAllPanels ? undefined : (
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

        {showAllPanels || activeTab === "security" ? (
        <SettingsSection
          key="security"
          delay={0}
          icon={<LockRoundedIcon />}
          title="Security"
          fill
          subtitle={
            passwordReady
              ? "Ready to update"
              : "Sign in again after"
          }
          footer={
            <Button
              type="submit"
              form="portal-password-form"
              variant="contained"
              disabled={busy || !passwordReady}
              startIcon={
                busy ? <CircularProgress size={18} color="inherit" /> : <LockRoundedIcon />
              }
              sx={primaryBtnSx}
            >
              {busy ? "Updating…" : "Update password"}
            </Button>
          }
        >
          <Box
            component="form"
            id="portal-password-form"
            onSubmit={handlePasswordUpdate}
            sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, height: "100%" }}
          >
            <Stack spacing={1.5} sx={{ justifyContent: "space-evenly", flex: 1, minHeight: 0, height: "100%" }}>
              <Box
                sx={{
                  p: { xs: 1.5, md: 1.15 },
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
                    {passwordStrength === 100
                      ? "Strong"
                      : passwordStrength >= 60
                        ? "Fair"
                        : newPassword
                          ? "Weak"
                          : "0%"}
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
                  <PasswordCriterion met={passwordCriteria.length} label={showAllPanels ? "8+" : "8+ chars"} />
                  <PasswordCriterion met={passwordCriteria.uppercase} label={showAllPanels ? "Upper" : "Uppercase"} />
                  <PasswordCriterion met={passwordCriteria.lowercase} label={showAllPanels ? "Lower" : "Lowercase"} />
                  <PasswordCriterion met={passwordCriteria.digit} label="Digit" />
                  <PasswordCriterion met={passwordCriteria.special} label={showAllPanels ? "Symbol" : "Special"} />
                </Box>
              </Box>

              {[
                {
                  key: "oldPassword",
                  label: showAllPanels ? "Current" : "Current password",
                  value: oldPassword,
                  setter: setOldPassword,
                },
                {
                  key: "newPassword",
                  label: showAllPanels ? "New" : "New password",
                  value: newPassword,
                  setter: setNewPassword,
                },
                {
                  key: "confirmPassword",
                  label: showAllPanels ? "Confirm" : "Confirm password",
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
                  required
                  InputProps={{
                    startAdornment: showAllPanels ? undefined : (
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

              {confirmPassword ? (
                <Typography
                  sx={{
                    fontSize: "0.78rem",
                    fontWeight: 750,
                    color: passwordsMatch ? "#15803d" : "#b91c1c",
                  }}
                >
                  {passwordsMatch ? "New passwords match" : "New passwords do not match yet"}
                </Typography>
              ) : null}

              <Box
                sx={{
                  p: { xs: 1.35, md: 0.9 },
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
                  You’ll sign in again after updating.
                </Typography>
              </Box>
            </Stack>
          </Box>
        </SettingsSection>
        ) : null}

        {showAllPanels || activeTab === "privacy" ? (
          <Box sx={{ minWidth: 0, minHeight: 0, width: "100%", height: showAllPanels ? "100%" : "auto", display: "flex" }}>
            <PrivacyDataCard
              privacyFrom={isCustomer ? "/customer/settings" : "/driver/settings"}
              delay={0}
              stacked={showAllPanels}
              band={false}
            />
          </Box>
        ) : null}
        </Box>
      </Stack>
    </Box>
  );
}
