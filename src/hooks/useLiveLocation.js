import { useCallback, useEffect, useRef, useState } from "react";
import { sessionAuthHeaders } from "../auth/sessionAuth";
import { getRealtimeSocket } from "./realtimeSocket";

function distanceMeters(a, b) {
  if (!a || !b) return Infinity;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Uber-style continuous GPS tracking with backend sync.
 * Pushes when moved enough OR when min interval elapses.
 */
export default function useLiveLocation({
  enabled = true,
  minIntervalMs = 2500,
  minMoveMeters = 8,
  forceIntervalMs = 10000,
} = {}) {
  const [location, setLocation] = useState(null);
  const [error, setError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [online, setOnline] = useState(false);
  const lastSentRef = useRef(null);
  const lastSentAtRef = useRef(0);

  const pushLocation = useCallback(async (coords) => {
    const res = await fetch("/api/map/me/location", {
      method: "PATCH",
      headers: sessionAuthHeaders(),
      body: JSON.stringify({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy_m: coords.accuracy ?? null,
        heading: coords.heading ?? null,
        speed_mps: coords.speed ?? null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Unable to sync location");
    }
    lastSentRef.current = {
      latitude: coords.latitude,
      longitude: coords.longitude,
    };
    lastSentAtRef.current = Date.now();
    try {
      sessionStorage.setItem(
        "lodit_last_gps",
        JSON.stringify({
          latitude: coords.latitude,
          longitude: coords.longitude,
          at: Date.now(),
        })
      );
    } catch {
      /* ignore */
    }
    setLastSyncedAt(new Date());
    setOnline(true);
    return data;
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    if (!navigator.geolocation) {
      setError("Geolocation is not supported on this device.");
      return undefined;
    }

    let cancelled = false;

    const maybePush = async (coords) => {
      const now = Date.now();
      const moved = distanceMeters(lastSentRef.current, coords);
      const dueByInterval = now - lastSentAtRef.current >= forceIntervalMs;
      const dueByMove =
        moved >= minMoveMeters && now - lastSentAtRef.current >= minIntervalMs;

      if (!lastSentRef.current || dueByInterval || dueByMove) {
        try {
          await pushLocation(coords);
          if (!cancelled) setError("");
        } catch (err) {
          if (!cancelled) {
            setError(err.message || "Location sync failed");
            setOnline(false);
          }
        }
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
        };
        setLocation(coords);
        void maybePush(coords);
      },
      (geoErr) => {
        setError(geoErr.message || "Unable to capture location. Please allow GPS access.");
        setOnline(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 20000,
      }
    );

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [enabled, forceIntervalMs, minIntervalMs, minMoveMeters, pushLocation]);

  // Server / demo GPS echo — moves the driver map during simulated trips (Uber-like).
  useEffect(() => {
    if (!enabled) return undefined;
    const socket = getRealtimeSocket();
    if (!socket) return undefined;

    const onServerLocation = (payload) => {
      if (payload?.latitude == null || payload?.longitude == null) return;
      const coords = {
        latitude: Number(payload.latitude),
        longitude: Number(payload.longitude),
        accuracy: payload.accuracy_m ?? 15,
        heading: payload.heading ?? null,
        speed: payload.speed_mps ?? 8,
        source: payload.source || "server",
      };
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return;
      setLocation(coords);
      lastSentRef.current = {
        latitude: coords.latitude,
        longitude: coords.longitude,
      };
      lastSentAtRef.current = Date.now();
      setOnline(true);
      setError("");
    };

    socket.on("map:location", onServerLocation);
    return () => {
      socket.off("map:location", onServerLocation);
    };
  }, [enabled]);

  return {
    location,
    error,
    lastSyncedAt,
    online,
    pushLocation,
  };
}