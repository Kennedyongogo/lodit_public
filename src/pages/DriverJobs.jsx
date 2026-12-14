import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Card, Chip, Stack, Typography } from "@mui/material";
import { keyframes } from "@mui/system";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import RoomRoundedIcon from "@mui/icons-material/RoomRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import { HOME } from "../components/Home/homeShared";
import { DELIVERY_STATUS_LABEL } from "../components/driver/DeliveryActions";
import useDriverJobs from "../hooks/useDriverJobs";
import { getRealtimeSocket } from "../hooks/realtimeSocket";
import {
  fetchNotificationList,
  readCachedNotificationList,
  writeCachedNotificationList,
  fetchNotificationBadge,
} from "../hooks/notificationsApi";
import { sessionAuthHeaders, hasSession } from "../auth/sessionAuth";

const radarPulse = keyframes`
  0% { transform: scale(0.75); opacity: 0.7; }
  70% { transform: scale(1.95); opacity: 0; }
  100% { transform: scale(1.95); opacity: 0; }
`;

const truckBob = keyframes`
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-4px); }
`;

const roadDash = keyframes`
  0% { background-position: 0 0; }
  100% { background-position: -48px 0; }
`;

const dotBlink = keyframes`
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.8); }
`;

const money = (row) => `${row.currency || "KES"} ${Number(row.total_amount || 0).toLocaleString()}`;

const secondsLeft = (expiresAt, now) =>
  Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));

function SectionHeader({ title, count, accent = HOME.navyDeep, action }) {
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Box sx={{ width: 4, height: 20, borderRadius: 4, bgcolor: accent }} />
        <Typography
          sx={{
            fontWeight: 800,
            fontFamily: HOME.fontDisplay,
            color: HOME.navyDeep,
            fontSize: "1.08rem",
            letterSpacing: "-0.01em",
          }}
        >
          {title}
        </Typography>
        {typeof count === "number" ? (
          <Chip
            size="small"
            label={count}
            sx={{
              height: 22,
              fontWeight: 800,
              fontSize: "0.75rem",
              bgcolor: count > 0 ? "rgba(241,90,34,0.12)" : "rgba(11,31,58,0.07)",
              color: count > 0 ? HOME.gold : HOME.inkMuted,
            }}
          />
        ) : null}
      </Stack>
      {action || null}
    </Stack>
  );
}

