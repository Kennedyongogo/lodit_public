import React, { useEffect, useRef, useState } from "react";
import { Typography, Box, Button, Stack, useMediaQuery, useTheme } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import { useNavigate } from "react-router-dom";
import { BRAND } from "../../brand";
import { HOME } from "./homeShared";

/** Single shipped hero asset — keep in sync with index.html poster preload. */
const HERO_VIDEO_SRC = "/videos/lodit-services-overview.mp4";
const HERO_POSTER_SRC = "/videos/lodit-services-overview-poster.jpg";
const HERO_VIDEO_ALT =
  "LODIT logistics services overview — marketplace booking, cargo intelligence, vehicle matching, pricing, delivery, fleet tools, enterprise logistics, and analytics";

const HERO_FEATURES = [
  {
    icon: PhotoCameraRoundedIcon,
    title: "Capture & Quote",
    subtitle: "Photo cargo, get intelligent pricing",
  },
  {
    icon: HubRoundedIcon,
    title: "Smart Matching",
    subtitle: "Verified vehicles for every load",
  },
  {
    icon: RouteRoundedIcon,
    title: "Book & Track",
    subtitle: "Follow delivery until it arrives",
  },
];

const HERO_STATS = [
  {
    value: "8",
    label: "Core Services",
    description: "From booking to fleet intelligence",
    icon: LocalShippingRoundedIcon,
  },
  {
    value: "AI",
    label: "Cargo Intelligence",
    description: "Estimate size, weight and vehicle fit",
    icon: InsightsRoundedIcon,
  },
  {
    value: "B2B",
    label: "Enterprise Ready",
    description: "Bulk moves, spend control and reports",
    icon: BusinessRoundedIcon,
  },
];

const primaryCtaSx = {
  textTransform: "uppercase",
  fontFamily: HOME.fontBody,
  fontWeight: 700,
  fontSize: { xs: "0.72rem", md: "0.76rem" },
  letterSpacing: "0.05em",
  color: "#fff",
  bgcolor: BRAND.gold,
  borderRadius: "12px",
  px: { xs: 2, md: 2.75 },
  py: { xs: 1, md: 1.15 },
  boxShadow: "0 10px 24px rgba(241, 90, 34, 0.35)",
  transition: "transform 0.25s ease, box-shadow 0.25s ease, background-color 0.25s ease",
  "&:hover": {
    bgcolor: BRAND.goldMuted,
    transform: "translateY(-3px)",
    boxShadow: "0 16px 32px rgba(241, 90, 34, 0.45)",
  },
};

const secondaryCtaSx = {
  textTransform: "none",
  fontFamily: HOME.fontBody,
  fontWeight: 700,
  fontSize: { xs: "0.8rem", md: "0.85rem" },
  color: BRAND.navy,
  bgcolor: "#fff",
  border: `2px solid ${BRAND.navy}`,
  borderRadius: "12px",
  px: { xs: 2, md: 2.5 },
  py: { xs: 0.95, md: 1.05 },
  transition: "transform 0.25s ease, color 0.25s ease, border-color 0.25s ease, background-color 0.25s ease",
  "&:hover": {
    bgcolor: "#fff",
    color: BRAND.gold,
    borderColor: BRAND.gold,
    transform: "translateY(-3px)",
  },
};

function HeroVideo() {
  const videoRef = useRef(null);
  const [videoReady, setVideoReady] = useState(false);
  const saveData =
    typeof navigator !== "undefined" && Boolean(navigator.connection?.saveData);

  useEffect(() => {
    if (saveData) return undefined;

    const video = videoRef.current;
    if (!video) return undefined;

    const handlePlaying = () => {
      setVideoReady(true);
    };

    const tryPlay = () => {
      const playPromise = video.play();
      if (playPromise?.catch) playPromise.catch(() => {});
    };

    if (video.readyState >= 2) tryPlay();
    video.addEventListener("loadeddata", tryPlay);
    video.addEventListener("canplay", tryPlay);
    video.addEventListener("playing", handlePlaying);

    return () => {
      video.removeEventListener("loadeddata", tryPlay);
      video.removeEventListener("canplay", tryPlay);
      video.removeEventListener("playing", handlePlaying);
    };
  }, [saveData]);

  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        bgcolor: BRAND.navyDeep,
      }}
    >
      <Box
        component="img"
        src={HERO_POSTER_SRC}
        alt=""
        aria-hidden
        sx={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
          display: "block",
          opacity: videoReady ? 0 : 1,
          transition: "opacity 0.35s ease",
        }}
      />
      {!saveData ? (
        <Box
          component="video"
          ref={videoRef}
          src={HERO_VIDEO_SRC}
          poster={HERO_POSTER_SRC}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-label={HERO_VIDEO_ALT}
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            display: "block",
            opacity: videoReady ? 1 : 0,
            transition: "opacity 0.35s ease",
          }}
        />
      ) : null}
    </Box>
  );
}

