import React, { useEffect, useMemo, useState } from "react";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  AccountBalanceWalletRounded,
  BuildRounded,
  CheckRounded,
  Close,
  DashboardRounded,
  HistoryRounded,
  HomeRounded,
  LocalShippingRounded,
  LogoutRounded,
  Menu as MenuIcon,
  ReceiptLongRounded,
  RequestQuoteRounded,
  PersonAddAlt1Rounded,
  SettingsRounded,
  SwapHorizRounded,
} from "@mui/icons-material";
import { sessionLogout } from "../../utils/sessionLogout";
import { useLocation, useNavigate } from "react-router-dom";
import BrandLogoMark from "../common/BrandLogoMark";
import DispatchBell from "../driver/DispatchBell";
import { disconnectRealtime } from "../../hooks/realtimeSocket";
import { BRAND as BRAND_SHARED } from "../../brand";
import {
  getActiveRole,
  getUser,
  listSignedInRoles,
  switchToRole,
} from "../../auth/sessionAuth";

const BRAND = {
  ...BRAND_SHARED,
  surface: "rgba(240, 246, 252, 0.96)",
  surfaceBorder: "rgba(12, 35, 64, 0.16)",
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

export default function PrivateHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState(null);
  const [authUser, setAuthUser] = useState(() => getUser());
  const [signedInRoles, setSignedInRoles] = useState(() => listSignedInRoles());

  useEffect(() => {
    setAuthUser(getUser());
    setSignedInRoles(listSignedInRoles());
    setMobileOpen(false);
    setProfileAnchor(null);
  }, [location.pathname]);

  useEffect(() => {
    const refreshUser = () => {
      setAuthUser(getUser());
      setSignedInRoles(listSignedInRoles());
    };
    window.addEventListener("lodit-auth-user", refreshUser);
    window.addEventListener("storage", refreshUser);
    return () => {
      window.removeEventListener("lodit-auth-user", refreshUser);
      window.removeEventListener("storage", refreshUser);
    };
  }, []);

  const onCustomerArea = location.pathname.startsWith("/customer");
  const isCustomer = authUser?.role === "customer" || onCustomerArea;
  const isDriver =
    !onCustomerArea &&
    (authUser?.role === "driver" || authUser?.role === "admin");

  const navItems = useMemo(() => {
    if (isCustomer) {
      return [
        {
          label: "Home",
          icon: <HomeRounded />,
          route: "/customer/home",
        },
        {
          label: "Book a move",
          icon: <RequestQuoteRounded />,
          route: "/customer/book",
        },
        {
          label: "Live map",
          icon: <LocalShippingRounded />,
          route: "/customer/map",
        },
        {
          label: "My deliveries",
          icon: <ReceiptLongRounded />,
          route: "/customer/deliveries",
        },
        {
          label: "Settings",
          icon: <SettingsRounded />,
          route: "/customer/settings",
        },
      ];
    }
    if (isDriver) {
      return [
        {
          label: "Home",
          icon: <HomeRounded />,
          route: "/driver/home",
        },
        {
          label: "Workspace",
          icon: <DashboardRounded />,
          route: "/driver",
        },
        {
          label: "Completed",
          icon: <HistoryRounded />,
          route: "/driver/completed",
        },
        {
          label: "Earnings",
          icon: <AccountBalanceWalletRounded />,
          route: "/driver/earnings",
        },
        {
          label: "Driver setup",
          icon: <BuildRounded />,
          route: "/driver/setup",
        },
        {
          label: "Settings",
          icon: <SettingsRounded />,
          route: "/driver/settings",
        },
      ];
    }
    return [];
  }, [isCustomer, isDriver]);

  const homeRoute = isCustomer ? "/customer/home" : "/driver/home";
  const settingsRoute = isCustomer ? "/customer/settings" : "/driver/settings";
  const displayName = authUser?.full_name || "Signed in";
  const avatarSrc = authUser?.profile_image_url || "";
  const avatarInitials = initialsFromName(displayName);
  const isVerifiedDriver =
    isDriver &&
    (Boolean(authUser?.driver_verified) ||
      authUser?.verification_status === "verified");

  const currentRole = getActiveRole() || "customer";
  const otherRole = currentRole === "driver" ? "customer" : "driver";
  const otherSignedIn = signedInRoles.includes(otherRole);
  const otherUser = otherSignedIn ? getUser(otherRole) : null;
  const switchLabel = otherSignedIn
    ? `Switch to ${otherRole}`
    : `Sign in as ${otherRole}`;
  const switchIcon = otherSignedIn ? (
    <SwapHorizRounded fontSize="small" />
  ) : (
    <PersonAddAlt1Rounded fontSize="small" />
  );

  const handleSwitchRole = () => {
    setProfileAnchor(null);
    setMobileOpen(false);
    if (listSignedInRoles().includes(otherRole)) {
      disconnectRealtime();
      switchToRole(otherRole);
      return;
    }
    const from = encodeURIComponent(location.pathname + location.search);
    navigate(`/login?as=${otherRole}&from=${from}`);
  };

  const handleLogout = async () => {
    disconnectRealtime();
    await sessionLogout(currentRole);
    setAuthUser(null);
    setMobileOpen(false);
    setProfileAnchor(null);
    navigate("/login", { replace: true });
  };

  const goSettings = () => {
    setProfileAnchor(null);
    setMobileOpen(false);
    navigate(settingsRoute);
  };

  const go = (route) => {
    setMobileOpen(false);
    navigate(route);
  };

  const profileTrigger = (
    <Box
      component="button"
      type="button"
      onClick={(e) => setProfileAnchor(e.currentTarget)}
      aria-label="Open profile menu"
      sx={{
        all: "unset",
        boxSizing: "border-box",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: 1.1,
        minWidth: 0,
        px: 0.75,
        py: 0.5,
        borderRadius: 999,
        transition: "background-color 0.2s ease",
        "&:hover": { bgcolor: "rgba(12, 35, 64, 0.05)" },
        "&:focus-visible": {
          outline: `2px solid ${BRAND.gold}`,
          outlineOffset: 2,
        },
      }}
    >
      <Typography
        sx={{
          fontWeight: 700,
          color: BRAND.navyDeep,
          fontSize: { xs: "0.82rem", sm: "0.9rem" },
          lineHeight: 1.2,
          maxWidth: { xs: 88, sm: 140, md: 160 },
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          textAlign: "right",
        }}
      >
        {displayName}
      </Typography>
      <Box
        sx={{
          position: "relative",
          p: "2px",
          borderRadius: "50%",
          background: `linear-gradient(135deg, ${BRAND.gold} 0%, ${BRAND.goldMuted} 100%)`,
          flexShrink: 0,
        }}
      >
        <Avatar
          src={avatarSrc || undefined}
          alt={displayName}
          sx={{
            width: { xs: 36, sm: 40 },
            height: { xs: 36, sm: 40 },
            bgcolor: BRAND.navyDeep,
            color: "#fff",
            fontWeight: 800,
            fontSize: "0.85rem",
            border: "2px solid #fff",
          }}
        >
          {avatarInitials}
        </Avatar>
        {isVerifiedDriver ? (
          <Box
            aria-label="Verified driver"
            title="Verified"
            sx={{
              position: "absolute",
              right: -1,
              bottom: -1,
              width: { xs: 16, sm: 18 },
              height: { xs: 16, sm: 18 },
              borderRadius: "50%",
              bgcolor: BRAND.gold,
              color: "#fff",
              border: "2px solid #fff",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 2px 6px rgba(8,22,43,0.22)",
              zIndex: 1,
            }}
          >
            <CheckRounded sx={{ fontSize: { xs: 11, sm: 12 }, fontWeight: 900 }} />
          </Box>
        ) : null}
      </Box>
    </Box>
  );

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
          </Box>

          <Box
            sx={{
              display: { xs: "none", md: "flex" },
              flex: 1,
              justifyContent: "center",
              gap: 0.5,
              alignItems: "center",
              /* While hovering any link, hide the active dash so the hover dash leads. */
              "&:has(button:hover) button[data-active='true']::after": {
                opacity: 0,
              },
            }}
          >
            {navItems.map((item) => {
              const active = location.pathname === item.route;
              return (
                <Button
                  key={item.route}
                  startIcon={item.icon}
                  onClick={() => go(item.route)}
                  disableRipple
                  data-active={active ? "true" : "false"}
                  sx={{
                    textTransform: "none",
                    fontWeight: active ? 800 : 650,
                    color: active ? BRAND.gold : BRAND.navyDeep,
                    bgcolor: "transparent",
                    borderRadius: 0,
                    px: 1.75,
                    py: 1,
                    minWidth: 0,
                    position: "relative",
                    overflow: "visible",
                    transition: "color 0.2s ease",
                    "& .MuiButton-startIcon": {
                      color: "inherit",
                      transition: "color 0.2s ease",
                    },
                    "&:hover": {
                      bgcolor: "transparent",
                      color: BRAND.gold,
                      "& .MuiButton-startIcon": { color: BRAND.gold },
                    },
                    "&::after": {
                      content: '""',
                      position: "absolute",
                      left: "50%",
                      bottom: 4,
                      width: active ? "56%" : 0,
                      height: 3,
                      borderRadius: "2px 2px 0 0",
                      backgroundColor: BRAND.gold,
                      transform: "translateX(-50%)",
                      opacity: active ? 1 : 0,
                      transition: "width 0.22s ease, opacity 0.22s ease",
                      pointerEvents: "none",
                    },
                    "&:hover::after": {
                      width: "56%",
                      opacity: 1,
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
              display: "flex",
              ml: "auto",
              alignItems: "center",
              gap: { xs: 0.6, sm: 1 },
              flexShrink: 0,
            }}
          >
            {isDriver ? <DispatchBell /> : null}
            {profileTrigger}
            <IconButton
              onClick={() => setMobileOpen(true)}
              sx={{
                display: { xs: "flex", md: "none" },
                color: BRAND.navyDeep,
                borderRadius: "12px",
              }}
              aria-label="Open menu"
            >
              <MenuIcon />
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      <Menu
        anchorEl={profileAnchor}
        open={Boolean(profileAnchor)}
        onClose={() => setProfileAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{
          sx: {
            mt: 1,
            minWidth: 180,
            borderRadius: 2.5,
            border: `1px solid ${BRAND.surfaceBorder}`,
            boxShadow: "0 12px 28px rgba(8, 22, 43, 0.14)",
          },
        }}
      >
        <MenuItem
          onClick={goSettings}
          sx={{
            gap: 1,
            fontWeight: 700,
            color: BRAND.navyDeep,
            py: 1.15,
            "&:hover": { color: BRAND.gold, bgcolor: "rgba(241,90,34,0.08)" },
          }}
        >
          <SettingsRounded fontSize="small" />
          Settings
        </MenuItem>
        <MenuItem
          onClick={handleSwitchRole}
          sx={{
            gap: 1,
            fontWeight: 700,
            color: BRAND.navyDeep,
            py: 1.15,
            "&:hover": { color: BRAND.gold, bgcolor: "rgba(241,90,34,0.08)" },
          }}
        >
          {switchIcon}
          <Box sx={{ minWidth: 0 }}>
            {switchLabel}
            <Typography
              sx={{
                fontSize: "0.75rem",
                color: "rgba(12, 35, 64, 0.65)",
                maxWidth: 220,
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {otherSignedIn
                ? otherUser?.full_name || otherUser?.email
                : `Keeps this ${currentRole} account signed in`}
            </Typography>
          </Box>
        </MenuItem>
        <Divider sx={{ my: 0.5, borderColor: BRAND.surfaceBorder }} />
        <MenuItem
          onClick={handleLogout}
          sx={{
            gap: 1,
            fontWeight: 700,
            color: BRAND.navyDeep,
            py: 1.15,
            "&:hover": { color: BRAND.gold, bgcolor: "rgba(241,90,34,0.08)" },
          }}
        >
          <LogoutRounded fontSize="small" />
          Logout
        </MenuItem>
      </Menu>

      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{
          "& .MuiDrawer-paper": {
            width: { xs: "260px", sm: "300px" },
            marginRight: { xs: 2, sm: 3 },
            backgroundColor: "#f5f8fc",
            backgroundImage:
              "linear-gradient(135deg, rgba(240, 246, 252, 0.98) 0%, rgba(255, 255, 255, 0.98) 100%)",
            backdropFilter: "blur(20px)",
            borderLeft: `1px solid ${BRAND.surfaceBorder}`,
            boxShadow: "0 8px 32px rgba(26, 26, 26, 0.12)",
            height: "auto",
            maxHeight: {
              xs: "calc(100vh - 72px)",
              sm: "calc(100vh - 80px)",
            },
            top: { xs: "64px", sm: "72px" },
            overflowY: "auto",
            borderRadius: { xs: "16px 0 0 16px", sm: "18px 0 0 18px" },
          },
        }}
      >
        <Box sx={{ p: 2 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                background: `linear-gradient(45deg, ${BRAND.navy}, ${BRAND.gold})`,
                backgroundClip: "text",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                fontSize: { xs: "1.1rem", sm: "1.25rem" },
              }}
            >
              Menu
            </Typography>
            <IconButton
              onClick={() => setMobileOpen(false)}
              size="small"
              sx={{
                transition: "all 0.3s ease",
                borderRadius: "8px",
                "&:hover": {
                  transform: "rotate(90deg)",
                  backgroundColor: "rgba(12, 35, 64, 0.06)",
                },
              }}
            >
              <Close fontSize="small" />
            </IconButton>
          </Box>
          <Divider sx={{ mb: 1.5, borderColor: BRAND.surfaceBorder }} />
          <List
            dense
            sx={{ py: 0, gap: 0.5, display: "flex", flexDirection: "column" }}
          >
            {navItems.map((item) => {
              const active = location.pathname === item.route;
              return (
                <ListItem
                  dense
                  key={item.route}
                  onClick={() => go(item.route)}
                  sx={{
                    cursor: "pointer",
                    borderRadius: "12px",
                    py: 1,
                    px: 1.5,
                    transition: "all 0.3s ease",
                    backgroundColor: active ? `${BRAND.gold}20` : "transparent",
                    borderLeft: active
                      ? `3px solid ${BRAND.gold}`
                      : "3px solid transparent",
                    "&:hover": {
                      backgroundColor: `${BRAND.gold}15`,
                      transform: "translateX(8px)",
                      boxShadow: `0 4px 12px ${BRAND.gold}20`,
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      color: BRAND.gold,
                      minWidth: 32,
                    }}
                  >
                    {React.cloneElement(item.icon, { fontSize: "small" })}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{
                      fontSize: { xs: "0.9rem", sm: "1rem" },
                      fontWeight: active ? 700 : 600,
                      color: active ? BRAND.gold : BRAND.navy,
                    }}
                  />
                </ListItem>
              );
            })}
            <ListItem
              dense
              role="button"
              tabIndex={0}
              onClick={handleSwitchRole}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSwitchRole();
                }
              }}
              sx={{
                cursor: "pointer",
                borderRadius: "12px",
                py: 1,
                px: 1.5,
                mt: 0.5,
                transition: "all 0.3s ease",
                "&:hover": {
                  backgroundColor: `${BRAND.gold}15`,
                  transform: "translateX(8px)",
                },
              }}
            >
              <ListItemIcon sx={{ color: BRAND.gold, minWidth: 32 }}>
                {switchIcon}
              </ListItemIcon>
              <ListItemText
                primary={switchLabel}
                secondary={otherSignedIn ? otherUser?.full_name || otherUser?.email : null}
                primaryTypographyProps={{
                  fontSize: { xs: "0.9rem", sm: "1rem" },
                  fontWeight: 700,
                  color: BRAND.navy,
                }}
                secondaryTypographyProps={{ noWrap: true, fontSize: "0.75rem" }}
              />
            </ListItem>
            <ListItem
              dense
              onClick={handleLogout}
              sx={{
                cursor: "pointer",
                borderRadius: "12px",
                py: 1,
                px: 1.5,
                mt: 0.5,
                transition: "all 0.3s ease",
                "&:hover": {
                  backgroundColor: `${BRAND.gold}15`,
                  transform: "translateX(8px)",
                },
              }}
            >
              <ListItemIcon sx={{ color: BRAND.gold, minWidth: 32 }}>
                <LogoutRounded fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="Logout"
                primaryTypographyProps={{
                  fontSize: { xs: "0.9rem", sm: "1rem" },
                  fontWeight: 700,
                  color: BRAND.navy,
                }}
              />
            </ListItem>
          </List>
        </Box>
      </Drawer>

      <Toolbar sx={{ minHeight: { xs: 64, sm: 72 } }} />
    </>
  );
}