function WaitingOffersCard({ onOpenMap }) {
  return (
    <Card
      sx={{
        position: "relative",
        overflow: "hidden",
        p: { xs: 3, sm: 4 },
        borderRadius: 4,
        border: `1px solid ${HOME.border}`,
        background: `linear-gradient(180deg, #FFFFFF 0%, ${HOME.warmWhite} 100%)`,
        boxShadow: HOME.shadowSm,
        textAlign: "center",
      }}
    >
      {/* Subtle decorative glow */}
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at 50% 34%, rgba(241,90,34,0.09) 0%, rgba(11,31,58,0.03) 42%, transparent 70%)",
        }}
      />

      <Box sx={{ position: "relative", zIndex: 1 }}>
        {/* Radar animation around truck */}
        <Box
          sx={{
            position: "relative",
            width: 112,
            height: 112,
            mx: "auto",
            mb: 2,
            display: "grid",
            placeItems: "center",
          }}
        >
          {[0, 0.85, 1.7].map((delay) => (
            <Box
              key={delay}
              sx={{
                position: "absolute",
                width: 68,
                height: 68,
                borderRadius: "50%",
                border: "2px solid rgba(241, 90, 34, 0.45)",
                animation: `${radarPulse} 2.55s cubic-bezier(0.2, 0.7, 0.3, 1) ${delay}s infinite`,
              }}
            />
          ))}
          <Box
            sx={{
              width: 66,
              height: 66,
              borderRadius: "50%",
              background: HOME.navyGradient,
              display: "grid",
              placeItems: "center",
              boxShadow: "0 12px 28px rgba(11, 31, 58, 0.24)",
              border: "3px solid #fff",
            }}
          >
            <LocalShippingRoundedIcon
              sx={{
                color: "#fff",
                fontSize: 30,
                animation: `${truckBob} 1.8s ease-in-out infinite`,
              }}
            />
          </Box>
        </Box>

        {/* Animated dashed road track */}
        <Box
          sx={{
            width: 160,
            height: 4,
            mx: "auto",
            mb: 2.25,
            borderRadius: 4,
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(11,31,58,0.22) 0 12px, transparent 12px 24px)",
            backgroundSize: "48px 4px",
            animation: `${roadDash} 1.1s linear infinite`,
          }}
        />

        <Stack direction="row" spacing={0.75} alignItems="center" justifyContent="center" sx={{ mb: 0.75 }}>
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              bgcolor: "#2e7d32",
              animation: `${dotBlink} 1.4s ease-in-out infinite`,
            }}
          />
          <Typography
            sx={{
              fontSize: "0.75rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "#2e7d32",
            }}
          >
            Listening for nearby jobs
          </Typography>
        </Stack>

        <Typography
          sx={{
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
            color: HOME.navyDeep,
            fontSize: "1.15rem",
            mb: 0.5,
          }}
        >
          No open offers right now
        </Typography>
        <Typography sx={{ color: HOME.inkMuted, fontSize: "0.9rem", maxWidth: 420, mx: "auto", mb: 2.25 }}>
          You'll be alerted here with a chime the moment a new delivery matches your vehicle. Stay ready to accept first!
        </Typography>

        <Button
          variant="outlined"
          size="small"
          startIcon={<MapRoundedIcon />}
          onClick={onOpenMap}
          sx={{
            textTransform: "none",
            fontWeight: 700,
            borderRadius: 2.5,
            px: 2.25,
            color: HOME.navyDeep,
            borderColor: HOME.border,
            bgcolor: "#fff",
            "&:hover": { borderColor: HOME.navyDeep, bgcolor: HOME.sky },
          }}
        >
          Open live map
        </Button>
      </Box>
    </Card>
  );
}

