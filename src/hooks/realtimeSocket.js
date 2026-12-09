import { io } from "socket.io-client";
import { getToken } from "../auth/sessionAuth";

let socket = null;

/** Shared socket for the signed-in user. Recreated if the token changes (new login). */
export function getRealtimeSocket() {
  const token = getToken();
  if (!token) return null;

  if (socket && socket.auth?.token !== token) {
    socket.disconnect();
    socket = null;
  }
  if (!socket) {
    socket = io({
      path: "/socket.io",
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelayMax: 10000,
    });
  }
  return socket;
}

export function disconnectRealtime() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