/**
 * Desktop-only layered curved split (md+).
 * Orange rim → navy curved panel → video with matching left curve.
 */
function HeroDesktopCurvedSplit({ children }) {
  return (
    <Box
      sx={{
        display: { xs: "none", md: "block" },
        position: "absolute",
        inset: 0,
        zIndex: 1,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          position: "absolute",
          top: "-10%",
          right: 0,
          bottom: "-10%",
          width: "56%",
          bgcolor: BRAND.gold,
          borderRadius: "100% 0 0 100%",
          boxShadow: `-8px 0 28px rgba(241, 90, 34, 0.4)`,
        }}
      />

      <Box
        sx={{
          position: "absolute",
          top: "-10%",
          right: 0,
          bottom: "-10%",
          width: "55.2%",
          bgcolor: BRAND.navyDeep,
          borderRadius: "100% 0 0 100%",
        }}
      />

      <Box
        sx={{
          position: "absolute",
          top: "-6%",
          right: 0,
          bottom: "-6%",
          width: "53.5%",
          bgcolor: BRAND.navy,
          borderRadius: "100% 0 0 100%",
          opacity: 0.55,
        }}
      />

      <Box
        sx={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: "47%",
          borderRadius: "100% 0 0 100%",
          overflow: "hidden",
          boxShadow: "0 32px 64px rgba(6, 20, 40, 0.35)",
          pointerEvents: "auto",
          bgcolor: BRAND.navyDeep,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

function HeroFeatureItem({ icon: Icon, title, subtitle }) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: 1, md: 1.25 },
        flex: 1,
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          width: { xs: 34, md: 44 },
          height: { xs: 34, md: 44 },
          borderRadius: "50%",
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          bgcolor: "rgba(241, 90, 34, 0.1)",
          color: BRAND.gold,
        }}
      >
        <Icon sx={{ fontSize: { xs: 18, md: 22 } }} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1, pr: { xs: 0.35, md: 0 } }}>
        <Typography
          sx={{
            fontFamily: HOME.fontBody,
            fontWeight: 800,
            fontSize: { xs: "0.58rem", md: "0.7rem" },
            color: HOME.ink,
            lineHeight: 1.2,
            mb: 0.15,
            letterSpacing: { xs: "0.01em", md: "0.03em" },
            textTransform: "uppercase",
            overflowWrap: "break-word",
          }}
        >
          {title}
        </Typography>
        <Typography
          sx={{
            fontFamily: HOME.fontBody,
            fontSize: { xs: "0.58rem", md: "0.68rem" },
            fontWeight: 600,
            color: HOME.inkSoft,
            lineHeight: 1.3,
            display: { xs: "-webkit-box", md: "block" },
            WebkitLineClamp: { xs: 2, md: "unset" },
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            overflowWrap: "break-word",
          }}
        >
          {subtitle}
        </Typography>
      </Box>
    </Box>
  );
}

