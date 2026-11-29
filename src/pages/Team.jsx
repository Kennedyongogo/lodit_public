import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Typography, Stack } from "@mui/material";
import {
  HistoryEdu,
  Business,
  CheckCircle,
  Verified,
  ArrowForward,
  LocalShippingOutlined,
  InsightsOutlined,
  HubOutlined,
} from "@mui/icons-material";
import { HOME } from "../components/Home/homeShared";
import {
  HomeSectionHeader,
  HomeSectionShell,
  HomePrimaryButton,
  HomeGhostButton,
} from "../components/Home/homeUi";
import DicedImageGrid from "../components/About/DicedImageGrid";

const SLIDE_INTERVAL_MS = 5500;

const ABOUT_IMAGES = [
  "/images/services/real/marketplace-booking.jpg",
  "/images/services/real/cargo-intelligence.jpg",
  "/images/services/real/vehicle-matching.jpg",
  "/images/services/real/delivery-management.jpg",
];

const STATS = [
  { value: "8", label: "Core services", icon: <LocalShippingOutlined /> },
  { value: "AI", label: "Intelligence first", icon: <InsightsOutlined /> },
  { value: "Kenya", label: "Launch market", icon: <HubOutlined /> },
];

function Hero({ slideIndex, onSelectSlide, imageUrls, onServices, onStart }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", lg: "1.1fr 0.9fr" },
        minHeight: { xs: "auto", lg: "calc(100svh - 80px)" },
        maxHeight: { xs: "none", lg: "calc(100svh - 80px)" },
      }}
    >
      <Box sx={{ position: "relative", minHeight: { xs: 330, sm: 420, lg: "auto" }, height: { lg: "100%" }, overflow: "hidden" }}>
        {imageUrls.map((src, i) => (
          <Box
            key={src}
            component="img"
            src={src}
            alt="LODIT logistics operations"
            sx={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: slideIndex === i ? 1 : 0,
              transform: slideIndex === i ? "scale(1)" : "scale(1.03)",
              transition: "opacity 1.2s ease-in-out, transform 6s ease",
            }}
          />
        ))}
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(6,20,40,0.18) 0%, rgba(6,20,40,0.12) 45%, rgba(6,20,40,0.55) 100%)",
          }}
        />
        <Stack direction="row" spacing={0.75} sx={{ position: "absolute", bottom: 18, left: 18 }}>
          {imageUrls.map((_, i) => (
            <Box
              key={`dot-${i}`}
              component="button"
              type="button"
              aria-label={`Hero slide ${i + 1}`}
              onClick={() => onSelectSlide(i)}
              sx={{
                width: slideIndex === i ? 28 : 8,
                height: 8,
                border: "none",
                borderRadius: "999px",
                p: 0,
                cursor: "pointer",
                bgcolor: slideIndex === i ? HOME.gold : "rgba(255,255,255,0.5)",
              }}
            />
          ))}
        </Stack>
      </Box>

      <Box
        sx={{
          bgcolor: HOME.warmWhite,
          borderLeft: { lg: `1px solid ${HOME.border}` },
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: { xs: 2.25, sm: 3.5, lg: 5.25 },
          py: { xs: 4, sm: 5, lg: 3.25 },
        }}
      >
        <Box sx={{ maxWidth: 540 }}>
          <Typography
            component="h1"
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: { xs: "1.9rem", sm: "2.35rem", lg: "2.7rem" },
              lineHeight: 1.1,
              color: HOME.navyDeep,
              mb: 1.1,
            }}
          >
            Building Kenya’s most trusted{" "}
            <Box component="span" sx={{ color: HOME.gold }}>
              AI logistics marketplace
            </Box>
          </Typography>
          <Typography sx={{ color: HOME.inkMuted, fontSize: { xs: "0.95rem", md: "1rem" }, lineHeight: 1.65, mb: 1.1 }}>
            LODIT connects people and businesses that need transportation with verified transporters.
            We combine marketplace access, operational discipline, and AI-assisted logistics
            intelligence to move goods faster and more reliably.
          </Typography>
          <Typography sx={{ color: HOME.inkMuted, fontSize: { xs: "0.95rem", md: "1rem" }, lineHeight: 1.65, mb: 2 }}>
            Our model is asset-light: independent vehicle owners provide transport capacity while
            LODIT owns the customer experience, matching logic, pricing systems, and service quality.
          </Typography>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <HomePrimaryButton endIcon={<ArrowForward />} onClick={onServices}>
              Explore services
            </HomePrimaryButton>
            <HomeGhostButton onClick={onStart}>Get started</HomeGhostButton>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}

