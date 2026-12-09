import { useCallback, useEffect, useRef, useState } from "react";
import { sessionAuthHeaders, hasSession } from "../auth/sessionAuth";
import { getRealtimeSocket } from "./realtimeSocket";

/**
 * Driver's pending job offers + accepted active jobs.
 * Refreshes on socket events and on a slow poll as a fallback.
 * `onNewOffer(offer)` fires when a new offer arrives over the socket.
 */
export default function useDriverJobs({ enabled = true, onNewOffer } = {}) {
  const [offers, setOffers] = useState([]);
  const [active, setActive] = useState([]);
  const [loading, setLoading] = useState(false);
  const onNewOfferRef = useRef(onNewOffer);
  onNewOfferRef.current = onNewOffer;

  const refresh = useCallback(async () => {
    if (!enabled || !hasSession()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/jobs/driver", { headers: sessionAuthHeaders({ json: false }) });
      if (!res.ok) return;
      const body = await res.json();
      setOffers(body.data?.offers || []);
      setActive(body.data?.active || []);
    } catch {
      /* network blip — next poll retries */
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    // Socket events drive most updates; poll is a slow safety net only.
    const poll = setInterval(refresh, 30000);

    const socket = getRealtimeSocket();
    const onOffer = (offer) => {
      refresh();
      onNewOfferRef.current?.(offer);
    };
    const onChange = () => refresh();

    socket?.on("job:offer", onOffer);
    socket?.on("job:offer:closed", onChange);
    socket?.on("job:update", onChange);

    return () => {
      clearInterval(poll);
      socket?.off("job:offer", onOffer);
      socket?.off("job:offer:closed", onChange);
      socket?.off("job:update", onChange);
    };
  }, [enabled, refresh]);

  return { offers, active, loading, refresh };
}