function HeroStatItem({ stat, showBorder }) {
  const Icon = stat.icon;
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: 0.75, sm: 1, md: 1.5 },
        px: { xs: 1, sm: 1.5, md: 2.5, lg: 3 },
        py: { xs: 1.1, md: 0 },
        borderLeft: showBorder ? "1px solid rgba(255,255,255,0.14)" : "none",
        height: "100%",
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          width: { xs: 28, sm: 32, md: 40 },
          height: { xs: 28, sm: 32, md: 40 },
          borderRadius: "50%",
          flexShrink: 0,
          display: { xs: "none", sm: "grid" },
          placeItems: "center",
          bgcolor: "rgba(255,255,255,0.07)",
          border: "1px solid rgba(255,255,255,0.12)",
          color: BRAND.gold,
        }}
      >
        <Icon sx={{ fontSize: { sm: 16, md: 20 } }} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1, overflow: "hidden" }}>
        <Typography
          sx={{
            fontFamily: HOME.fontDisplay,
            fontSize: { xs: "1rem", sm: "1.25rem", md: "1.65rem" },
            fontWeight: 800,
            color: BRAND.gold,
            lineHeight: 1,
            mb: 0.1,
          }}
        >
          {stat.value}
        </Typography>
        <Typography
          sx={{
            fontFamily: HOME.fontBody,
            fontSize: { xs: "0.48rem", sm: "0.52rem", md: "0.58rem" },
            fontWeight: 700,
            color: "#fff",
            letterSpacing: { xs: "0.02em", md: "0.05em" },
            textTransform: "uppercase",
            mb: 0.1,
            lineHeight: 1.15,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {stat.label}
        </Typography>
        <Typography
          sx={{
            display: { xs: "none", md: "block" },
            fontFamily: HOME.fontBody,
            fontSize: { md: "0.68rem" },
            color: "rgba(255,255,255,0.75)",
            lineHeight: 1.25,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {stat.description}
        </Typography>
      </Box>
    </Box>
  );
}

export default function HeroSection() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));

  useEffect(() => {
    const heroSection = document.getElementById("hero-section");
    if (!heroSection) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const visible = entry.isIntersecting && entry.intersectionRatio > 0.2;
          const scrollY = window.scrollY;
          const isAtTop = scrollY <= 20;
          window.dispatchEvent(
            new CustomEvent("heroVisibilityChange", {
              detail: { isVisible: visible && isAtTop, intersectionRatio: entry.intersectionRatio, scrollY },
            })
          );
        });
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.5, 0.7, 1.0], rootMargin: "0px" }
    );

    observer.observe(heroSection);

    const t = window.setTimeout(() => {
      const rect = heroSection.getBoundingClientRect();
      const isInView = rect.top < window.innerHeight && rect.bottom > 0;
      const isAtTop = window.scrollY <= 20;
      window.dispatchEvent(
        new CustomEvent("heroVisibilityChange", {
          detail: { isVisible: isInView && isAtTop, intersectionRatio: isInView ? 1 : 0, scrollY: window.scrollY },
        })
      );
    }, 200);

    return () => {
      observer.disconnect();
      window.clearTimeout(t);
    };
  }, []);

  return (
    <Box
      id="hero-section"
      sx={{
        position: "relative",
        width: "100%",
        bgcolor: "#fff",
        height: { xs: "auto", md: "100vh" },
        minHeight: { xs: "100svh", md: "100vh" },
        maxHeight: { xs: "none", md: "100vh" },
        display: "flex",
        flexDirection: "column",
        overflow: { xs: "visible", md: "hidden" },
        "@supports (height: 100svh)": {
          height: { xs: "auto", md: "100svh" },
          minHeight: { xs: "100svh", md: "100svh" },
          maxHeight: { xs: "none", md: "100svh" },
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          flex: { xs: "1 1 auto", md: 1 },
          minHeight: { xs: 0, md: 0 },
          display: "flex",
          flexDirection: "column",
          bgcolor: { xs: "transparent", md: "#fff" },
        }}
      >
        {isDesktop ? (
          <HeroDesktopCurvedSplit>
            <HeroVideo />
          </HeroDesktopCurvedSplit>
        ) : null}

        <Box
          sx={{
            position: "relative",
            zIndex: 3,
            flex: { xs: "1 1 auto", md: 1 },
            minHeight: 0,
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
          }}
        >
          <Box
            sx={{
              position: "relative",
              flex: { xs: "0 0 auto", md: "0 0 46%" },
              height: { md: "100%" },
              pt: { xs: "88px", sm: "92px", md: "108px" },
              pb: { xs: 1.5, md: 1.5 },
              pl: { xs: 2, sm: 2.5, md: "clamp(40px, 5vw, 80px)" },
              pr: { xs: 2, sm: 2.5, md: 2 },
              zIndex: 2,
              display: "flex",
              alignItems: { xs: "flex-start", md: "center" },
              background: {
                xs: `
                  linear-gradient(180deg, #ffffff 0%, #f7f9fc 100%),
                  radial-gradient(circle at top left, rgba(241, 90, 34, 0.06), transparent 55%)
                `,
                md: "transparent",
              },
            }}
          >
            <Box sx={{ maxWidth: { xs: "100%", md: 500 }, width: "100%" }}>
              <Typography
                sx={{
                  fontFamily: HOME.fontBody,
                  fontSize: { xs: "0.55rem", sm: "0.58rem", md: "0.65rem" },
                  fontWeight: 700,
                  color: BRAND.gold,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  mb: { xs: 0.75, md: 1.25 },
                }}
              >
                Capture · Book · Move · Track
              </Typography>

              <Typography
                component="h1"
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontSize: { xs: "1.55rem", sm: "1.85rem", md: "clamp(2rem, 3.2vw, 52px)" },
                  fontWeight: 800,
                  lineHeight: 1.08,
                  letterSpacing: { md: "-1.2px" },
                  color: BRAND.navy,
                  mb: { xs: 1, md: 1.5 },
                }}
              >
                Intelligent logistics for a{" "}
                <Box component="span" sx={{ color: BRAND.gold }}>
                  faster Kenya
                </Box>
              </Typography>

              <Box
                sx={{
                  width: { xs: 44, md: 56 },
                  height: 3,
                  bgcolor: BRAND.gold,
                  borderRadius: 4,
                  mb: { xs: 1, md: 1.5 },
                }}
              />

              <Typography
                sx={{
                  fontFamily: HOME.fontBody,
                  fontSize: { xs: "0.78rem", sm: "0.85rem", md: "0.9rem" },
                  fontWeight: 500,
                  color: HOME.inkMuted,
                  lineHeight: 1.5,
                  maxWidth: 420,
                  display: "-webkit-box",
                  WebkitLineClamp: { xs: 3, md: 3 },
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                Photograph your goods, get an intelligent quotation, book a verified vehicle, and track delivery — while transporters see exact costs and profit.
              </Typography>

              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: { xs: 1.5, md: 2.5 } }}
              >
                <Button
                  variant="contained"
                  endIcon={<ArrowForwardIcon sx={{ fontSize: "1.1rem !important" }} />}
                  onClick={() => navigate("/login")}
                  sx={primaryCtaSx}
                >
                  Book Transport
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<LocalShippingRoundedIcon sx={{ fontSize: "1rem !important" }} />}
                  onClick={() => navigate("/about-us")}
                  sx={secondaryCtaSx}
                >
                  How LODIT Works
                </Button>
              </Stack>
            </Box>
          </Box>

          {!isDesktop ? (
            <Box
              sx={{
                position: "relative",
                flex: "1 1 38%",
                minHeight: { xs: 180, sm: 220 },
                bgcolor: BRAND.navyDeep,
                overflow: "hidden",
              }}
            >
              <Box
                sx={{
                  position: "absolute",
                  top: 12,
                  right: 12,
                  bottom: 12,
                  left: 12,
                  borderRadius: "14px",
                  overflow: "hidden",
                  boxShadow: "0 16px 36px rgba(6, 20, 40, 0.28)",
                  bgcolor: BRAND.navyDeep,
                }}
              >
                <HeroVideo />
              </Box>
            </Box>
          ) : null}
        </Box>

        <Box
          sx={{
            position: "relative",
            zIndex: 6,
            flexShrink: 0,
            mx: { xs: 1.5, md: "clamp(32px, 5vw, 80px)" },
            mt: { xs: -1.5, md: 0 },
            mb: { xs: 1.25, md: 1 },
            bgcolor: "#fff",
            borderRadius: { xs: "18px", md: "28px" },
            pl: { xs: 1.5, md: 3 },
            pr: { xs: 2, md: 3 },
            py: { xs: 1.25, md: 1.75 },
            boxShadow: "0 16px 40px rgba(11, 31, 58, 0.12)",
            border: "1px solid rgba(11, 31, 58, 0.06)",
            display: "flex",
            flexDirection: "row",
            gap: { xs: 1.25, md: 3 },
            overflow: "hidden",
          }}
        >
          {HERO_FEATURES.map((feature) => (
            <HeroFeatureItem key={feature.title} {...feature} />
          ))}
        </Box>
      </Box>

      <Box
        sx={{
          position: "relative",
          zIndex: 3,
          flexShrink: 0,
          bgcolor: BRAND.navyDeep,
          height: { xs: 76, sm: 80, md: 88 },
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        {HERO_STATS.map((stat, index) => (
          <HeroStatItem key={stat.label} stat={stat} showBorder={index > 0} />
        ))}
      </Box>
    </Box>
  );
}
