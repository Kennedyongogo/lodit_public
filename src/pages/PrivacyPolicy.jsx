import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Box, Chip, IconButton, Stack, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import FolderSharedOutlinedIcon from "@mui/icons-material/FolderSharedOutlined";
import TrackChangesOutlinedIcon from "@mui/icons-material/TrackChangesOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import { BRAND } from "../brand";
import { HOME } from "../components/Home/homeShared";

const SECTIONS = [
  {
    icon: FolderSharedOutlinedIcon,
    title: "What we collect",
    body:
      "Your name, phone number and email; your business or driver details; vehicle and document details for drivers; pickup and drop-off addresses, landmarks and map coordinates; booking, payment and delivery records; and the proof of delivery (receiver name, photo, and confirmation code).",
  },
  {
    icon: TrackChangesOutlinedIcon,
    title: "Why we use it",
    body:
      "To match you with transport, show live tracking, take payments, issue invoices with VAT, send booking and delivery messages by SMS and in the app, handle insurance claims and disputes, and keep drivers and customers safe.",
  },
  {
    icon: PaymentsOutlinedIcon,
    title: "Payments",
    body:
      "Payments are made through M-Pesa. We keep the M-Pesa receipt number and amount, not your PIN.",
  },
  {
    icon: LocationOnOutlinedIcon,
    title: "Location",
    body:
      "Drivers share live GPS while they are on duty so customers can track deliveries. Customers share pickup and drop-off points for quotes and routes. Location is not used for advertising.",
  },
  {
    icon: ShareOutlinedIcon,
    title: "Who we share with",
    body:
      "Your driver sees your name and the pickup and drop-off details for jobs they accept. Payment providers, SMS providers and the tax authority (for e-invoices) receive only what they need to do their part.",
  },
  {
    icon: GavelOutlinedIcon,
    title: "Your rights",
    body:
      "You can download a copy of your data from My deliveries, record your consent, or request deletion. Deletion requests are reviewed by our team. Some records, such as invoices and payment history, must be kept for tax and audit reasons.",
  },
  {
    icon: LockOutlinedIcon,
    title: "Keeping your data safe",
    body:
      "Access is limited by role. Data is backed up regularly. Delivery confirmation codes are shown only to the customer and entered by the driver at drop-off.",
  },
  {
    icon: MailOutlineRoundedIcon,
    title: "Contact",
    body:
      "Questions about your data? Use the Contact section on the LODIT website. We will respond within 30 days.",
  },
];

export default function PrivacyPolicy() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleBack = () => {
    if (location.state?.from) {
      navigate(location.state.from);
      return;
    }
    if (window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      if (user?.role === "customer") {
        navigate("/customer/deliveries");
        return;
      }
      if (user?.role === "driver") {
        navigate("/driver");
        return;
      }
    } catch {
      // ignore storage parse error
    }
    navigate("/");
  };

  return (
    <Box
      sx={{
        width: "100%",
        minHeight: "calc(100dvh - 64px)",
        bgcolor: HOME.warmWhite,
        p: { xs: "14px", sm: "19px" },
        boxSizing: "border-box",
        fontFamily: HOME.fontBody,
      }}
    >
      {/* Hero Banner */}
      <Box
        sx={{
          width: "100%",
          borderRadius: 3.5,
          p: { xs: 2.5, sm: 3.5, md: 4 },
          mb: 2.5,
          color: "#fff",
          background: `linear-gradient(135deg, ${BRAND.navyDeep} 0%, ${BRAND.navy} 60%, #16355F 100%)`,
          boxShadow: "0 16px 36px rgba(7, 20, 38, 0.16)",
          position: "relative",
          overflow: "hidden",
          "&::after": {
            content: '""',
            position: "absolute",
            top: -60,
            right: -40,
            width: 240,
            height: 240,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(241,90,34,0.28) 0%, rgba(241,90,34,0) 70%)",
            pointerEvents: "none",
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="flex-start"
          spacing={1}
          sx={{ position: "relative", zIndex: 1 }}
        >
          <IconButton
            onClick={handleBack}
            aria-label="Go back"
            size="small"
            sx={{
              mt: { xs: 0.35, sm: 0.55 },
              color: "#fff",
              bgcolor: "rgba(255,255,255,0.12)",
              border: "1px solid rgba(255,255,255,0.2)",
              "&:hover": {
                bgcolor: "rgba(255,255,255,0.22)",
              },
            }}
          >
            <ArrowBackRoundedIcon fontSize="small" />
          </IconButton>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              flexWrap="wrap"
              useFlexGap
              spacing={1.25}
              sx={{ mb: 0.9 }}
            >
              <Typography
                component="h1"
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 800,
                  fontSize: { xs: "1.6rem", sm: "2rem", md: "2.35rem" },
                  lineHeight: 1.12,
                  letterSpacing: "-0.02em",
                }}
              >
                Privacy Policy
              </Typography>
              <Chip
                icon={<ShieldOutlinedIcon sx={{ fontSize: "1rem !important", color: "#fed7aa !important" }} />}
                label="Kenya Data Protection Act, 2019"
                size="small"
                sx={{
                  bgcolor: "rgba(241,90,34,0.22)",
                  color: "#fed7aa",
                  border: "1px solid rgba(241,90,34,0.35)",
                  fontWeight: 700,
                  fontSize: "0.74rem",
                }}
              />
            </Stack>
            <Typography
              sx={{
                color: "rgba(255,255,255,0.78)",
                fontSize: { xs: "0.9rem", sm: "0.98rem" },
                maxWidth: 760,
                lineHeight: 1.55,
              }}
            >
              This explains how LODIT collects and uses personal information, in line with Kenya&apos;s Data Protection Act, 2019.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {/* Responsive Edge-to-Edge Policy Grid */}
      <Box
        sx={{
          width: "100%",
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(2, minmax(0, 1fr))",
            xl: "repeat(4, minmax(0, 1fr))",
          },
          gap: { xs: 1.75, sm: 2.25 },
        }}
      >
        {SECTIONS.map((section, idx) => {
          const Icon = section.icon;
          return (
            <Box
              key={section.title}
              sx={{
                bgcolor: "#fff",
                borderRadius: 3,
                border: `1px solid ${HOME.border}`,
                p: { xs: 2.25, sm: 2.75 },
                boxShadow: "0 8px 24px rgba(11, 31, 58, 0.05)",
                display: "flex",
                flexDirection: "column",
                gap: 1.25,
                transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  boxShadow: "0 14px 32px rgba(11, 31, 58, 0.09)",
                  borderColor: "rgba(241, 90, 34, 0.35)",
                },
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2.25,
                    display: "grid",
                    placeItems: "center",
                    bgcolor: "rgba(241, 90, 34, 0.1)",
                    color: BRAND.gold,
                    flexShrink: 0,
                  }}
                >
                  <Icon fontSize="small" />
                </Box>
                <Typography
                  sx={{
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    color: HOME.inkSoft,
                    letterSpacing: "0.08em",
                  }}
                >
                  0{idx + 1}
                </Typography>
              </Stack>

              <Typography
                component="h2"
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 800,
                  color: BRAND.navy,
                  fontSize: { xs: "1.02rem", sm: "1.08rem" },
                  lineHeight: 1.25,
                }}
              >
                {section.title}
              </Typography>

              <Typography
                sx={{
                  color: HOME.inkMuted,
                  fontSize: "0.88rem",
                  lineHeight: 1.65,
                }}
              >
                {section.body}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