function AboutPillar({ title, points, icon: Icon }) {
  return (
    <Box
      sx={{
        height: "100%",
        p: { xs: 2.25, md: 2.8 },
        borderRadius: 3,
        bgcolor: "#fff",
        border: `1px solid ${HOME.border}`,
        boxShadow: HOME.shadowSm,
      }}
    >
      <Stack direction="row" spacing={1.2} alignItems="center" sx={{ mb: 1.5 }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            display: "grid",
            placeItems: "center",
            bgcolor: "rgba(241,90,34,0.12)",
            color: HOME.gold,
          }}
        >
          <Icon />
        </Box>
        <Typography sx={{ fontFamily: HOME.fontDisplay, fontWeight: 800, fontSize: "1.35rem", color: HOME.navyDeep }}>
          {title}
        </Typography>
      </Stack>

      <Stack spacing={1.05}>
        {points.map((text) => (
          <Typography key={text} sx={{ color: HOME.inkMuted, lineHeight: 1.65, fontSize: "0.95rem" }}>
            • {text}
          </Typography>
        ))}
      </Stack>
    </Box>
  );
}

export default function Team() {
  const navigate = useNavigate();
  const [slideIndex, setSlideIndex] = useState(0);
  const opsSlides = [
    { title: "Marketplace booking", image: ABOUT_IMAGES[0] },
    { title: "Cargo intelligence", image: ABOUT_IMAGES[1] },
    { title: "Vehicle matching", image: ABOUT_IMAGES[2] },
    { title: "Delivery execution", image: ABOUT_IMAGES[3] },
  ];

  useEffect(() => {
    const id = window.setInterval(() => {
      setSlideIndex((i) => (i + 1) % ABOUT_IMAGES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: HOME.cream, display: "flex", flexDirection: "column", width: "100%" }}>
      <HomeSectionShell id="about-hero" bg={{ bgcolor: HOME.warmWhite }} sx={{ borderBottom: `1px solid ${HOME.border}` }}>
        <Hero
          slideIndex={slideIndex}
          onSelectSlide={setSlideIndex}
          imageUrls={ABOUT_IMAGES}
          onServices={() => {
            document.getElementById("about-services")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          onStart={() => navigate("/login")}
        />
      </HomeSectionShell>

      <HomeSectionShell bg={{ py: { xs: 5, md: 6.5 }, bgcolor: HOME.cream }}>
        <Box sx={{ px: { xs: 1.25, sm: 1.5, md: 2 }, width: "100%" }}>
          <HomeSectionHeader
            eyebrow="How we operate"
            title="A professional logistics company,"
            titleAccent="not just an app"
            subtitle="LODIT is designed to be a dependable logistics marketplace with strong operational controls, verified participants, and data-driven decisions."
          />

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" }, gap: { xs: 1.5, md: 2 } }}>
            <AboutPillar
              title="Our mission"
              icon={HistoryEdu}
              points={[
                "Make logistics access simple, transparent, and reliable for individuals and businesses.",
                "Help transporters operate with better pricing clarity and improved profitability.",
                "Build trust with verified networks, clear service standards, and delivery accountability.",
              ]}
            />
            <AboutPillar
              title="Our model"
              icon={Business}
              points={[
                "Asset-light marketplace model using independent verified transport capacity.",
                "LODIT owns the platform, customer journey, matching intelligence, and service quality.",
                "Revenue from commissions, service fees, subscriptions, and enterprise tools.",
              ]}
            />
          </Box>
        </Box>
      </HomeSectionShell>

      <HomeSectionShell bg={{ pt: { xs: 1.25, md: 1.75 }, pb: { xs: 5, md: 7 }, bgcolor: "#fff" }}>
        <Box sx={{ px: { xs: 1.25, sm: 1.5, md: 2 }, width: "100%" }}>
          <Box
            id="about-services"
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
              gap: { xs: 4, lg: 5 },
              alignItems: "center",
            }}
          >
            <Box>
              <HomeSectionHeader
                align="left"
                eyebrow="What we deliver"
                title="8 core"
                titleAccent="services"
                subtitle="From booking to delivery intelligence, LODIT delivers one integrated system for customers, transporters, and enterprise clients."
                sx={{ mb: { xs: 3, md: 4 }, textAlign: "left", alignItems: "flex-start" }}
              />
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "repeat(3, 1fr)", sm: "repeat(3, auto)" },
                  gap: { xs: 1.5, sm: 3 },
                  mb: 3,
                }}
              >
                {STATS.map(({ value, label, icon }) => (
                  <Box key={label}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                      <Box sx={{ color: HOME.gold, lineHeight: 0 }}>{icon}</Box>
                      <Typography
                        sx={{
                          fontFamily: HOME.fontDisplay,
                          fontSize: { xs: "1.5rem", md: "2rem" },
                          fontWeight: 700,
                          color: HOME.gold,
                          lineHeight: 1,
                        }}
                      >
                        {value}
                      </Typography>
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        color: HOME.inkSoft,
                      }}
                    >
                      {label}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Typography sx={{ color: HOME.inkMuted, lineHeight: 1.75, maxWidth: 500 }}>
                LODIT serves individuals and businesses moving household goods, parcels, and commercial freight.
                The platform combines verified transport supply with smart operations for dependable execution.
              </Typography>
            </Box>

            <Box
              sx={{
                width: "100%",
                display: "flex",
                justifyContent: { xs: "center", lg: "flex-end" },
                alignItems: "center",
              }}
            >
              <DicedImageGrid
                slides={opsSlides}
                sx={{ width: "100%", maxWidth: { xs: 360, sm: 440, lg: 520 } }}
              />
            </Box>
          </Box>
        </Box>
      </HomeSectionShell>

      <HomeSectionShell bg={{ py: { xs: 3.25, md: 3.75 }, bgcolor: HOME.cream }}>
        <Box sx={{ px: { xs: 1.25, sm: 1.5, md: 2 }, width: "100%" }}>
          <Box
            sx={{
              borderRadius: 3,
              overflow: "hidden",
              background: HOME.navyGradient,
              border: `1px solid ${HOME.borderGold}`,
              boxShadow: HOME.shadowMd,
              px: { xs: 2.25, sm: 3.5, md: 4.5 },
              py: { xs: 3, md: 3.4 },
              textAlign: "center",
            }}
          >
            <Typography sx={{ color: HOME.goldMuted, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: "0.74rem", mb: 1 }}>
              LODIT logistics
            </Typography>
            <Typography component="h2" sx={{ color: "#fff", fontFamily: HOME.fontDisplay, fontWeight: 800, fontSize: { xs: "1.45rem", md: "1.95rem" }, mb: 1 }}>
              Smarter Logistics. A Faster Kenya.
            </Typography>
            <Typography sx={{ color: "rgba(255,255,255,0.82)", maxWidth: 620, mx: "auto", lineHeight: 1.65, mb: 2 }}>
              Contact us at <b>0704 135317</b> or <b>loditlogistics@gmail.com</b> to start moving goods with a modern, verified logistics network.
            </Typography>
            <HomePrimaryButton endIcon={<ArrowForward />} onClick={() => navigate("/login")}>
              Get started
            </HomePrimaryButton>
          </Box>
        </Box>
      </HomeSectionShell>
    </Box>
  );
}