function RouteStops({ pickup, dropoff, horizontal = false }) {
  return (
    <Box
      sx={
        horizontal
          ? {
              mt: 1.5,
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: { xs: 1.25, md: 3 },
            }
          : { mt: 1.25, display: "flex", flexDirection: "column", gap: 0.9 }
      }
    >
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <Box
          sx={{
            mt: "5px",
            width: 10,
            height: 10,
            borderRadius: "50%",
            bgcolor: "#2e7d32",
            boxShadow: "0 0 0 3px rgba(46,125,50,0.16)",
            flexShrink: 0,
          }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", color: HOME.inkSoft, letterSpacing: "0.05em" }}>
            Pickup
          </Typography>
          <Typography sx={{ fontWeight: 700, fontSize: "0.92rem", color: HOME.navyDeep, lineHeight: 1.35 }}>
            {pickup || "Pickup location"}
          </Typography>
        </Box>
      </Stack>

      {dropoff ? (
        <Stack direction="row" spacing={1.25} alignItems="flex-start">
          <Box
            sx={{
              mt: "5px",
              width: 10,
              height: 10,
              borderRadius: "50%",
              bgcolor: HOME.gold,
              boxShadow: "0 0 0 3px rgba(241,90,34,0.18)",
              flexShrink: 0,
            }}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", color: HOME.inkSoft, letterSpacing: "0.05em" }}>
              Drop-off
            </Typography>
            <Typography sx={{ fontWeight: 600, fontSize: "0.88rem", color: HOME.inkMuted, lineHeight: 1.35 }}>
              {dropoff}
            </Typography>
          </Box>
        </Stack>
      ) : null}
    </Box>
  );
}

export default function DriverJobs() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(
    () => readCachedNotificationList() || []
  );
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const { offers, active, refresh } = useDriverJobs();

  const loadNotifications = useCallback(async () => {
    if (!hasSession()) return;
    try {
      const rows = await fetchNotificationList({ limit: 40 });
      setNotifications(rows);
      // Keep header badge in sync without a second full jobs fetch.
      void fetchNotificationBadge().catch(() => {});
    } catch {
      /* retry on next poll */
    }
  }, []);

  useEffect(() => {
    if (!hasSession()) navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    loadNotifications();
    const poll = setInterval(loadNotifications, 45000);
    const socket = getRealtimeSocket();
    socket?.on("job:update", loadNotifications);
    socket?.on("job:offer", loadNotifications);
    return () => {
      clearInterval(poll);
      socket?.off("job:update", loadNotifications);
      socket?.off("job:offer", loadNotifications);
    };
  }, [loadNotifications]);

  // Keeps the offer countdowns ticking.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const jobNotes = notifications.filter((n) => n.type !== "job_offer");
  const unreadCount = jobNotes.filter((n) => !n.read_at).length;

  const act = async (offerId, action) => {
    setBusyId(offerId);
    setError("");
    try {
      const res = await fetch(`/api/jobs/offers/${offerId}/${action}`, {
        method: "POST",
        headers: sessionAuthHeaders(),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) {
        throw new Error(body.message || "Could not update this job");
      }
      await refresh();
      await loadNotifications();
      if (action === "accept") navigate("/driver/map");
    } catch (err) {
      setError(err.message);
      refresh();
    } finally {
      setBusyId("");
    }
  };

  const markRead = async (note) => {
    if (note.read_at) return;
    try {
      await fetch(`/api/notifications/${note.id}/read`, {
        method: "PATCH",
        headers: sessionAuthHeaders(),
      });
      setNotifications((rows) => {
        const next = rows.map((r) =>
          r.id === note.id ? { ...r, read_at: new Date().toISOString() } : r
        );
        writeCachedNotificationList(next);
        return next;
      });
      void fetchNotificationBadge().catch(() => {});
    } catch {
      /* ignore */
    }
  };

  const openNotification = async (note) => {
    await markRead(note);
    if (note.type === "rating_received") {
      const bookingId = note.metadata?.booking_id;
      navigate(
        bookingId ? `/driver/completed?booking=${bookingId}` : "/driver/completed"
      );
    }
  };

  const markAllRead = async () => {
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        headers: sessionAuthHeaders(),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) throw new Error(body.message || "Could not mark all read");
      setNotifications((rows) => {
        const next = rows.map((r) =>
          r.type === "job_offer" ? r : { ...r, read_at: r.read_at || new Date().toISOString() }
        );
        writeCachedNotificationList(next);
        return next;
      });
      void fetchNotificationBadge().catch(() => {});
    } catch {
      const unread = jobNotes.filter((n) => !n.read_at);
      await Promise.all(unread.map((n) => markRead(n)));
    }
  };

  return (
    <Box
      sx={{
        minHeight: "calc(100dvh - 64px)",
        width: "100%",
        bgcolor: HOME.warmWhite,
        pb: { xs: 4, md: 5 },
        fontFamily: HOME.fontBody,
      }}
    >
      {/* Full-width edge-to-edge hero header */}
      <Box
        sx={{
          position: "relative",
          overflow: "hidden",
          width: "100%",
          px: { xs: 2, sm: 3, md: 5 },
          py: { xs: 3, sm: 4 },
          mb: { xs: 3, md: 4 },
          background: HOME.navyGradient,
          color: "#fff",
          boxShadow: HOME.shadowSm,
        }}
      >
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background: HOME.heroBackgroundAccent,
          }}
        />
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ xs: "flex-start", md: "center" }}
          justifyContent="space-between"
          spacing={2.5}
          sx={{ position: "relative", zIndex: 1 }}
        >
          <Box>
            <Chip
              icon={<SensorsRoundedIcon sx={{ color: "#6ee7b7 !important", fontSize: "16px !important" }} />}
              label="Live dispatch"
              size="small"
              sx={{
                mb: 1.25,
                bgcolor: "rgba(255,255,255,0.12)",
                color: "#fff",
                fontWeight: 700,
                border: "1px solid rgba(255,255,255,0.18)",
              }}
            />
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 800,
                fontSize: { xs: "1.45rem", sm: "1.85rem" },
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
              }}
            >
              Job offers & notifications
            </Typography>
            <Typography sx={{ color: "rgba(255,255,255,0.78)", fontSize: "0.92rem", mt: 0.75, maxWidth: 620 }}>
              Any verified driver on the LODIT network can accept. First to accept gets the job.
            </Typography>
          </Box>

          <Box
            sx={{
              width: { xs: "100%", md: "auto" },
              display: { xs: "grid", md: "flex" },
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 1.25,
            }}
          >
            {[
              { label: "Offers", value: offers.length, highlight: offers.length > 0 },
              { label: "Active", value: active.length, highlight: active.length > 0 },
              { label: "Unread", value: unreadCount, highlight: unreadCount > 0 },
            ].map((stat) => (
              <Box
                key={stat.label}
                sx={{
                  minWidth: { xs: 0, md: 88 },
                  px: { xs: 1.25, sm: 2 },
                  py: 1.15,
                  borderRadius: 2.5,
                  bgcolor: stat.highlight ? "rgba(241,90,34,0.22)" : "rgba(255,255,255,0.09)",
                  border: stat.highlight ? "1px solid rgba(241,90,34,0.55)" : "1px solid rgba(255,255,255,0.14)",
                  textAlign: "center",
                }}
              >
                <Typography sx={{ fontWeight: 800, fontSize: "1.25rem", lineHeight: 1.1 }}>
                  {stat.value}
                </Typography>
                <Typography sx={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.75)", fontWeight: 600 }}>
                  {stat.label}
                </Typography>
              </Box>
            ))}
          </Box>
        </Stack>
      </Box>

      {/* Full-width responsive body */}
      <Box sx={{ width: "100%", px: { xs: 2, sm: 3, md: 5 } }}>
        {error ? (
          <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2.5 }} onClose={() => setError("")}>
            {error}
          </Alert>
        ) : null}

        {/* Full-width Active jobs section */}
        <Box sx={{ mb: 4, width: "100%" }}>
          <SectionHeader title="Your active jobs" count={active.length} accent="#2e7d32" />
          {active.length === 0 ? (
            <Card
              sx={{
                p: 2.5,
                borderRadius: 3,
                border: `1px dashed ${HOME.border}`,
                bgcolor: "#fff",
                boxShadow: "none",
                width: "100%",
              }}
            >
              <Typography sx={{ color: HOME.inkMuted, fontSize: "0.9rem" }}>
                No active jobs right now. Accepted jobs will appear here with pickup and delivery controls.
              </Typography>
            </Card>
          ) : (
            <Stack spacing={1.75} sx={{ width: "100%" }}>
              {active.map((job) => (
                <Card
                  key={job.id}
                  sx={{
                    width: "100%",
                    borderRadius: 3.5,
                    border: `1px solid ${HOME.border}`,
                    borderLeft: "5px solid #2e7d32",
                    bgcolor: "#fff",
                    boxShadow: HOME.shadowSm,
                    overflow: "hidden",
                  }}
                >
                  <Box sx={{ p: { xs: 2.25, md: 2.75 } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Chip
                        size="small"
                        icon={<LocalShippingRoundedIcon sx={{ fontSize: "15px !important" }} />}
                        label="Active delivery"
                        sx={{
                          fontWeight: 700,
                          bgcolor: "rgba(46,125,50,0.1)",
                          color: "#2e7d32",
                        }}
                      />
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<RoomRoundedIcon sx={{ fontSize: 16 }} />}
                        onClick={() => navigate("/driver/map")}
                        sx={{
                          textTransform: "none",
                          fontWeight: 700,
                          borderRadius: 2,
                          color: HOME.navyDeep,
                          borderColor: HOME.border,
                        }}
                      >
                        Open map
                      </Button>
                    </Stack>

                    <RouteStops pickup={job.pickup_address_text} dropoff={job.delivery_address_text} horizontal />
                  </Box>

                  <Box sx={{ px: { xs: 2.25, md: 2.75 }, py: 1.5, bgcolor: HOME.sky, borderTop: `1px solid ${HOME.border}` }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} flexWrap="wrap" useFlexGap>
                      <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: HOME.navyDeep }}>
                        Status: {DELIVERY_STATUS_LABEL[job.delivery_status] || job.delivery_status || "Assigned"}
                      </Typography>
                      <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
                        Use the live map to mark pickup, transit, or delivery.
                      </Typography>
                    </Stack>
                  </Box>
                </Card>
              ))}
            </Stack>
          )}
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.45fr) minmax(320px, 1fr)" },
            gap: { xs: 3.5, lg: 4 },
            alignItems: "start",
          }}
        >
          {/* Left column: Open offers */}
          <Box sx={{ minWidth: 0 }}>
          <SectionHeader title="Open offers" count={offers.length} accent={HOME.gold} />
          {offers.length === 0 ? (
            <WaitingOffersCard onOpenMap={() => navigate("/driver/map")} />
          ) : (
            <Stack spacing={1.75}>
              {offers.map((offer) => {
                const left = secondsLeft(offer.expires_at, now);
                const expired = left <= 0;
                return (
                  <Card
                    key={offer.id}
                    sx={{
                      p: 2.5,
                      borderRadius: 3.5,
                      border: expired ? `1px solid ${HOME.border}` : `1px solid ${HOME.borderGold}`,
                      borderLeft: `5px solid ${expired ? HOME.inkSoft : HOME.gold}`,
                      bgcolor: "#fff",
                      boxShadow: expired ? "none" : HOME.shadowSm,
                      opacity: expired ? 0.65 : 1,
                      transition: "transform 0.18s ease, box-shadow 0.18s ease",
                      "&:hover": expired ? {} : { transform: "translateY(-2px)", boxShadow: HOME.shadowMd },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Chip
                        size="small"
                        label={expired ? "Expired" : `Expires in ${left}s`}
                        sx={{
                          fontWeight: 800,
                          bgcolor: expired ? "rgba(11,31,58,0.08)" : "rgba(241,90,34,0.12)",
                          color: expired ? HOME.inkMuted : HOME.gold,
                        }}
                      />
                      <Typography sx={{ fontWeight: 900, color: HOME.navyDeep, fontSize: "1.15rem" }}>
                        {money(offer)}
                      </Typography>
                    </Stack>

                    <RouteStops pickup={offer.pickup_address_text} dropoff={offer.delivery_address_text} />

                    {offer.cargo_summary ? (
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 1.5 }}>
                        <Inventory2RoundedIcon sx={{ fontSize: 16, color: HOME.inkSoft }} />
                        <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted, fontWeight: 600 }}>
                          {String(offer.cargo_summary).replace(/_/g, " ")}
                        </Typography>
                      </Stack>
                    ) : null}

                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 2, flexWrap: "wrap" }} useFlexGap>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={busyId === offer.id || expired}
                        onClick={() => act(offer.id, "accept")}
                        sx={{
                          textTransform: "none",
                          fontWeight: 800,
                          borderRadius: 2,
                          px: 2.25,
                          bgcolor: HOME.gold,
                          "&:hover": { bgcolor: HOME.goldMuted },
                        }}
                      >
                        Accept job
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={busyId === offer.id || expired}
                        onClick={() => act(offer.id, "decline")}
                        sx={{
                          textTransform: "none",
                          fontWeight: 700,
                          borderRadius: 2,
                          color: HOME.navyDeep,
                          borderColor: HOME.border,
                        }}
                      >
                        Decline
                      </Button>
                      <Button
                        size="small"
                        startIcon={<RoomRoundedIcon sx={{ fontSize: 16 }} />}
                        onClick={() => navigate("/driver/map")}
                        sx={{ textTransform: "none", fontWeight: 700, color: HOME.navyDeep, ml: "auto" }}
                      >
                        See on map
                      </Button>
                    </Stack>
                  </Card>
                );
              })}
            </Stack>
          )}
        </Box>

          {/* Right column: Notifications */}
          <Box sx={{ minWidth: 0 }}>
          <SectionHeader
            title="Notifications"
            count={jobNotes.length}
            accent={HOME.navyDeep}
            action={
              unreadCount > 0 ? (
                <Button
                  size="small"
                  startIcon={<CheckCircleRoundedIcon sx={{ fontSize: 16 }} />}
                  onClick={markAllRead}
                  sx={{ textTransform: "none", fontWeight: 700, color: HOME.navyDeep }}
                >
                  Mark all read
                </Button>
              ) : null
            }
          />
          {jobNotes.length === 0 ? (
            <Card
              sx={{
                p: 2.5,
                borderRadius: 3,
                border: `1px dashed ${HOME.border}`,
                bgcolor: "#fff",
                boxShadow: "none",
              }}
            >
              <Typography sx={{ color: HOME.inkMuted, fontSize: "0.9rem" }}>
                No notifications yet. Job updates and assignments will show up here.
              </Typography>
            </Card>
          ) : (
            <Stack spacing={1.25}>
              {jobNotes.slice(0, 30).map((note) => {
                const isUnread = !note.read_at;
                return (
                  <Card
                    key={note.id}
                    onClick={() => openNotification(note)}
                    sx={{
                      cursor:
                        isUnread || note.type === "rating_received" ? "pointer" : "default",
                      p: 2,
                      borderRadius: 3,
                      bgcolor: isUnread ? "rgba(241,90,34,0.06)" : "#fff",
                      border: isUnread ? `1px solid ${HOME.borderGold}` : `1px solid ${HOME.border}`,
                      boxShadow: "none",
                      transition: "background-color 0.15s ease",
                      "&:hover":
                        isUnread || note.type === "rating_received"
                          ? { bgcolor: "rgba(241,90,34,0.1)" }
                          : {},
                    }}
                  >
                    <Stack direction="row" spacing={1.5} alignItems="flex-start">
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: 2,
                          bgcolor: isUnread ? "rgba(241,90,34,0.14)" : HOME.sky,
                          color: isUnread ? HOME.gold : HOME.navyDeep,
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                          mt: 0.25,
                        }}
                      >
                        {isUnread ? (
                          <NotificationsActiveRoundedIcon fontSize="small" />
                        ) : (
                          <NotificationsNoneRoundedIcon fontSize="small" />
                        )}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <Typography sx={{ fontWeight: 800, fontSize: "0.92rem", color: HOME.navyDeep }}>
                            {note.title || "Update"}
                          </Typography>
                          {isUnread ? (
                            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: HOME.gold, flexShrink: 0 }} />
                          ) : null}
                        </Stack>
                        <Typography sx={{ fontSize: "0.85rem", color: HOME.inkMuted, mt: 0.35, lineHeight: 1.45 }}>
                          {note.body}
                        </Typography>
                        <Typography sx={{ fontSize: "0.72rem", color: HOME.inkSoft, mt: 0.6, fontWeight: 600 }}>
                          {note.created_at ? new Date(note.created_at).toLocaleString() : ""}
                        </Typography>
                      </Box>
                    </Stack>
                  </Card>
                );
              })}
            </Stack>
          )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
