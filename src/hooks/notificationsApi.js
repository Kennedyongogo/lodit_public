function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function userId() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null")?.id || null;
  } catch {
    return null;
  }
}

function badgeKey() {
  const id = userId();
  return id ? `lodit-notif-badge:v1:${id}` : null;
}

function listKey() {
  const id = userId();
  return id ? `lodit-notif-list:v1:${id}` : null;
}

export function readCachedBadge() {
  const key = badgeKey();
  if (!key) return { unread_count: 0, open_offers: 0, badge_count: 0 };
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return { unread_count: 0, open_offers: 0, badge_count: 0 };
    const parsed = JSON.parse(raw);
    if (!parsed?.data || Date.now() - (parsed.savedAt || 0) > 120000) {
      return parsed?.data || { unread_count: 0, open_offers: 0, badge_count: 0 };
    }
    return parsed.data;
  } catch {
    return { unread_count: 0, open_offers: 0, badge_count: 0 };
  }
}

export function writeCachedBadge(data) {
  const key = badgeKey();
  if (!key || !data) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    /* ignore */
  }
}

export function readCachedNotificationList() {
  const key = listKey();
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeCachedNotificationList(rows) {
  const key = listKey();
  if (!key) return;
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), data: Array.isArray(rows) ? rows : [] })
    );
  } catch {
    /* ignore */
  }
}

export function clearNotificationCaches() {
  const b = badgeKey();
  const l = listKey();
  try {
    if (b) sessionStorage.removeItem(b);
    if (l) sessionStorage.removeItem(l);
  } catch {
    /* ignore */
  }
}

let badgeInflight = null;
let listInflight = null;

/** Lean header badge — counts only. */
export async function fetchNotificationBadge() {
  if (badgeInflight) return badgeInflight;
  badgeInflight = (async () => {
    const res = await fetch("/api/notifications/badge", { headers: authHeaders() });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      throw new Error(body.message || "Could not load notification badge");
    }
    const data = {
      unread_count: Number(body.data?.unread_count || 0),
      open_offers: Number(body.data?.open_offers || 0),
      badge_count: Number(body.data?.badge_count || 0),
    };
    writeCachedBadge(data);
    return data;
  })().finally(() => {
    badgeInflight = null;
  });
  return badgeInflight;
}

/** Recent notifications for the jobs page list. */
export async function fetchNotificationList({ limit = 40 } = {}) {
  if (listInflight) return listInflight;
  listInflight = (async () => {
    const params = new URLSearchParams({ limit: String(limit) });
    const res = await fetch(`/api/notifications?${params}`, { headers: authHeaders() });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      throw new Error(body.message || "Could not load notifications");
    }
    const rows = body.data || [];
    writeCachedNotificationList(rows);
    return rows;
  })().finally(() => {
    listInflight = null;
  });
  return listInflight;
}
