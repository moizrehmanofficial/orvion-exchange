import { Server } from "socket.io";
import { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model";

let io: Server;

export const initSocket = (httpServer: HttpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: (process.env.FRONTEND_URL || "http://localhost:3000").split(",").map((s) => s.trim()),
      credentials: true,
    },
  });

  // Har connection pe JWT verify karo — bina valid token ke connect hi nahi hone denge
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));

    let userId: string;
    try {
      userId = (jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as { userId: string }).userId;
    } catch {
      return next(new Error("Invalid or expired token"));
    }

    // Deleted or banned users cannot open a live connection
    const user = await User.findById(userId).select("role isBanned").catch(() => null);
    if (!user || user.isBanned) return next(new Error("Account unavailable"));

    (socket as any).userId = userId;
    (socket as any).isAdmin = user.role === "main_admin" || user.role === "sub_admin";
    next();
  });

  io.on("connection", (socket) => {
    const userId = (socket as any).userId;

    // Har user apne khud ke "room" mein join hota hai — isse humein targeted events
    // bhejne ka aasan tareeqa milta hai (sirf isi user ko, doosron ko nahi)
    socket.join(`user:${userId}`);
    socket.join("all-users"); // broadcast notifications ke liye

    if ((socket as any).isAdmin) socket.join("admins");

    console.log(`Socket connected: user ${userId}`);

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: user ${userId}`);
    });
  });

  return io;
};

// Closes every live connection of a user (after a ban, delete or role change).
// The browser reconnects with fresh rights, or is refused if the account is banned.
export const disconnectUser = (userId: string) => {
  if (!io) return;
  io.in(`user:${userId.toString()}`).disconnectSockets(true);
};

// Sirf ek specific user ko event bhejo
export const emitToUser = (userId: string, event: string, data: any) => {
  if (!io) return;
  io.to(`user:${userId.toString()}`).emit(event, data);
};

// Sab connected users ko event bhejo (broadcast notifications ke liye)
export const emitToAll = (event: string, data: any) => {
  if (!io) return;
  io.to("all-users").emit(event, data);
};

// Sirf admins ko event bhejo (naya deposit/withdrawal/KYC request wagera)
export const emitToAdmins = (event: string, data: any) => {
  if (!io) return;
  io.to("admins").emit(event, data);
};