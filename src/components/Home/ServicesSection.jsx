import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Typography, Stack, keyframes, IconButton, Chip, Button } from "@mui/material";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import AssignmentTurnedInRoundedIcon from "@mui/icons-material/AssignmentTurnedInRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import { HOME } from "./homeShared";
import { HomeSectionShell } from "./homeUi";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: translateY(0); }
`;

// On xs the gap must equal the scroller's side padding so neighbouring cards
// sit fully off-screen and only one card is visible at a time.
const GAP_PX = { xs: 16, sm: 16, md: 20 };

const SERVICES = [
  {
    key: "marketplace-booking",
    title: "Marketplace Booking",
    subtitle: "Compare quotes and book verified transporters.",
    imageSrc: "/images/services/real/marketplace-booking.jpg",
    icon: LocalShippingRoundedIcon,
  },
  {
    key: "cargo-intelligence",
    title: "Cargo Intelligence",
    subtitle: "Photo-based cargo assessment and intelligent estimates.",
    imageSrc: "/images/services/real/cargo-intelligence.jpg",
    icon: PhotoCameraRoundedIcon,
  },
  {
    key: "vehicle-matching",
    title: "Vehicle Matching",
    subtitle: "Find the right vehicle for the load and route.",
    imageSrc: "/images/services/real/vehicle-matching.jpg",
    icon: VerifiedRoundedIcon,
  },
  {
    key: "dynamic-pricing",
    title: "Dynamic Pricing",
    subtitle: "Transparent pricing based on distance and costs.",
    imageSrc: "/images/services/real/dynamic-pricing.jpg",
    icon: RouteRoundedIcon,
  },
  {
    key: "delivery-management",
    title: "Delivery Management",
    subtitle: "Tracking, updates, and proof of delivery.",
    imageSrc: "/images/services/real/delivery-management.jpg",
    icon: AssignmentTurnedInRoundedIcon,
  },
  {
    key: "driver-fleet-tools",
    title: "Driver & Fleet Tools",
    subtitle: "Availability, documents, and earnings for transporters.",
    imageSrc: "/images/services/real/driver-fleet-tools.jpg",
    icon: HubRoundedIcon,
  },
  {
    key: "enterprise-logistics",
    title: "Enterprise Logistics",
    subtitle: "Bulk requests, accounts, and spend reporting.",
    imageSrc: "/images/services/real/enterprise-logistics.jpg",
    icon: BusinessRoundedIcon,
  },
  {
    key: "fleet-intelligence",
    title: "Fleet Intelligence",
    subtitle: "Analytics that improve utilization and performance.",
    imageSrc: "/images/services/real/fleet-intelligence.jpg",
    icon: InsightsRoundedIcon,
  },
];

function ServiceCard({ service, index, onRequestQuote }) {
  const Icon = service.icon;
  const [imgOk, setImgOk] = useState(true);
  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRadius: "22px",
        border: `2px solid ${HOME.border}`,
        bgcolor: "#fff",
        overflow: "hidden",
        boxShadow: "0 10px 30px -18px rgba(8,22,43,0.18)",
        transition: "box-shadow 0.45s ease, border-color 0.45s ease, transform 0.45s ease",
        "@media (prefers-reduced-motion: no-preference)": {
          animation: `${fadeUp} 0.55s ease both`,
          animationDelay: `${Math.min(index, 8) * 0.06}s`,
        },
        "&:hover": {
          transform: "translateY(-5px)",
          boxShadow: HOME.shadowMd,
          borderColor: HOME.borderGold,
          "& .service-photo": { transform: "scale(1.06)" },
          "& .service-accent": { transform: "scaleX(1)" },
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          width: "100%",
          aspectRatio: "5 / 4",
          overflow: "hidden",
          bgcolor: HOME.navyDeep,
        }}
      >
        {imgOk ? (
          <Box
            className="service-photo"
            component="img"
            src={service.imageSrc}
            alt={service.title}
            onError={() => setImgOk(false)}
            sx={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
              display: "block",
              transition: "transform 0.5s ease",
            }}
          />
        ) : (
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              bgcolor: "linear-gradient(145deg, rgba(241,90,34,0.18), rgba(11,31,58,0.88))",
              transition: "transform 0.5s ease",
              "& .fallback-icon": { fontSize: 44 },
            }}
          >
            <Icon className="fallback-icon" sx={{ color: HOME.gold }} />
          </Box>
        )}
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(6,20,40,0.06) 0%, transparent 34%, rgba(6,20,40,0.5) 70%, rgba(6,20,40,0.88) 100%)",
            pointerEvents: "none",
          }}
        />

        <Stack
          direction="row"
          spacing={0.8}
          alignItems="center"
          sx={{
            position: "absolute",
            top: 12,
            left: 12,
            zIndex: 1,
            px: 1.2,
            py: 0.55,
            borderRadius: "999px",
            bgcolor: "rgba(6,20,40,0.5)",
            backdropFilter: "blur(6px)",
            border: "1px solid rgba(255,255,255,0.22)",
          }}
        >
          <Icon sx={{ fontSize: 16, color: HOME.gold }} />
          <Typography
            sx={{
              fontFamily: HOME.fontBody,
              fontWeight: 800,
              fontSize: "0.72rem",
              color: "#fff",
              letterSpacing: "0.04em",
              whiteSpace: "nowrap",
            }}
          >
            Service
          </Typography>
        </Stack>

        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, px: 2, pb: 1.6, zIndex: 1 }}>
          <Box
            className="service-accent"
            sx={{
              width: 44,
              height: 3,
              borderRadius: 2,
              mb: 0.9,
              background: HOME.goldGradient,
              transform: "scaleX(0.55)",
              transformOrigin: "left",
              transition: "transform 0.35s ease",
            }}
          />
          <Typography
            component="h3"
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: { xs: "1.12rem", sm: "1.3rem" },
              color: "#fff",
              lineHeight: 1.15,
              letterSpacing: "-0.01em",
              textShadow: "0 1px 8px rgba(0,0,0,0.35)",
            }}
          >
            {service.title}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ px: 2, py: 1.55, display: "flex", flexDirection: "column", gap: 1, mt: "auto" }}>
        <Typography
          sx={{
            fontFamily: HOME.fontBody,
            fontWeight: 600,
            fontSize: "0.85rem",
            color: HOME.inkMuted,
            lineHeight: 1.45,
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {service.subtitle}
        </Typography>

        <Button
          onClick={onRequestQuote}
          variant="contained"
          disableElevation
          sx={{
            alignSelf: "flex-start",
            borderRadius: "999px",
            bgcolor: HOME.heroSplitGreenDark,
            color: "#fff",
            px: 2.2,
            py: 1,
            textTransform: "none",
            fontWeight: 800,
            boxShadow: HOME.shadowSm,
            "&:hover": {
              bgcolor: HOME.heroSplitGreen,
              boxShadow: HOME.shadowMd,
            },
          }}
        >
          Request a quote
        </Button>
      </Box>
    </Box>
  );
}

function NavArrow({ direction, onClick, disabled }) {
  return (
    <IconButton
      onClick={onClick}
      disabled={disabled}
      aria-label={direction === "prev" ? "Previous services" : "Next services"}
      sx={{
        width: { xs: 40, md: 48 },
        height: { xs: 40, md: 48 },
        flexShrink: 0,
        bgcolor: HOME.heroSplitGreenDark,
        color: "#fff",
        border: "1px solid rgba(255,255,255,0.2)",
        boxShadow: "0 10px 28px -10px rgba(27,94,168,0.55)",
        "&:hover": { bgcolor: HOME.heroSplitGreen },
        "&.Mui-disabled": {
          bgcolor: "rgba(11,31,58,0.25)",
          color: "rgba(255,255,255,0.7)",
        },
      }}
    >
      {direction === "prev" ? (
        <ArrowBackIosNewIcon sx={{ fontSize: 18 }} />
      ) : (
        <ArrowForwardIosIcon sx={{ fontSize: 18 }} />
      )}
    </IconButton>
  );
}

export default function ServicesSection() {
  const navigate = useNavigate();
  const scrollerRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  // Arrows activate whenever the cards overflow the visible area.
  const [carouselEnabled, setCarouselEnabled] = useState(false);

  const updateArrowState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      setCarouselEnabled(false);
      setCanPrev(false);
      setCanNext(false);
      return;
    }

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 4) {
      setCarouselEnabled(false);
      setCanPrev(false);
      setCanNext(false);
      return;
    }

    setCarouselEnabled(true);
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;

    updateArrowState();
    el.addEventListener("scroll", updateArrowState, { passive: true });
    window.addEventListener("resize", updateArrowState);

    return () => {
      el.removeEventListener("scroll", updateArrowState);
      window.removeEventListener("resize", updateArrowState);
    };
  }, [updateArrowState]);

  const scrollByPage = (dir) => {
    if (!carouselEnabled) return;
    const el = scrollerRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.92;
    el.scrollBy({ left: dir * amount, behavior: "smooth" });
  };

  return (
    <HomeSectionShell
      id="services"
      bg={{ bgcolor: HOME.cream }}
      sx={{
        width: "100%",
        pt: { xs: 2.5, md: 3.5 },
        pb: { xs: 1, md: 1.25 },
        px: 0,
      }}
    >
      <Box
        sx={{
          width: "100%",
          px: { xs: 2, sm: 3, md: 4 },
          mb: { xs: 2, md: 2.5 },
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <Chip
          label="LODIT Services"
          sx={{
            fontWeight: 700,
            fontSize: "0.7rem",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            height: 28,
            mb: { xs: 1.25, md: 1.5 },
            bgcolor: "rgba(241, 90, 34, 0.12)",
            color: HOME.navyDeep,
            border: `1px solid ${HOME.borderGold}`,
          }}
        />

        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: { xs: 1.25, md: 1.5 },
            width: "100%",
          }}
        >
          <Typography
            component="h2"
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: { xs: "2rem", sm: "2.5rem", md: "2.85rem" },
              lineHeight: 1.1,
              color: HOME.navyDeep,
            }}
          >
            Our{" "}
            <Box component="span" sx={{ color: HOME.gold }}>
              services
            </Box>
          </Typography>

          <Typography
            sx={{
              fontFamily: HOME.fontBody,
              fontSize: { xs: "1rem", md: "1.1rem" },
              lineHeight: 1.5,
              color: HOME.inkMuted,
              textAlign: "center",
              px: { xs: 1, md: 0 },
              maxWidth: { xs: "100%", md: "none" },
              whiteSpace: { md: "nowrap" },
            }}
          >
            Explore the 8 core services that power LODIT’s AI logistics marketplace.
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: { xs: 1, sm: 1.5, md: 2 },
          px: { xs: 1.5, sm: 2.5, md: 3.5 },
        }}
      >
        <NavArrow direction="prev" disabled={!carouselEnabled || !canPrev} onClick={() => scrollByPage(-1)} />

        <Box
          ref={scrollerRef}
          sx={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            gap: { xs: `${GAP_PX.xs}px`, sm: `${GAP_PX.sm}px`, md: `${GAP_PX.md}px` },
            overflowX: carouselEnabled ? "auto" : "hidden",
            overflowY: "hidden",
            scrollSnapType: carouselEnabled ? "x mandatory" : "none",
            scrollBehavior: "smooth",
            WebkitOverflowScrolling: "touch",
            pb: 1,
            scrollbarWidth: "none",
            msOverflowStyle: "none",
            "&::-webkit-scrollbar": { display: "none" },
          }}
        >
          {SERVICES.map((s, i) => (
            <Box
              key={s.key}
              sx={{
                flex: {
                  xs: "0 0 calc(100% - 0px)",
                  sm: `0 0 calc((100% - ${GAP_PX.sm}px) / 2)`,
                  md: `0 0 calc((100% - ${GAP_PX.md * 2}px) / 3)`,
                },
                minWidth: {
                  xs: "calc(100% - 0px)",
                  sm: `calc((100% - ${GAP_PX.sm}px) / 2)`,
                  md: `calc((100% - ${GAP_PX.md * 2}px) / 3)`,
                },
                maxWidth: {
                  xs: "calc(100% - 0px)",
                  sm: `calc((100% - ${GAP_PX.sm}px) / 2)`,
                  md: `calc((100% - ${GAP_PX.md * 2}px) / 3)`,
                },
                scrollSnapAlign: "start",
              }}
            >
              <ServiceCard service={s} index={i} onRequestQuote={() => navigate("/login")} />
            </Box>
          ))}
        </Box>

        <NavArrow direction="next" disabled={!carouselEnabled || !canNext} onClick={() => scrollByPage(1)} />
      </Box>
    </HomeSectionShell>
  );
}

