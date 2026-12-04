import React, { Suspense, lazy, useEffect } from "react";
import { Box } from "@mui/material";
import HeroSection from "../components/Home/HeroSection";
import { HOME } from "../components/Home/homeShared";

const ServicesSection = lazy(() => import("../components/Home/ServicesSection"));
const Footer = lazy(() => import("../components/Footer/Footer"));

export default function Home() {
  // The global body background is cream (#fffcf8). On the home route, use white
  // so no cream shows around the hero. Restored when leaving home.
  useEffect(() => {
    const previousBody = document.body.style.backgroundColor;
    const previousHtml = document.documentElement.style.backgroundColor;
    document.body.style.backgroundColor = "#fff";
    document.documentElement.style.backgroundColor = "#fff";
    return () => {
      document.body.style.backgroundColor = previousBody;
      document.documentElement.style.backgroundColor = previousHtml;
    };
  }, []);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        fontFamily: HOME.fontBody,
        bgcolor: HOME.warmWhite,
      }}
    >
      <HeroSection />
      <Suspense fallback={null}>
        <ServicesSection />
        <Footer />
      </Suspense>
    </Box>
  );
}
