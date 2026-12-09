import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, IconButton, Tooltip } from "@mui/material";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import { HOME } from "../Home/homeShared";
import { getRealtimeSocket } from "../../hooks/realtimeSocket";
import {
  fetchNotificationBadge,
  readCachedBadge,
  writeCachedBadge,
} from "../../hooks/notificationsApi";
import { hasSession } from "../../auth/sessionAuth";

// ---- Ring: a short two-tone chime. Browsers only allow audio after a user tap,
// so we unlock the audio context on the first pointer/key press.
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  return audioCtx;
}

if (typeof window !== "undefined" && !window.__loditAudioUnlock) {
  window.__loditAudioUnlock = true;
  const unlock = () => {
    const ctx = getAudioCtx();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

function playRing() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const tone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = ctx.currentTime + start;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.28, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };
    [0, 0.35, 0.7].forEach((s) => {
      tone(880, s, 0.22);
      tone(1175, s, 0.22);
    });
  } catch {
    /* sound blocked — visual + vibration still fire */
  }
  if (navigator.vibrate) navigator.vibrate([200, 120, 200, 120, 200]);
}

function notifyBrowser(offer) {
  if (!document.hidden) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    new Notification("New job offer", {
      body: `${offer.pickup_address_text || "Pickup"} · ${offer.currency || "KES"} ${Number(offer.total_amount || 0).toLocaleString()}`,
      tag: offer.id,
    });
  } catch {
    /* ignore */
  }
}

/**
 * Header bell for drivers. Badge paints from session cache immediately, then
 * revalidates via a lean /badge endpoint (not the heavy jobs bundle).
 */
export default function DispatchBell() {
  const navigate = useNavigate();
  const [badge, setBadge] = useState(() => readCachedBadge());

  const refreshBadge = useCallback(async () => {
    if (!hasSession()) return;
    try {
      const next = await fetchNotificationBadge();
      setBadge(next);
    } catch {
      /* keep cached badge; next poll retries */
    }
  }, []);

  useEffect(() => {
    if (!hasSession()) return undefined;

    void refreshBadge();
    const poll = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void refreshBadge();
    }, 45000);

    const socket = getRealtimeSocket();
    const onOffer = (offer) => {
      playRing();
      notifyBrowser(offer);
      setBadge((prev) => {
        const next = {
          unread_count: prev.unread_count || 0,
          open_offers: (prev.open_offers || 0) + 1,
          badge_count: (prev.badge_count || 0) + 1,
        };
        writeCachedBadge(next);
        return next;
      });
      void refreshBadge();
    };
    const onChange = () => {
      void refreshBadge();
    };

    socket?.on("job:offer", onOffer);
    socket?.on("job:offer:closed", onChange);
    socket?.on("job:update", onChange);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshBadge();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(poll);
      socket?.off("job:offer", onOffer);
      socket?.off("job:offer:closed", onChange);
      socket?.off("job:update", onChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshBadge]);

  const badgeCount = Number(badge?.badge_count || 0);

  const openJobs = () => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    getAudioCtx()?.resume?.().catch(() => {});
    navigate("/driver/jobs");
  };

  return (
    <Tooltip title="Job offers & notifications">
      <IconButton
        onClick={openJobs}
        aria-label="Job offers and notifications"
        sx={{
          color: HOME.navyDeep,
          bgcolor: "#fff",
          border: `1px solid ${HOME.border}`,
          borderRadius: 2,
          width: 40,
          height: 40,
          "&:hover": { bgcolor: "rgba(11,31,58,0.05)" },
        }}
      >
        <Badge
          badgeContent={badgeCount}
          max={99}
          invisible={badgeCount === 0}
          sx={{
            "& .MuiBadge-badge": {
              bgcolor: HOME.gold,
              color: "#fff",
              fontWeight: 800,
              fontSize: "0.68rem",
            },
          }}
        >
          {badgeCount > 0 ? (
            <NotificationsActiveRoundedIcon sx={{ color: HOME.gold }} />
          ) : (
            <NotificationsRoundedIcon />
          )}
        </Badge>
      </IconButton>
    </Tooltip>
  );
}
