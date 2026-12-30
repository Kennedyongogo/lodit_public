/**
 * Public marketplace auth — separate sessions for customer and driver in the
 * same browser. Admin uses lodit_admin portalAuth (sessionStorage) and never
 * shares these keys.
 *
 * Storage layout:
 *   lodit_session_customer = { token, user }
 *   lodit_session_driver   = { token, user }
 *   lodit_active_role      = "customer" | "driver" (last role used in this browser)
 *   lodit_tab_role         = same, in sessionStorage, so each tab keeps its own role
 */

const ACTIVE_ROLE_KEY = "lodit_active_role";
const TAB_ROLE_KEY = "lodit_tab_role";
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

function readTabRole() {
  try {
    return normalizeRole(sessionStorage.getItem(TAB_ROLE_KEY));
  } catch {
    return null;
  }
}

function writeTabRole(role) {
  try {
    if (role) sessionStorage.setItem(TAB_ROLE_KEY, role);
    else sessionStorage.removeItem(TAB_ROLE_KEY);
  } catch {
    /* storage unavailable; the shared role still applies */
  }
}

function resolveRole(explicitRole) {
  migrateLegacyIfNeeded();
  if (explicitRole) return normalizeRole(explicitRole);
  const pathRole = resolveRoleFromPath();
  if (pathRole) {
    if (readTabRole() !== pathRole && readSlot(pathRole)) writeTabRole(pathRole);
    return pathRole;
  }
  // Shared pages such as /privacy follow the role this tab was last using.
  const tabRole = readTabRole();
  const role =
    [tabRole, normalizeRole(localStorage.getItem(ACTIVE_ROLE_KEY)), "driver", "customer"].find(
      (candidate) => candidate && readSlot(candidate)
    ) || null;
  if (role && role !== tabRole) writeTabRole(role);
  return role;
}

export function getActiveRole() {
  return resolveRole(null);
}

export function setActiveRole(role) {
  const key = normalizeRole(role);
  if (!key) return;
  localStorage.setItem(ACTIVE_ROLE_KEY, key);
  writeTabRole(key);
}

/** Full page load, so no state or pending request carries over between roles. */
export function switchToRole(role, { replace = false } = {}) {
  const key = normalizeRole(role);
  if (!key) return;
  setActiveRole(key);
  const path = `/${key}/home`;
  if (replace) window.location.replace(path);
  else window.location.assign(path);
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
  // Ignore a late response that belongs to a different account.
  if (nextUser.id && slot.user.id && String(nextUser.id) !== String(slot.user.id)) return null;
  writeSlot(key, slot.token, nextUser);
  return nextUser;
}

/** Clear only one role (current route by default). Leaves the other logged in. */
export function clearSession(role) {
  const key = resolveRole(role);
  if (key) clearSlot(key);
  if (key && readTabRole() === key) writeTabRole(null);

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

function isExpired(token) {
  try {
    const payload = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    return Number.isFinite(exp) && exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

/** Roles with a session that is still usable. */
export function listSignedInRoles() {
  migrateLegacyIfNeeded();
  return ["customer", "driver"].filter((role) => {
    const slot = readSlot(role);
    return Boolean(slot) && !isExpired(slot.token);
  });
}
