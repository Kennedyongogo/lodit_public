import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  IconButton,
  Divider,
  Stack,
  Link,
} from "@mui/material";
import {
  Facebook,
  LinkedIn,
  ArrowForwardRounded,
  PhoneRounded,
  PlaceOutlined,
  EmailOutlined,
} from "@mui/icons-material";
import BrandLogoMark from "../common/BrandLogoMark";
import { HOME } from "../Home/homeShared";

const TikTokIcon = ({ sx, ...props }) => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    sx={{ width: 18, height: 18, ...sx }}
    {...props}
  >
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
  </Box>
);

const FOOTER_LINKS = [
  { label: "Home", path: "/" },
  { label: "Services", path: "/", sectionId: "services" },
  { label: "About Us", path: "/about-us" },
  { label: "Privacy Policy", path: "/privacy" },
  { label: "Login", path: "/login" },
];

const SOCIAL = [
  { icon: <Facebook fontSize="small" />, color: "#1877f2", label: "Facebook" },
  { icon: <LinkedIn fontSize="small" />, color: "#0077b5", label: "LinkedIn" },
  { icon: <TikTokIcon />, color: "#fff", label: "TikTok" },
];

const sectionLabelSx = {
  fontWeight: 800,
  fontSize: "0.62rem",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: HOME.goldMuted,
  mb: 0.55,
};

const bodySx = {
  color: "rgba(255,255,255,0.85)",
  fontWeight: 500,
  fontSize: "0.8rem",
  lineHeight: 1.4,
};

function goToLink(navigate, link) {
  if (link.sectionId) {
    if (window.location.pathname === "/") {
      const section = document.getElementById(link.sectionId);
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    navigate("/");
    window.setTimeout(() => {
      document.getElementById(link.sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return;
  }
  navigate(link.path);
}

export default function Footer() {
  const navigate = useNavigate();
  const year = new Date().getFullYear();

  return (
    <Box
      component="footer"
      sx={{
        mt: "auto",
        bgcolor: HOME.navy,
        color: "rgba(255,255,255,0.88)",
        fontFamily: HOME.fontBody,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          px: { xs: 1.5, sm: 2 },
          py: { xs: 1.5, md: 1.75 },
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "1fr 1fr",
              md: "1.3fr 0.7fr 1fr 1.1fr 0.8fr",
            },
            gap: { xs: 1.5, md: 1.5 },
            width: "100%",
            alignItems: "start",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, mb: 0.5 }}>
              <BrandLogoMark
                size={36}
                sx={{
                  height: 36,
                  width: "auto",
                  maxWidth: 140,
                  flexShrink: 0,
                  borderRadius: 1,
                  overflow: "hidden",
                  bgcolor: "#fff",
                  px: 0.5,
                  py: 0.25,
                }}
                imgSx={{
                  width: "auto",
                  height: "100%",
                  objectFit: "contain",
                  borderRadius: 1,
                }}
              />
              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 700,
                  fontSize: { xs: "0.82rem", sm: "0.88rem", md: "0.92rem" },
                  color: "#fff",
                  lineHeight: 1.15,
                  letterSpacing: "-0.02em",
                }}
              >
                {HOME.name}
              </Typography>
            </Stack>
            <Typography
              sx={{
                fontFamily: HOME.fontBody,
                fontWeight: 600,
                fontSize: "0.72rem",
                color: HOME.goldMuted,
                lineHeight: 1.3,
              }}
            >
              Smarter logistics. A faster Kenya.
            </Typography>
          </Box>

          <Box>
            <Typography sx={sectionLabelSx}>Quick links</Typography>
            <Stack spacing={0.35}>
              {FOOTER_LINKS.map((link) => (
                <Link
                  key={`${link.label}-${link.sectionId || link.path}`}
                  component="button"
                  onClick={() => goToLink(navigate, link)}
                  underline="none"
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.25,
                    color: "rgba(255,255,255,0.85)",
                    fontWeight: 600,
                    fontSize: "0.8rem",
                    lineHeight: 1.35,
                    transition: "color 0.2s ease",
                    "&:hover": { color: HOME.goldMuted },
                  }}
                >
                  {link.label}
                  <ArrowForwardRounded sx={{ fontSize: 12, opacity: 0.6 }} />
                </Link>
              ))}
            </Stack>
          </Box>

          <Box>
            <Typography sx={sectionLabelSx}>Got questions? Call us</Typography>
            <Link
              href="tel:+254704135317"
              underline="none"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.6,
                color: "#fff",
                fontWeight: 700,
                fontSize: "0.86rem",
                "&:hover": { color: HOME.goldMuted },
              }}
            >
              <PhoneRounded sx={{ fontSize: 16, color: HOME.goldMuted }} />
              0704 135317
            </Link>
          </Box>

          <Box>
            <Typography sx={sectionLabelSx}>Contact info</Typography>
            <Stack spacing={0.45}>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <PlaceOutlined sx={{ fontSize: 16, color: HOME.goldMuted }} />
                <Typography sx={bodySx}>Nairobi, Kenya</Typography>
              </Stack>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <EmailOutlined sx={{ fontSize: 16, color: HOME.goldMuted }} />
                <Link
                  href="mailto:support@loditlogistics.com"
                  underline="hover"
                  sx={{ ...bodySx, color: "#fff", fontWeight: 600 }}
                >
                  support@loditlogistics.com
                </Link>
              </Stack>
            </Stack>
          </Box>

          <Box
            sx={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: { xs: "flex-start", md: "flex-end" },
              textAlign: { xs: "left", md: "right" },
              justifySelf: { md: "end" },
            }}
          >
            <Typography sx={{ ...sectionLabelSx, width: { md: "100%" }, textAlign: { md: "right" } }}>
              Follow us
            </Typography>
            <Stack direction="row" spacing={0.5} justifyContent={{ xs: "flex-start", md: "flex-end" }}>
              {SOCIAL.map((social) => (
                <IconButton
                  key={social.label}
                  aria-label={social.label}
                  size="small"
                  sx={{
                    width: 28,
                    height: 28,
                    bgcolor: "rgba(255,255,255,0.08)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    color: "rgba(255,255,255,0.9)",
                    transition: "all 0.22s ease",
                    "&:hover": {
                      bgcolor: social.color,
                      borderColor: social.color,
                    },
                  }}
                >
                  {social.icon}
                </IconButton>
              ))}
            </Stack>
          </Box>
        </Box>

        <Divider sx={{ my: 1.15, borderColor: "rgba(255,255,255,0.12)" }} />

        <Typography sx={{ color: "rgba(255,255,255,0.65)", fontSize: "0.72rem", textAlign: "center" }}>
          © {year} {HOME.name}. All rights reserved.
        </Typography>
      </Box>
    </Box>
  );
}
