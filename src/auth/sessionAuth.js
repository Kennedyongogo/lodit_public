/**
 * Public marketplace auth — separate sessions for customer and driver in the
 * same browser. Admin uses lodit_admin portalAuth (sessionStorage) and never
 * shares these keys.
 *
 * Storage layout:
 *   lodit_session_customer = { token, user }
 *   lodit_session_driver   = { token, user }
 *   lodit_active_role      = "customer" | "driver"
 */

const ACTIVE_ROLE_KEY = "lodit_active_role";
const LEGACY_TOKEN = "token";
const LEGACY_USER = "user";

function sessionKey(role) {
  return `lodit_session_${role}`;
}

export function normalizeRole(role) {
  if (role === "driver") return "driver";
  if (role === "customer") return "customer";
  // Admins browsing the public customer portal use the customer slot.
  if (role === "admin") return "customer";
  return null;
}

export function resolveRoleFromPath(pathname = window.location.pathname) {
  if (pathname.startsWith("/driver")) return "driver";
  if (pathname.startsWith("/customer")) return "customer";
  return null;
}

function readSlot(role) {
  const key = normalizeRole(role);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(sessionKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user) return null;
    return { role: key, token: parsed.token, user: parsed.user };
  } catch {
    return null;
  }
}

function writeSlot(role, token, user) {
  const key = normalizeRole(role);
  if (!key || !token || !user) return;
  localStorage.setItem(sessionKey(key), JSON.stringify({ token, user }));
}

function clearSlot(role) {
  const key = normalizeRole(role);
  if (!key) return;
  localStorage.removeItem(sessionKey(key));
}

/** One-time migration from the old shared token/user keys. */
function migrateLegacyIfNeeded() {
  const legacyToken = localStorage.getItem(LEGACY_TOKEN);
  const legacyUserRaw = localStorage.getItem(LEGACY_USER);
  if (!legacyToken || !legacyUserRaw) return;

  try {
    const user = JSON.parse(legacyUserRaw);
    const role = normalizeRole(user?.role);
    if (role && !readSlot(role)) {
      writeSlot(role, legacyToken, user);
      localStorage.setItem(ACTIVE_ROLE_KEY, role);
    }
  } catch {
    /* ignore bad legacy payload */
  }

  localStorage.removeItem(LEGACY_TOKEN);
  localStorage.removeItem(LEGACY_USER);
}

function resolveRole(explicitRole) {
  migrateLegacyIfNeeded();
  if (explicitRole) return normalizeRole(explicitRole);
  return (
    resolveRoleFromPath() ||
    normalizeRole(localStorage.getItem(ACTIVE_ROLE_KEY)) ||
    (readSlot("driver") ? "driver" : null) ||
    (readSlot("customer") ? "customer" : null)
  );
}

export function getActiveRole() {
  return resolveRole(null);
}

export function setActiveRole(role) {
  const key = normalizeRole(role);
  if (key) localStorage.setItem(ACTIVE_ROLE_KEY, key);
}

/** Save a login without wiping the other role's session. */
export function saveSession(user, token) {
  const role = normalizeRole(user?.role);
  if (!role || !token) {
    throw new Error("Invalid marketplace session");
  }
  writeSlot(role, token, user);
  setActiveRole(role);
  // Keep legacy keys empty so nothing accidentally reuses a shared slot.
  localStorage.removeItem(LEGACY_TOKEN);
  localStorage.removeItem(LEGACY_USER);
  return role;
}

export function getToken(role) {
  const slot = readSlot(resolveRole(role));
  return slot?.token || null;
}

export function getUser(role) {
  const slot = readSlot(resolveRole(role));
  return slot?.user || null;
}

export function updateStoredUser(nextUser, role) {
  const key = resolveRole(role || nextUser?.role);
  const slot = readSlot(key);
  if (!slot?.token || !nextUser) return null;
  writeSlot(key, slot.token, nextUser);
  return nextUser;
}

/** Clear only one role (current route by default). Leaves the other logged in. */
export function clearSession(role) {
  const key = resolveRole(role);
  if (key) clearSlot(key);

  const active = normalizeRole(localStorage.getItem(ACTIVE_ROLE_KEY));
  if (active === key) {
    const fallback = readSlot("driver") ? "driver" : readSlot("customer") ? "customer" : null;
    if (fallback) localStorage.setItem(ACTIVE_ROLE_KEY, fallback);
    else localStorage.removeItem(ACTIVE_ROLE_KEY);
  }

  localStorage.removeItem(LEGACY_TOKEN);
  localStorage.removeItem(LEGACY_USER);
}

export function hasSession(role) {
  return Boolean(getToken(role));
}

export function sessionAuthHeaders({ json = true, role } = {}) {
  const token = getToken(role);
  return {
    Accept: "application/json",
    ...(json ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function listSignedInRoles() {
  migrateLegacyIfNeeded();
  return ["customer", "driver"].filter((role) => Boolean(readSlot(role)));
}
