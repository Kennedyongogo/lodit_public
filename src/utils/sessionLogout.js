import { clearSession, getActiveRole, getToken } from "../auth/sessionAuth";

/**
 * Signs the user out. Clears the local session immediately so the UI can
 * redirect without waiting on the network. The API call runs in the background
 * (keepalive) so drivers are still marked offline / last GPS is captured.
 * Only clears the active role session — the other role stays signed in.
 */
export async function sessionLogout(role) {
  const activeRole = role || getActiveRole();
  const token = getToken(activeRole);
  let body = {};
  try {
    const raw = sessionStorage.getItem("lodit_last_gps");
    if (raw) {
      const gps = JSON.parse(raw);
      if (Number.isFinite(Number(gps.latitude)) && Number.isFinite(Number(gps.longitude))) {
        body = {
          latitude: Number(gps.latitude),
          longitude: Number(gps.longitude),
        };
      }
    }
  } catch {
    body = {};
  }

  try {
    if (activeRole === "driver") sessionStorage.removeItem("lodit_last_gps");
  } catch {
    /* ignore */
  }
  clearSession(activeRole);

  if (!token) return;

  // Fire-and-forget: do not block redirect on server round-trip.
  fetch("/api/auth/logout", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {
    /* local session already cleared */
  });
}
