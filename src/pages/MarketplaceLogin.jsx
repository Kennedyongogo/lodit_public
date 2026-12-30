import React, { useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  CircularProgress,
  Stack,
  Button,
  Link,
  Dialog,
  DialogContent,
  Snackbar,
  Alert,
  keyframes,
} from "@mui/material";
import {
  EmailOutlined,
  LockOutlined,
  Visibility,
  VisibilityOff,
  Clear,
  ArrowBack,
  ArrowForward,
  Close,
  LockResetOutlined,
  MarkEmailReadOutlined,
  PhotoCameraOutlined,
  BookmarkAddedOutlined,
  LocalShippingOutlined,
  TrackChangesOutlined,
  PersonOutlined,
  PhoneOutlined,
  CheckCircleOutlineRounded,
  ErrorOutlineRounded,
  InfoOutlined,
} from "@mui/icons-material";
import { HOME, BRAND_LOGO_SRC } from "../components/Home/homeShared";
import { listSignedInRoles, saveSession, switchToRole } from "../auth/sessionAuth";

const LOGIN_CIRCLE_LEFT = "/images/services/real/marketplace-booking.jpg";
const LOGIN_CIRCLE_RIGHT = "/images/services/real/delivery-management.jpg";
const LOGIN_PANEL_BG = "/images/services/real/enterprise-logistics.jpg";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: translateY(0); }
`;

const floatA = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
`;

const floatB = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(8px); }
`;

const breathe = keyframes`
  0%, 100% { transform: translate(-50%, -50%) scale(1); box-shadow: 0 0 0 0 rgba(200,168,64,0.35); }
  50% { transform: translate(-50%, -50%) scale(1.06); box-shadow: 0 0 0 10px rgba(200,168,64,0); }
