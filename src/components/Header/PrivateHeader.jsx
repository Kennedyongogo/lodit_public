import React, { useEffect, useMemo, useState } from "react";
import {
  AppBar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  BuildRounded,
  Close,
  DashboardRounded,
  LocalShippingRounded,
  Menu as MenuIcon,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import BrandLogoMark from "../common/BrandLogoMark";
import { BRAND as BRAND_SHARED } from "../../brand";

const BRAND = {
  ...BRAND_SHARED,
  surface: "rgba(240, 246, 252, 0.96)",
  surfaceBorder: "rgba(12, 35, 64, 0.16)",
};

function readAuthUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function PrivateHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authUser, setAuthUser] = useState(() => readAuthUser());

  useEffect(() => {
    setAuthUser(readAuthUser());
    setMobileOpen(false);
  }, [location.pathname]);

  const onCustomerArea = location.pathname.startsWith("/customer");
  const isCustomer = authUser?.role === "customer" || onCustomerArea;
  const isDriver =
    !onCustomerArea &&
    (authUser?.role === "driver" || authUser?.role === "admin");

  const navItems = useMemo(() => {
    if (isCustomer) {
      return [
        {
          label: "LODIT Operations",
          icon: <LocalShippingRounded />,
          route: "/customer/map",
        },
      ];
    }
    if (isDriver) {
      return [
        {
          label: "Workspace",
          icon: <DashboardRounded />,
          route: "/driver",
        },
        {
          label: "Driver setup",
          icon: <BuildRounded />,
          route: "/driver/setup",
        },
      ];
    }
    return [];
  }, [isCustomer, isDriver]);

  const brandLabel = isCustomer ? "LODIT Customer" : "LODIT Driver";
  const homeRoute = isCustomer ? "/customer/map" : "/driver";

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setAuthUser(null);
    setMobileOpen(false);
    navigate("/login", { replace: true });
  };

  const go = (route) => {
    setMobileOpen(false);
    navigate(route);
  };

  return (
    <>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          bgcolor: BRAND.surface,
          backdropFilter: "blur(12px)",
          borderBottom: `1px solid ${BRAND.surfaceBorder}`,
          boxShadow: "0 8px 28px rgba(8, 22, 43, 0.1)",
        }}
      >
        <Toolbar
          sx={{
            minHeight: { xs: 64, sm: 72 },
            px: { xs: 1.5, sm: 2.5, md: 3 },
            gap: 1.5,
          }}
        >
          <Box
            onClick={() => go(homeRoute)}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              cursor: "pointer",
              minWidth: 0,
              flex: "0 1 auto",
            }}
          >
            <BrandLogoMark size={34} />
            <Box sx={{ minWidth: 0, display: { xs: "none", sm: "block" } }}>
              <Typography
                sx={{
                  fontWeight: 800,
                  color: BRAND.navyDeep,
                  fontSize: "0.95rem",
                  lineHeight: 1.1,
                }}
              >
                {brandLabel}
              </Typography>
              <Typography
                sx={{
                  color: "rgba(11,31,58,0.6)",
                  fontSize: "0.72rem",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 180,
                }}
              >
                {authUser?.full_name || "Signed in"}
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: { xs: "none", md: "flex" },
              flex: 1,
              justifyContent: "center",
              gap: 0.75,
            }}
          >
            {navItems.map((item) => {
              const active = location.pathname === item.route;
              return (
                <Button
                  key={item.route}
                  startIcon={item.icon}
                  onClick={() => go(item.route)}
                  sx={{
                    textTransform: "none",
                    fontWeight: active ? 800 : 650,
                    color: active ? BRAND.gold : BRAND.navyDeep,
                    bgcolor: active ? "rgba(241,90,34,0.1)" : "transparent",
                    borderRadius: 999,
                    px: 2,
                    py: 1,
                    "&:hover": {
                      bgcolor: "rgba(241,90,34,0.08)",
                    },
                  }}
                >
                  {item.label}
                </Button>
              );
            })}
          </Box>

          <Box
            sx={{
              display: { xs: "none", md: "flex" },
              ml: "auto",
              alignItems: "center",
            }}
          >
            <Button
              variant="outlined"
              onClick={handleLogout}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                borderRadius: 2,
                color: BRAND.navyDeep,
                borderColor: BRAND.navyDeep,
                borderWidth: 1.5,
                px: 2.25,
                py: 1,
                "&:hover": {
                  borderColor: BRAND.gold,
                  color: BRAND.gold,
                  bgcolor: "#fff",
                },
              }}
            >
              Logout
            </Button>
          </Box>

          <IconButton
            onClick={() => setMobileOpen(true)}
            sx={{
              display: { xs: "flex", md: "none" },
              ml: "auto",
              color: BRAND.navyDeep,
              borderRadius: "12px",
            }}
            aria-label="Open menu"
          >
            <MenuIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: 260, sm: 300 },
            p: 2,
            bgcolor: "#f5f8fc",
          },
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
          <Typography sx={{ fontWeight: 800, color: BRAND.navyDeep }}>Menu</Typography>
          <IconButton onClick={() => setMobileOpen(false)} size="small">
            <Close fontSize="small" />
          </IconButton>
        </Stack>
        <Divider sx={{ mb: 1.5 }} />
        <List dense sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          {navItems.map((item) => {
            const active = location.pathname === item.route;
            return (
              <ListItem
                key={item.route}
                onClick={() => go(item.route)}
                sx={{
                  cursor: "pointer",
                  borderRadius: 2,
                  bgcolor: active ? "rgba(241,90,34,0.12)" : "transparent",
                  borderLeft: active
                    ? `3px solid ${BRAND.gold}`
                    : "3px solid transparent",
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: BRAND.gold }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontWeight: active ? 800 : 650,
                    color: BRAND.navyDeep,
                  }}
                />
              </ListItem>
            );
          })}
        </List>
        <Divider sx={{ my: 1.5 }} />
        <Button
          fullWidth
          variant="outlined"
          onClick={handleLogout}
          sx={{
            textTransform: "none",
            fontWeight: 700,
            borderRadius: 2,
            color: BRAND.navyDeep,
            borderColor: BRAND.navyDeep,
          }}
        >
          Logout
        </Button>
      </Drawer>

      <Toolbar sx={{ minHeight: { xs: 64, sm: 72 } }} />
    </>
  );
}
