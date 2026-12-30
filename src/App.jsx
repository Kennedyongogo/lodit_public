import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { ThemeProvider, CssBaseline, Box, Skeleton, Stack } from "@mui/material";
import { HelmetProvider } from "react-helmet-async";
import { theme } from "./theme";
import "./App.css";
import React, { Suspense, lazy } from "react";
import PublicHeader from "./components/Header/PublicHeader";
import PrivateHeader from "./components/Header/PrivateHeader";
import {
  getActiveRole,
  getToken,
  getUser,
  hasSession,
  resolveRoleFromPath,
} from "./auth/sessionAuth";

function RouteSkeleton() {
  return (
    <Box sx={{ width: "100%", p: { xs: 2, md: "19px" }, boxSizing: "border-box" }}>
      <Skeleton
        variant="rounded"
        animation="wave"
        sx={{ height: { xs: 120, md: 160 }, borderRadius: 3, mb: 2, bgcolor: "rgba(11,31,58,0.08)" }}
      />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" },
          gap: 1.75,
          mb: 2,
        }}
      >
        {[0, 1, 2].map((i) => (
          <Skeleton
            key={i}
            variant="rounded"
            animation="wave"
            sx={{ height: 110, borderRadius: 3, bgcolor: "rgba(11,31,58,0.06)" }}
          />
        ))}
      </Box>
      <Stack spacing={1.5}>
        <Skeleton variant="rounded" animation="wave" sx={{ height: 220, borderRadius: 3, bgcolor: "rgba(11,31,58,0.05)" }} />
        <Skeleton variant="rounded" animation="wave" sx={{ height: 160, borderRadius: 3, bgcolor: "rgba(11,31,58,0.05)" }} />
      </Stack>
    </Box>
  );
}

const Footer = lazy(() => import("./components/Footer/Footer"));
const Home = lazy(() => import("./pages/Home"));
const Team = lazy(() => import("./pages/Team"));
const MarketplaceLogin = lazy(() => import("./pages/MarketplaceLogin"));
const CustomerMap = lazy(() => import("./pages/CustomerMap"));
const CustomerStatsHome = lazy(() => import("./pages/CustomerStatsHome"));
const CustomerBook = lazy(() => import("./pages/CustomerBook"));
const CustomerDeliveries = lazy(() => import("./pages/CustomerDeliveries"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const DriverHome = lazy(() => import("./pages/DriverHome"));
const DriverStatsHome = lazy(() => import("./pages/DriverStatsHome"));
const DriverSetup = lazy(() => import("./pages/DriverSetup"));
const DriverMap = lazy(() => import("./pages/DriverMap"));
const DriverJobs = lazy(() => import("./pages/DriverJobs"));
const DriverCompleted = lazy(() => import("./pages/DriverCompleted"));
const DriverEarnings = lazy(() => import("./pages/DriverEarnings"));
const PortalSettings = lazy(() => import("./pages/PortalSettings"));
const LoditAssistant = lazy(() => import("./components/chat/LoditAssistant"));

function ScrollToTop() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function AppLayout() {
  const location = useLocation();
  const [, refreshSession] = React.useReducer((n) => n + 1, 0);
  const authUser = getUser();
  const hasToken = hasSession();
  const pathRole = resolveRoleFromPath(location.pathname);
  const activeRole = getActiveRole();
  const activeToken = getToken();

  // Keep this tab in step when another tab signs in or out.
  React.useEffect(() => {
    const onStorage = (event) => {
      if (event.key && !event.key.startsWith("lodit_session_")) return;
      if (pathRole && getToken(pathRole) !== activeToken) {
        if (getToken(pathRole)) window.location.reload();
        else window.location.replace(`/login?as=${pathRole}`);
        return;
      }
      refreshSession();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [pathRole, activeToken]);
  const isDriverSession =
    hasToken && (authUser?.role === "driver" || authUser?.role === "admin");
  const isCustomerSession =
    hasToken &&
    (authUser?.role === "customer" ||
      (authUser?.role === "admin" && location.pathname.startsWith("/customer")));

  const isPrivateDriverRoute =
    location.pathname === "/driver" ||
    (location.pathname.startsWith("/driver/") && location.pathname !== "/driver/map");
  const isPrivateCustomerRoute = location.pathname.startsWith("/customer/");
  // Privacy is public content, but signed-in members keep their portal chrome
  // so opening it from Settings does not feel like a logout.
  const isPrivacyRoute = location.pathname === "/privacy";

  const hideHeader =
    location.pathname === "/login" || location.pathname === "/driver/map";

  const showPrivateHeader =
    !hideHeader &&
    ((isDriverSession && (isPrivateDriverRoute || isPrivacyRoute)) ||
      (isCustomerSession && (isPrivateCustomerRoute || isPrivacyRoute)));
  const showPublicHeader = !hideHeader && !showPrivateHeader;

  // Signed-in customers and drivers get the member assistant. Everyone else
  // (including visitors on the login page) gets the guest assistant.
  const assistantIsMember =
    hasToken && (authUser?.role === "customer" || authUser?.role === "driver");

  return (
    <>
      <ScrollToTop />
      {showPrivateHeader ? <PrivateHeader key={activeRole} /> : null}
      {showPublicHeader ? <PublicHeader /> : null}
      {authUser?.role !== "admin" ? (
        <Suspense fallback={null}>
          <LoditAssistant
            key={assistantIsMember ? `${activeRole}:${authUser.id}` : "guest"}
            guest={!assistantIsMember}
          />
        </Suspense>
      ) : null}
      <Box
        component="main"
        sx={{ flex: 1, width: "100%", maxWidth: "100%", minWidth: 0, overflowX: "hidden" }}
      >
        <Suspense fallback={<RouteSkeleton />}>
          <Routes key={pathRole || "public"}>
            <Route path="/" element={<Home />} />
            <Route
              path="/about-us"
              element={
                <>
                  <Team />
                  <Footer />
                </>
              }
            />
            <Route path="/team" element={<Navigate to="/about-us" replace />} />
            <Route path="/login" element={<MarketplaceLogin />} />
            <Route path="/customer/home" element={<CustomerStatsHome />} />
            <Route path="/customer/map" element={<CustomerMap />} />
            <Route path="/customer/book" element={<CustomerBook />} />
            <Route path="/customer/deliveries" element={<CustomerDeliveries />} />
            <Route path="/customer/settings" element={<PortalSettings />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/driver/home" element={<DriverStatsHome />} />
            <Route path="/driver" element={<DriverHome />} />
            <Route path="/driver/setup" element={<DriverSetup />} />
            <Route path="/driver/earnings" element={<DriverEarnings />} />
            <Route path="/driver/settings" element={<PortalSettings />} />
            <Route path="/driver/map" element={<DriverMap />} />
            <Route path="/driver/jobs" element={<DriverJobs />} />
            <Route path="/driver/completed" element={<DriverCompleted />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Box>
    </>
  );
}

function App() {
  return (
    <HelmetProvider>
      <ThemeProvider theme={theme}>
        <Router>
          <CssBaseline />
          <AppLayout />
        </Router>
      </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;
