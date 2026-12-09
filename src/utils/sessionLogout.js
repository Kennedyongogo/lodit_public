import { clearSession, getActiveRole, getToken } from "../auth/sessionAuth";

/**
 * Signs the user out through the API so drivers are marked offline and their
 * last GPS point is captured for customer matching.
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

  if (token) {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        keepalive: true,
      });
    } catch {
      /* still clear the local session */
    }
  }

  try {
    if (activeRole === "driver") sessionStorage.removeItem("lodit_last_gps");
  } catch {
    /* ignore */
  }
  clearSession(activeRole);
}
