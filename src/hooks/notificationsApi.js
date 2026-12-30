import { sessionAuthHeaders, getUser } from "../auth/sessionAuth";

function userId() {
  return getUser()?.id || null;
}

function badgeKey(id = userId()) {
  return id ? `lodit-notif-badge:v1:${id}` : null;
}

function listKey(id = userId()) {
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

export function writeCachedBadge(data, id) {
  const key = badgeKey(id);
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

export function writeCachedNotificationList(rows, id) {
  const key = listKey(id);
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

const badgeInflight = new Map();
const listInflight = new Map();

/** Lean header badge — counts only. */
export async function fetchNotificationBadge() {
  const id = userId();
  if (badgeInflight.has(id)) return badgeInflight.get(id);
  const request = (async () => {
    const res = await fetch("/api/notifications/badge", {
      headers: sessionAuthHeaders({ json: false }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      throw new Error(body.message || "Could not load notification badge");
    }
    const data = {
      unread_count: Number(body.data?.unread_count || 0),
      open_offers: Number(body.data?.open_offers || 0),
      badge_count: Number(body.data?.badge_count || 0),
    };
    writeCachedBadge(data, id);
    return data;
  })().finally(() => {
    badgeInflight.delete(id);
  });
  badgeInflight.set(id, request);
  return request;
}

/** Recent notifications for the jobs page list. */
export async function fetchNotificationList({ limit = 40 } = {}) {
  const id = userId();
  if (listInflight.has(id)) return listInflight.get(id);
  const request = (async () => {
    const params = new URLSearchParams({ limit: String(limit) });
    const res = await fetch(`/api/notifications?${params}`, {
      headers: sessionAuthHeaders({ json: false }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      throw new Error(body.message || "Could not load notifications");
    }
    const rows = body.data || [];
    writeCachedNotificationList(rows, id);
    return rows;
  })().finally(() => {
    listInflight.delete(id);
  });
  listInflight.set(id, request);
  return request;
}