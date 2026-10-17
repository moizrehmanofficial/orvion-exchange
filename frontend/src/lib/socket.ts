import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export const connectSocket = (token: string): Socket => {
  if (socket?.connected) return socket;

  // Sirf aakhir ka "/api" hatao, kyunki Socket.io ko server ka base URL chahiye
  const baseUrl = process.env.NEXT_PUBLIC_API_URL!.replace(/\/api\/?$/, "");

  socket = io(baseUrl, {
    auth: { token },
    transports: ["websocket"],
  });

  socket.on("connect_error", (err) => {
    console.error("Socket connection error:", err.message);
  });

  return socket;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};

export const getSocket = (): Socket | null => socket;