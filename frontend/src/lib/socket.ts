import axios from "axios";
import { io, Socket } from "socket.io-client";
import { useAuthStore } from "@/store/authStore";

let socket: Socket | null = null;

export const connectSocket = (token: string): Socket => {
  if (socket?.connected) return socket;

  // Remove only the trailing "/api", because Socket.io needs the server's base URL
  const baseUrl = process.env.NEXT_PUBLIC_API_URL!.replace(/\/api\/?$/, "");

  socket = io(baseUrl, {
    // Read the latest token on every (re)connect, not only the one we started with
    auth: (cb) => cb({ token: useAuthStore.getState().accessToken || token }),
    transports: ["websocket"],
  });

  socket.on("connect_error", async (err) => {
    console.error("Socket connection error:", err.message);
    if (err.message !== "Invalid or expired token") return;

    // The access token expired while the socket was offline: refresh it once.
    // The layouts reconnect the socket when the stored token changes.
    try {
      const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`, {}, { withCredentials: true });
      useAuthStore.getState().setAccessToken(res.data.accessToken);
    } catch {
      useAuthStore.getState().logout();
    }
  });

  return socket;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};

export const getSocket = (): Socket | null => socket;