`;

const SHORT = "@media (max-height: 780px)";
const TINY = "@media (max-height: 660px)";
const MICRO = "@media (max-height: 540px)";

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px",
    bgcolor: "rgba(255,255,255,0.92)",
    fontFamily: HOME.fontBody,
    fontSize: "0.95rem",
    minHeight: 52,
    transition: "box-shadow 0.25s ease, border-color 0.25s ease",
    "& fieldset": { borderColor: "rgba(12, 35, 64, 0.12)" },
    "&:hover": {
      boxShadow: "0 10px 28px rgba(8,22,43,0.07)",
      "& fieldset": { borderColor: HOME.green },
    },
    "&.Mui-focused": {
      boxShadow: "0 0 0 4px rgba(27,94,168,0.12)",
      "& fieldset": { borderColor: HOME.green, borderWidth: 1.5 },
    },
  },
};

const labelSx = {
  fontFamily: HOME.fontBody,
  fontSize: "0.72rem",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: HOME.ink,
  mb: 0.85,
  display: "block",
};

const STEPS = [
  { label: "Capture", icon: <PhotoCameraOutlined sx={{ fontSize: 15 }} /> },
  { label: "Book", icon: <BookmarkAddedOutlined sx={{ fontSize: 15 }} /> },
  { label: "Move", icon: <LocalShippingOutlined sx={{ fontSize: 15 }} /> },
  { label: "Track", icon: <TrackChangesOutlined sx={{ fontSize: 15 }} /> },
];

function resolveBackPath(searchParams, locationState) {
  const fromQuery = searchParams.get("from");
  const fromState = locationState?.from;
  const candidate = fromState || fromQuery || "/";
  if (typeof candidate !== "string") return "/";
  if (!candidate.startsWith("/") || candidate.startsWith("/login")) return "/";
  return candidate;
}

export default function MarketplaceLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isRegister = searchParams.get("mode") === "register";
  const backPath = resolveBackPath(searchParams, location.state);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [identifier, setIdentifier] = useState(() => searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registerAs, setRegisterAs] = useState(() =>
    searchParams.get("as") === "driver" ? "driver" : "customer"
  );
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSentTo, setForgotSentTo] = useState("");
  const [toast, setToast] = useState({ open: false, message: "", severity: "info" });

  const showToast = (message, severity = "info") => {
    setToast({ open: true, message, severity });
  };

  const closeToast = (_, reason) => {
    if (reason === "clickaway") return;
    setToast((prev) => ({ ...prev, open: false }));
  };

  useEffect(() => {
    const emailFromQuery = searchParams.get("email");
    if (emailFromQuery) setIdentifier(emailFromQuery);

    const asFromQuery = searchParams.get("as");
    if (asFromQuery === "driver" || asFromQuery === "customer") {
      setRegisterAs(asFromQuery);
    }

    // Strip registered flag quietly — success toast is only shown in handleRegister
    if (searchParams.get("registered") === "1") {
      const next = new URLSearchParams(searchParams);
      next.delete("registered");
      next.delete("mode");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    let reason = "";
    try {
      reason = sessionStorage.getItem("kendu_student_logout_reason") || "";
      if (reason) sessionStorage.removeItem("kendu_student_logout_reason");
    } catch {
      reason = "";
    }
    if (reason === "account_inactive") {
      showToast("This account is inactive. Contact support if you should have access.", "info");
    } else if (reason === "idle_timeout") {
      showToast("Signed out after inactivity.", "info");
    }
  }, []);

  const preserveFromInParams = (next) => {
    if (backPath && backPath !== "/") next.set("from", backPath);
    else if (searchParams.get("from")) next.set("from", searchParams.get("from"));
    return next;
  };

  const switchMode = (register) => {
    const next = new URLSearchParams(searchParams);
    if (register) {
      next.set("mode", "register");
      next.set("as", registerAs);
    } else {
      next.delete("mode");
      next.delete("as");
    }
    next.delete("registered");
    preserveFromInParams(next);
    setSearchParams(next, { replace: true, state: location.state });
  };

  const switchRegisterAs = (as) => {
    setRegisterAs(as);
    const next = new URLSearchParams(searchParams);
    next.set("mode", "register");
    next.set("as", as);
    preserveFromInParams(next);
    setSearchParams(next, { replace: true, state: location.state });
  };

  const handleBack = () => {
    navigate(backPath || "/", { replace: false });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      showToast("Enter your email and password.", "warning");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: identifier.trim().toLowerCase(),
          password: password.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Login failed");
      }

      const token = data.token;
      const user = data.user;
      // Role-scoped session: signing in as a driver does not wipe a customer
      // session in the same browser (and vice versa). Admin portal is separate.
      const signedInRole = saveSession(user, token);
      const otherRole = signedInRole === "driver" ? "customer" : "driver";
      const otherStaysSignedIn = listSignedInRoles().includes(otherRole);

      showToast(`Welcome back, ${user.full_name || "there"}`, "success");

      if (otherStaysSignedIn) {
        window.setTimeout(() => switchToRole(signedInRole, { replace: true }), 700);
        return;
      }

      const nextPath =
        user.role === "driver"
          ? "/driver/home"
          : user.role === "customer" || user.role === "admin"
            ? "/customer/home"
            : "/";
      window.setTimeout(() => navigate(nextPath, { replace: true }), 700);
    } catch (err) {
      showToast(err.message || "Please check your credentials.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !identifier.trim() || !password || !phone.trim()) {
      showToast("Enter your full name, email, phone and password.", "warning");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: identifier.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          role: registerAs === "driver" ? "driver" : "customer",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Registration failed");
      }

      showToast(
        registerAs === "driver"
          ? "Account created. Sign in, then complete your driver profile."
          : "Account ready — please sign in.",
        "success"
      );

      navigate(
        `/login?${preserveFromInParams(
          new URLSearchParams({ email: identifier.trim().toLowerCase() })
        )}`,
        { replace: true }
      );
      setPassword("");
      setFullName("");
      setPhone("");
    } catch (err) {
      showToast(err.message || "Registration failed. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  const openForgot = () => {
    setForgotEmail(identifier.trim());
    setForgotError("");
    setForgotSentTo("");
    setForgotOpen(true);
  };

  const closeForgot = () => {
    if (forgotLoading) return;
    setForgotOpen(false);
    setForgotError("");
    setForgotSentTo("");
  };

  const handleForgotSubmit = async (e) => {
    e?.preventDefault?.();
    const email = forgotEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setForgotError("Enter a valid email address.");
      return;
    }
    setForgotLoading(true);
    setForgotError("");
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) setForgotSentTo(email);
      else setForgotError(data.error || data.message || "We couldn't send the password. Try again.");
    } catch {
      setForgotError("Request failed. Please try again later.");
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <Box
      sx={{
        height: "100dvh",
        overflow: { xs: "auto", md: "hidden" },
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "minmax(340px, 40%) 1fr" },
        gridTemplateRows: { xs: "auto 1fr", md: "1fr" },
        bgcolor: HOME.cream,
        fontFamily: HOME.fontBody,
      }}
    >
      {/* ── Form column ── */}
      <Box
        sx={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          px: { xs: 2.5, sm: 4, md: isRegister ? 3 : 3.5, lg: isRegister ? 4 : 5, xl: 6 },
          pt: { xs: 1.5, md: 1.5, lg: 1.75 },
          pb: { xs: 2.25, md: isRegister ? 1.25 : 2, lg: isRegister ? 1.5 : 2.5 },
          [SHORT]: { pb: isRegister ? 0.75 : 1.25, pt: 1 },
          [MICRO]: { py: 0.75 },
          order: { xs: 1, md: 1 },
          minHeight: { md: 0 },
          overflowX: "hidden",
          overflowY: { xs: "visible", md: "hidden" },
          background: `
            linear-gradient(165deg, #ffffff 0%, ${HOME.cream} 55%, rgba(232,238,246,0.65) 100%)
          `,
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(ellipse 80% 50% at 0% 0%, rgba(27,94,168,0.07) 0%, transparent 55%), radial-gradient(ellipse 60% 40% at 100% 100%, rgba(200,168,64,0.1) 0%, transparent 50%)",
            pointerEvents: "none",
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.25}
          sx={{
            position: { md: "sticky" },
            top: 0,
            zIndex: 2,
            flexShrink: 0,
            width: "100%",
            maxWidth: 420,
            mx: { xs: "auto", md: 0 },
            mb: { xs: 1.5, md: 1 },
            [SHORT]: { mb: 0.65 },
            display: { xs: "none", md: "flex" },
            bgcolor: "transparent",
          }}
        >
          <IconButton
            onClick={handleBack}
            aria-label="Go back"
            sx={{
              width: { md: 36, lg: 40 },
              height: { md: 36, lg: 40 },
              color: HOME.navy,
              border: `1px solid ${HOME.border}`,
              bgcolor: "rgba(255,255,255,0.92)",
              "&:hover": { bgcolor: "rgba(27,94,168,0.08)", borderColor: HOME.green },
            }}
          >
            <ArrowBack fontSize="small" />
          </IconButton>
          <Box
            component="img"
            src={BRAND_LOGO_SRC}
            alt="LODIT"
            sx={{
              height: { md: 38, lg: 44 },
              width: "auto",
              objectFit: "contain",
              objectPosition: "left center",
              display: "block",
            }}
          />
        </Stack>

        <Box
          sx={{
            position: "relative",
            width: "100%",
            maxWidth: 420,
            mx: { xs: "auto", md: 0 },
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: { xs: "flex-start", md: "center" },
            animation: `${fadeUp} 0.7s cubic-bezier(0.22, 1, 0.36, 1) both`,
          }}
        >
          <Box
            sx={{
              display: { xs: "flex", md: "none" },
              justifyContent: "center",
              alignItems: "center",
              mb: 1.75,
            }}
          >
            <Box
              component="img"
              src={BRAND_LOGO_SRC}
              alt="LODIT"
              sx={{
                height: 40,
                width: "auto",
                objectFit: "contain",
                objectPosition: "center",
                display: "block",
              }}
            />
          </Box>

          {!isRegister && (
            <>
              <Typography
                sx={{
                  fontFamily: HOME.fontBody,
                  fontSize: { xs: "0.7rem", md: "0.65rem", lg: "0.7rem" },
                  fontWeight: 800,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: HOME.green,
                  mb: { xs: 1, md: 0.6 },
                  display: { xs: "none", md: "block" },
                  [MICRO]: { display: "none" },
                }}
              >
                Logistics marketplace access
              </Typography>

              <Typography
                component="h1"
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 700,
                  fontSize: {
                    xs: "2rem",
                    sm: "2.2rem",
                    md: "1.85rem",
                    lg: "2.1rem",
                    xl: "2.25rem",
                  },
                  color: HOME.navyDeep,
                  lineHeight: 1.05,
                  letterSpacing: "-0.02em",
                  mb: { xs: 1.1, md: 0.65 },
                  display: { xs: "none", md: "block" },
                  [SHORT]: { fontSize: "1.65rem", mb: 0.3 },
                  [MICRO]: { fontSize: "1.2rem", mb: 0.4 },
                }}
              >
                LODIT
              </Typography>

              <Typography
                sx={{
                  color: HOME.inkMuted,
                  fontSize: { xs: "0.95rem", md: "0.88rem", lg: "0.95rem" },
                  lineHeight: 1.35,
                  maxWidth: 360,
                  mb: { xs: 2, md: 1.75, lg: 2.25 },
                  [SHORT]: { mb: 1.25, fontSize: "0.8rem" },
                  [MICRO]: { display: "none" },
                }}
              >
                Sign in to manage bookings, deliveries, and transporter operations.
              </Typography>
            </>
          )}

          {isRegister && (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 0.75,
                p: 0.5,
                mb: { xs: 1.5, md: 1.1 },
                [SHORT]: { mb: 0.75 },
                borderRadius: "12px",
                bgcolor: "rgba(12,35,64,0.05)",
                border: `1px solid ${HOME.border}`,
              }}
            >
              {[
                { key: "customer", label: "Customer" },
                { key: "driver", label: "Driver" },
              ].map((tab) => {
                const active = registerAs === tab.key;
                return (
                  <Button
                    key={tab.key}
                    type="button"
                    onClick={() => switchRegisterAs(tab.key)}
                    sx={{
                      textTransform: "none",
                      fontFamily: HOME.fontBody,
                      fontWeight: 800,
                      fontSize: "0.88rem",
                      borderRadius: "10px",
                      py: 0.85,
                      minHeight: 40,
                      color: active ? "#fff" : HOME.navyDeep,
                      bgcolor: active ? HOME.green : "transparent",
                      boxShadow: active ? "0 8px 18px rgba(27,94,168,0.22)" : "none",
                      "&:hover": {
                        bgcolor: active ? HOME.green : "rgba(255,255,255,0.75)",
                      },
                    }}
                  >
                    {tab.label}
                  </Button>
                );
              })}
            </Box>
          )}

          <Box component="form" onSubmit={isRegister ? handleRegister : handleLogin} noValidate>
            {isRegister && (
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: { xs: 1, sm: 1 },
                  mb: { xs: 1.15, md: 0.85 },
                  [SHORT]: { mb: 0.65 },
                }}
              >
                <Box>
                  <Typography component="label" htmlFor="register-name" sx={{ ...labelSx, mb: 0.4, fontSize: "0.66rem" }}>
                    Full name
                  </Typography>
                  <TextField
                    id="register-name"
                    fullWidth
                    size="small"
                    placeholder="Jane Wanjiku"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <PersonOutlined sx={{ color: HOME.green, fontSize: 18 }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      ...fieldSx,
                      "& .MuiOutlinedInput-root": {
                        ...fieldSx["& .MuiOutlinedInput-root"],
                        minHeight: { xs: 44, md: 40 },
                        fontSize: "0.9rem",
                      },
                    }}
                  />
                </Box>

                <Box>
                  <Typography component="label" htmlFor="register-phone" sx={{ ...labelSx, mb: 0.4, fontSize: "0.66rem" }}>
                    Phone
                  </Typography>
                  <TextField
                    id="register-phone"
                    fullWidth
                    size="small"
                    placeholder="0704 135317"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <PhoneOutlined sx={{ color: HOME.green, fontSize: 18 }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      ...fieldSx,
                      "& .MuiOutlinedInput-root": {
                        ...fieldSx["& .MuiOutlinedInput-root"],
                        minHeight: { xs: 44, md: 40 },
                        fontSize: "0.9rem",
                      },
                    }}
                  />
                </Box>
              </Box>
            )}

            <Box sx={{ mb: { xs: 1.5, md: isRegister ? 0.85 : 1.35, lg: isRegister ? 0.95 : 1.6 }, [SHORT]: { mb: isRegister ? 0.65 : 1 } }}>
              <Typography
                component="label"
                htmlFor="login-identifier"
                sx={{
                  ...labelSx,
                  mb: { md: isRegister ? 0.4 : 0.55, lg: isRegister ? 0.45 : 0.75 },
                  fontSize: "0.66rem",
                }}
              >
                Email
              </Typography>
              <TextField
                id="login-identifier"
                fullWidth
                size={isRegister ? "small" : "medium"}
                placeholder="you@example.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailOutlined sx={{ color: HOME.green, fontSize: isRegister ? 18 : 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: identifier ? (
                    <InputAdornment position="end">
                      <IconButton size="small" aria-label="Clear" onClick={() => setIdentifier("")} edge="end">
                        <Clear sx={{ fontSize: 16, color: HOME.inkSoft }} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
                sx={{
                  ...fieldSx,
                  "& .MuiOutlinedInput-root": {
                    ...fieldSx["& .MuiOutlinedInput-root"],
                    minHeight: isRegister
                      ? { xs: 44, md: 40 }
                      : { xs: 48, md: 46, lg: 50 },
                    [SHORT]: { minHeight: isRegister ? 38 : 44 },
                    fontSize: isRegister ? "0.9rem" : undefined,
                  },
                }}
              />
            </Box>

            <Box sx={{ mb: { xs: 0.75, md: isRegister ? 0.85 : 0.4 } }}>
              <Typography
                component="label"
                htmlFor="login-password"
                sx={{
                  ...labelSx,
                  mb: { md: isRegister ? 0.4 : 0.55, lg: isRegister ? 0.45 : 0.75 },
                  fontSize: "0.66rem",
                }}
              >
                Password
              </Typography>
              <TextField
                id="login-password"
                fullWidth
                size={isRegister ? "small" : "medium"}
                type={showPassword ? "text" : "password"}
                placeholder={isRegister ? "Create a password" : "Enter your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlined sx={{ color: HOME.green, fontSize: isRegister ? 18 : 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((v) => !v)}
                        edge="end"
                      >
                        {showPassword ? (
                          <VisibilityOff sx={{ fontSize: 18, color: HOME.inkSoft }} />
                        ) : (
                          <Visibility sx={{ fontSize: 18, color: HOME.inkSoft }} />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{
                  ...fieldSx,
                  "& .MuiOutlinedInput-root": {
                    ...fieldSx["& .MuiOutlinedInput-root"],
                    minHeight: isRegister
                      ? { xs: 44, md: 40 }
                      : { xs: 48, md: 46, lg: 50 },
                    [SHORT]: { minHeight: isRegister ? 38 : 44 },
                    fontSize: isRegister ? "0.9rem" : undefined,
                  },
                }}
              />
            </Box>

            {!isRegister && (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "flex-end",
                  mb: { xs: 1.5, md: 1.5, lg: 1.85 },
                  [SHORT]: { mb: 1 },
                }}
              >
                <Link
                  component="button"
                  type="button"
                  onClick={openForgot}
                  underline="hover"
                  sx={{
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    color: HOME.green,
                    border: "none",
                    bgcolor: "transparent",
                    cursor: "pointer",
                    fontFamily: HOME.fontBody,
                  }}
                >
                  Forgot password?
                </Link>
              </Box>
            )}

            <Button
              type="submit"
              fullWidth
              disabled={loading}
              sx={{
                textTransform: "none",
                fontWeight: 800,
                fontFamily: HOME.fontBody,
                fontSize: isRegister ? "0.92rem" : "0.98rem",
                borderRadius: "12px",
                py: { xs: 1.3, md: isRegister ? 0.95 : 1.15, lg: isRegister ? 1.05 : 1.3 },
                [SHORT]: { py: isRegister ? 0.8 : 1 },
                mt: isRegister ? { md: 0.35 } : 0,
                color: "#fff",
                background: `linear-gradient(135deg, ${HOME.green} 0%, #0E3D73 100%)`,
                boxShadow: "0 14px 32px rgba(27,94,168,0.28)",
                transition: "transform 0.2s ease, box-shadow 0.2s ease",
                "&:hover": {
                  background: `linear-gradient(135deg, #0E3D73 0%, ${HOME.green} 100%)`,
                  transform: "translateY(-1px)",
                  boxShadow: "0 18px 36px rgba(27,94,168,0.34)",
                },
                "&.Mui-disabled": { bgcolor: "rgba(27,94,168,0.45)", color: "#fff" },
              }}
            >
              {loading ? (
                <CircularProgress size={22} color="inherit" />
              ) : isRegister ? (
                "Create account"
              ) : (
                "Sign in"
              )}
            </Button>
          </Box>

          <Box
            sx={{
              mt: { xs: 2, md: isRegister ? 1 : 1.75, lg: isRegister ? 1.15 : 2.15 },
              pt: { xs: 1.75, md: isRegister ? 0.9 : 1.5, lg: isRegister ? 1 : 1.85 },
              [SHORT]: { mt: isRegister ? 0.75 : 1.25, pt: isRegister ? 0.75 : 1.25 },
              [MICRO]: { mt: 0.75, pt: 0.75 },
              borderTop: `1px solid ${HOME.border}`,
            }}
          >
            <Button
              fullWidth
              variant="outlined"
              onClick={() => switchMode(!isRegister)}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                fontFamily: HOME.fontBody,
                borderRadius: "12px",
                py: { xs: 1, md: isRegister ? 0.7 : 0.9, lg: isRegister ? 0.8 : 1.05 },
                [SHORT]: { py: 0.65 },
                borderColor: "rgba(12,35,64,0.16)",
                color: HOME.navyDeep,
                bgcolor: "rgba(255,255,255,0.65)",
                "&:hover": {
                  borderColor: HOME.gold,
                  bgcolor: "rgba(200,168,64,0.08)",
                },
              }}
            >
              {isRegister ? "Already have an account? Sign in" : "New here? Create an account"}
            </Button>
          </Box>

          <Typography
            sx={{
              mt: { xs: 1.5, md: 1.35, lg: 1.75 },
              [SHORT]: { mt: 1 },
              [MICRO]: { mt: 0.5 },
              fontSize: "0.72rem",
              color: HOME.inkSoft,
              textAlign: "center",
              lineHeight: 1.45,
              whiteSpace: { md: "nowrap" },
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            By continuing, you agree to LODIT&apos;s{" "}
            <Box
              component={RouterLink}
              to="/privacy"
              state={{ from: location.pathname + location.search }}
              sx={{
                color: HOME.gold,
                fontWeight: 700,
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
              }}
            >
              Privacy Policy
            </Box>
            .
          </Typography>
          <Typography
            sx={{
              mt: 0.25,
              fontSize: "0.72rem",
              color: HOME.inkSoft,
              textAlign: { xs: "center", md: "left" },
              lineHeight: 1.45,
            }}
          >
            Trouble signing in?{" "}
            <Link
              href="mailto:support@loditlogistics.com?subject=LODIT%20login%20help"
              underline="hover"
              sx={{ color: HOME.green, fontWeight: 700 }}
            >
              Contact support
            </Link>
          </Typography>
        </Box>
      </Box>

      {/* ── Visual column ── */}
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          position: "relative",
          overflow: "hidden",
          height: "100%",
          minHeight: 0,
          flexDirection: "column",
          order: 2,
        }}
      >
        <Box
          component="img"
          src={LOGIN_PANEL_BG}
          alt=""
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            transform: "scale(1.06)",
            filter: "saturate(0.9) contrast(1.02)",
          }}
        />
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background: `
              linear-gradient(155deg, rgba(20,26,58,0.55) 0%, rgba(27,94,168,0.42) 48%, rgba(20,26,58,0.62) 100%),
              radial-gradient(ellipse 70% 55% at 80% 15%, rgba(200,168,64,0.28) 0%, transparent 55%)
            `,
            pointerEvents: "none",
          }}
        />
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            opacity: 0.22,
            backgroundImage:
              "radial-gradient(circle, rgba(255,255,255,0.55) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            pointerEvents: "none",
          }}
        />

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            flex: 1,
            minHeight: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: { md: 2.5, lg: 4, xl: 5 },
            py: { md: 1, lg: 1.5 },
          }}
        >
          <Box
            sx={{
              position: "relative",
              width: "100%",
              maxWidth: { md: 420, lg: 500, xl: 540 },
              height: { md: "min(240px, 34vh)", lg: "min(300px, 38vh)", xl: "min(340px, 40vh)" },
            }}
          >
            <Box
              sx={{
                position: "absolute",
                left: { md: "0%", lg: "2%" },
                top: { md: "4%", lg: "2%" },
                width: { md: "54%", lg: "52%" },
                aspectRatio: "1 / 1.12",
                maxHeight: "100%",
                borderRadius: "50%",
                overflow: "hidden",
                border: "5px solid rgba(255,255,255,0.92)",
                boxShadow: "0 28px 60px rgba(0,0,0,0.28)",
                animation: `${floatA} 7s ease-in-out infinite`,
              }}
            >
              <Box
                component="img"
                src={LOGIN_CIRCLE_LEFT}
                alt="LODIT logistics booking"
                sx={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }}
              />
            </Box>

            <Box
              sx={{
                position: "absolute",
                right: { md: "-2%", lg: "0%" },
                bottom: { md: "0%", lg: "-2%" },
                width: { md: "54%", lg: "52%" },
                aspectRatio: "1 / 1.12",
                maxHeight: "100%",
                borderRadius: "50%",
                overflow: "hidden",
                border: "5px solid rgba(255,255,255,0.92)",
                boxShadow: "0 28px 60px rgba(0,0,0,0.28)",
                zIndex: 2,
                animation: `${floatB} 8s ease-in-out infinite`,
              }}
            >
              <Box
                component="img"
                src={LOGIN_CIRCLE_RIGHT}
                alt="LODIT delivery operations"
                sx={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center top",
                }}
              />
            </Box>

            <Box
              sx={{
                position: "absolute",
                left: "50%",
                top: "48%",
                width: { md: 40, lg: 48 },
                height: { md: 40, lg: 48 },
                borderRadius: "50%",
                bgcolor: HOME.gold,
                color: HOME.navyDeep,
                display: "grid",
                placeItems: "center",
                border: "3px solid #fff",
                zIndex: 3,
                fontWeight: 800,
                fontSize: { md: "0.9rem", lg: "1rem" },
                fontFamily: HOME.fontBody,
                animation: `${breathe} 3.2s ease-in-out infinite`,
              }}
            >
              +
            </Box>
          </Box>
        </Box>

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            flexShrink: 0,
            mx: { md: 2.5, lg: 3.5, xl: 4 },
            mb: { md: 1.75, lg: 2.5, xl: 3 },
            px: { md: 1.5, lg: 2 },
            py: { md: 1.1, lg: 1.35 },
            borderRadius: "16px",
            bgcolor: "rgba(255,255,255,0.14)",
            border: "1px solid rgba(255,255,255,0.22)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            animation: `${fadeUp} 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both`,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
            {STEPS.map((step, i) => (
              <React.Fragment key={step.label}>
                <Stack direction="row" spacing={0.7} alignItems="center" sx={{ minWidth: 0 }}>
                  <Box
                    sx={{
                      width: { md: 26, lg: 30 },
                      height: { md: 26, lg: 30 },
                      borderRadius: "10px",
                      bgcolor: "rgba(255,255,255,0.18)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {step.icon}
                  </Box>
                  <Typography
                    sx={{
                      fontSize: { md: "0.68rem", lg: "0.78rem" },
                      fontWeight: 700,
                      color: "#fff",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {step.label}
                  </Typography>
                </Stack>
                {i < STEPS.length - 1 ? (
                  <Box
                    sx={{
                      flex: 1,
                      height: 2,
                      maxWidth: 28,
                      borderRadius: 1,
                      bgcolor: "rgba(255,255,255,0.28)",
                    }}
                  />
                ) : null}
              </React.Fragment>
            ))}
          </Stack>
        </Box>
      </Box>

      {/* ── Mobile hero strip ── */}
      <Box
        sx={{
          display: { xs: "block", md: "none" },
          order: 0,
          position: "relative",
          height: { xs: "clamp(96px, 20dvh, 168px)", sm: "clamp(110px, 22dvh, 200px)" },
          overflow: "hidden",
        }}
      >
        <Box
          component="img"
          src={LOGIN_CIRCLE_LEFT}
          alt=""
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
          }}
        />
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(20,26,58,0.35) 0%, rgba(27,94,168,0.55) 55%, rgba(20,26,58,0.72) 100%)",
          }}
        />
        <IconButton
          onClick={handleBack}
          aria-label="Go back"
          sx={{
            position: "absolute",
            top: 10,
            left: 12,
            zIndex: 2,
            width: 36,
            height: 36,
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.35)",
            bgcolor: "rgba(255,255,255,0.12)",
            backdropFilter: "blur(8px)",
            "&:hover": {
              bgcolor: "rgba(200,168,64,0.28)",
              borderColor: "rgba(200,168,64,0.55)",
            },
          }}
        >
          <ArrowBack fontSize="small" />
        </IconButton>
        <Box sx={{ position: "absolute", left: 20, right: 20, bottom: 14 }}>
          <Typography
            sx={{
              fontFamily: HOME.fontBody,
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: HOME.goldMuted,
              mb: 0.5,
              [TINY]: { display: "none" },
            }}
          >
            Logistics marketplace access
          </Typography>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 700,
              fontSize: "1.65rem",
              color: "#fff",
              lineHeight: 1.15,
            }}
          >
            LODIT
          </Typography>
        </Box>
      </Box>

      <Dialog
        open={forgotOpen}
        onClose={closeForgot}
        maxWidth="xs"
        fullWidth
        slotProps={{
          backdrop: {
            sx: {
              bgcolor: "rgba(6, 20, 40, 0.58)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
            },
          },
          paper: {
            sx: {
              position: "relative",
              borderRadius: { xs: "22px", sm: "26px" },
              overflow: "hidden",
              bgcolor: "#fff",
              backgroundImage: `
                radial-gradient(ellipse 80% 55% at 0% 0%, rgba(27,94,168,0.08) 0%, transparent 55%),
                radial-gradient(ellipse 60% 45% at 100% 100%, rgba(241,90,34,0.08) 0%, transparent 50%)
              `,
              color: HOME.navyDeep,
              border: "1px solid rgba(11, 31, 58, 0.08)",
              boxShadow: `
                0 40px 90px -28px rgba(6, 20, 40, 0.55),
                0 0 0 1px rgba(255,255,255,0.5) inset
              `,
              m: 2,
              maxWidth: { xs: 400, sm: 440 },
              animation: `${fadeUp} 0.4s cubic-bezier(0.22, 1, 0.36, 1) both`,
              "&::before": {
                content: '""',
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 4,
                background: `linear-gradient(90deg, ${HOME.navyDeep} 0%, ${HOME.gold} 55%, ${HOME.goldMuted} 100%)`,
              },
            },
          },
        }}
      >
        <IconButton
          onClick={closeForgot}
          disabled={forgotLoading}
          aria-label="Close"
          sx={{
            position: "absolute",
            top: 12,
            right: 12,
            zIndex: 2,
            width: 36,
            height: 36,
            color: HOME.inkSoft,
            "&:hover": {
              bgcolor: "rgba(241,90,34,0.1)",
              color: HOME.gold,
            },
          }}
        >
          <Close sx={{ fontSize: 18 }} />
        </IconButton>

        <DialogContent
          sx={{
            px: { xs: 2.75, sm: 3.5 },
            pt: { xs: 3.25, sm: 3.75 },
            pb: { xs: 3, sm: 3.5 },
          }}
        >
          {forgotSentTo ? (
            <Box sx={{ textAlign: "center" }}>
              <Box
                sx={{
                  width: 64,
                  height: 64,
                  mx: "auto",
                  mb: 2,
                  borderRadius: "20px",
                  display: "grid",
                  placeItems: "center",
                  background: `linear-gradient(145deg, rgba(27,94,168,0.12) 0%, rgba(241,90,34,0.14) 100%)`,
                  border: "1px solid rgba(11,31,58,0.08)",
                  color: HOME.gold,
                }}
              >
                <MarkEmailReadOutlined sx={{ fontSize: 30 }} />
              </Box>

              <Typography
                sx={{
                  fontFamily: HOME.fontBody,
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: HOME.gold,
                  mb: 1,
                }}
              >
                Password sent
              </Typography>

              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 800,
                  fontSize: { xs: "1.55rem", sm: "1.75rem" },
                  letterSpacing: "-0.03em",
                  lineHeight: 1.15,
                  color: HOME.navyDeep,
                  mb: 1,
                }}
              >
                Check your inbox
              </Typography>

              <Typography
                sx={{
                  fontFamily: HOME.fontBody,
                  color: HOME.inkMuted,
                  fontSize: "0.92rem",
                  lineHeight: 1.55,
                  mb: 2.5,
                  px: 0.5,
                }}
              >
                We sent a new temporary password to{" "}
                <Box
                  component="span"
                  sx={{ fontWeight: 700, color: HOME.navyDeep, wordBreak: "break-all" }}
                >
                  {forgotSentTo}
                </Box>
                . Use it to sign in, then change it in Settings. Check spam if you don&apos;t see it.
              </Typography>

              <Button
                fullWidth
                variant="contained"
                onClick={closeForgot}
                endIcon={<ArrowForward sx={{ fontSize: 18 }} />}
                sx={{
                  textTransform: "none",
                  fontWeight: 800,
                  fontFamily: HOME.fontBody,
                  fontSize: "0.95rem",
                  borderRadius: "12px",
                  py: 1.35,
                  color: "#fff",
                  background: `linear-gradient(135deg, ${HOME.green} 0%, #0E3D73 100%)`,
                  boxShadow: "0 14px 32px rgba(27,94,168,0.28)",
                  "&:hover": {
                    background: `linear-gradient(135deg, #0E3D73 0%, ${HOME.green} 100%)`,
                    boxShadow: "0 18px 36px rgba(27,94,168,0.34)",
                  },
                }}
              >
                Back to sign in
              </Button>
            </Box>
          ) : (
            <Box>
              <Box sx={{ textAlign: "center", mb: 2.5 }}>
                <Box
                  sx={{
                    width: 64,
                    height: 64,
                    mx: "auto",
                    mb: 1.75,
                    borderRadius: "20px",
                    display: "grid",
                    placeItems: "center",
                    background: `linear-gradient(145deg, rgba(27,94,168,0.12) 0%, rgba(241,90,34,0.14) 100%)`,
                    border: "1px solid rgba(11,31,58,0.08)",
                    color: HOME.navyDeep,
                  }}
                >
                  <LockResetOutlined sx={{ fontSize: 30 }} />
                </Box>

                <Typography
                  sx={{
                    fontFamily: HOME.fontBody,
                    fontSize: "0.7rem",
                    fontWeight: 800,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: HOME.gold,
                    mb: 1,
                  }}
                >
                  Password recovery
                </Typography>

                <Typography
                  sx={{
                    fontFamily: HOME.fontDisplay,
                    fontWeight: 800,
                    fontSize: { xs: "1.55rem", sm: "1.75rem" },
                    letterSpacing: "-0.03em",
                    lineHeight: 1.15,
                    color: HOME.navyDeep,
                    mb: 1,
                  }}
                >
                  Forgot password?
                </Typography>

                <Typography
                  sx={{
                    fontFamily: HOME.fontBody,
                    color: HOME.inkMuted,
                    fontSize: "0.92rem",
                    lineHeight: 1.55,
                    px: 0.5,
                  }}
                >
                  Enter the email on your account and we&apos;ll email you a new temporary password to sign in with.
                </Typography>
              </Box>

              <Box
                component="form"
                noValidate
                onSubmit={handleForgotSubmit}
                sx={{ display: "flex", flexDirection: "column", gap: 2 }}
              >
                <Box>
                  <Typography component="label" htmlFor="forgot-email" sx={labelSx}>
                    Email address
                  </Typography>
                  <TextField
                    id="forgot-email"
                    type="email"
                    fullWidth
                    autoFocus
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={forgotEmail}
                    onChange={(e) => {
                      setForgotEmail(e.target.value);
                      if (forgotError) setForgotError("");
                    }}
                    error={Boolean(forgotError)}
                    helperText={forgotError || " "}
                    FormHelperTextProps={{
                      sx: {
                        mx: 0.5,
                        mt: 0.6,
                        minHeight: 18,
                        fontFamily: HOME.fontBody,
                        fontSize: "0.78rem",
                        fontWeight: forgotError ? 600 : 400,
                      },
                    }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <EmailOutlined sx={{ color: HOME.inkSoft, fontSize: 20 }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      ...fieldSx,
                      "& .MuiFormHelperText-root": {
                        color: forgotError ? "#c62828" : "transparent",
                      },
                    }}
                  />
                </Box>

                <Button
                  type="submit"
                  fullWidth
                  disabled={forgotLoading}
                  endIcon={
                    forgotLoading ? (
                      <CircularProgress size={18} color="inherit" />
                    ) : (
                      <ArrowForward sx={{ fontSize: 18 }} />
                    )
                  }
                  sx={{
                    textTransform: "none",
                    fontWeight: 800,
                    fontFamily: HOME.fontBody,
                    fontSize: "0.95rem",
                    borderRadius: "12px",
                    py: 1.35,
                    color: "#fff",
                    background: `linear-gradient(135deg, ${HOME.green} 0%, #0E3D73 100%)`,
                    boxShadow: "0 14px 32px rgba(27,94,168,0.28)",
                    transition: "transform 0.2s ease, box-shadow 0.2s ease",
                    "&:hover": {
                      background: `linear-gradient(135deg, #0E3D73 0%, ${HOME.green} 100%)`,
                      transform: "translateY(-1px)",
                      boxShadow: "0 18px 36px rgba(27,94,168,0.34)",
                    },
                    "&.Mui-disabled": {
                      bgcolor: "rgba(27,94,168,0.45)",
                      color: "#fff",
                    },
                  }}
                >
                  {forgotLoading ? "Sending…" : "Send new password"}
                </Button>

                <Button
                  type="button"
                  onClick={closeForgot}
                  disabled={forgotLoading}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    fontFamily: HOME.fontBody,
                    fontSize: "0.88rem",
                    color: HOME.inkSoft,
                    bgcolor: "transparent",
                    "&:hover": {
                      bgcolor: "rgba(11,31,58,0.04)",
                      color: HOME.navyDeep,
                    },
                  }}
                >
                  Back to sign in
                </Button>
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={toast.severity === "success" ? 2200 : 3800}
        onClose={closeToast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{
          bottom: { xs: 20, sm: 28 },
          "& .MuiSnackbarContent-root": { p: 0 },
        }}
      >
        <Alert
          onClose={closeToast}
          severity={toast.severity}
          variant="filled"
          iconMapping={{
            success: <CheckCircleOutlineRounded sx={{ fontSize: 18 }} />,
            error: <ErrorOutlineRounded sx={{ fontSize: 18 }} />,
            warning: <InfoOutlined sx={{ fontSize: 18 }} />,
            info: <InfoOutlined sx={{ fontSize: 18 }} />,
          }}
          sx={{
            minWidth: { xs: "min(92vw, 360px)", sm: 340 },
            maxWidth: 420,
            alignItems: "center",
            py: 0.55,
            px: 1.25,
            borderRadius: "14px",
            fontFamily: HOME.fontBody,
            fontSize: "0.78rem",
            fontWeight: 650,
            letterSpacing: "0.01em",
            lineHeight: 1.35,
            boxShadow: "0 16px 40px rgba(6, 20, 40, 0.28)",
            border: "1px solid rgba(255,255,255,0.12)",
            bgcolor:
              toast.severity === "success"
                ? HOME.navyDeep
                : toast.severity === "error"
                  ? "#8B1E2D"
                  : toast.severity === "warning"
                    ? HOME.gold
                    : HOME.green,
            color: "#fff",
            "& .MuiAlert-icon": {
              color: toast.severity === "warning" ? "#fff" : HOME.gold,
              opacity: 0.95,
              py: 0,
              mr: 1,
            },
            "& .MuiAlert-message": {
              py: 0.35,
              pr: 0.5,
            },
            "& .MuiAlert-action": {
              pt: 0,
              pr: 0.25,
              alignItems: "center",
            },
            "& .MuiIconButton-root": {
              color: "rgba(255,255,255,0.72)",
              p: 0.5,
              "&:hover": { color: "#fff", bgcolor: "rgba(255,255,255,0.08)" },
            },
          }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
