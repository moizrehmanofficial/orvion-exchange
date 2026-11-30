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

  // Verify the JWT on every connection; nobody connects without a valid token
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));

    let userId: string;
    let issuedAt: number;
    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as { userId: string; iat: number };
      userId = decoded.userId;
      issuedAt = decoded.iat;
    } catch {
      return next(new Error("Invalid or expired token"));
    }

    // Deleted or banned users cannot open a live connection
    const user = await User.findById(userId).select("role isBanned passwordChangedAt").catch(() => null);
    if (!user || user.isBanned) return next(new Error("Account unavailable"));

    // Same rule as the REST API: a token from before the last password change is refused.
    // This message makes the frontend refresh the token once and reconnect.
    if (user.passwordChangedAt && issuedAt < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return next(new Error("Invalid or expired token"));
    }

    (socket as any).userId = userId;
    (socket as any).isAdmin = user.role === "main_admin" || user.role === "sub_admin";
    next();
  });

  io.on("connection", (socket) => {
    const userId = (socket as any).userId;

    // Every user joins their own "room", which gives us an easy way to send
    // targeted events (to this user only, nobody else)
    socket.join(`user:${userId}`);
    socket.join("all-users"); // for broadcast notifications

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

// Send an event to one specific user
export const emitToUser = (userId: string, event: string, data: any) => {
  if (!io) return;
  io.to(`user:${userId.toString()}`).emit(event, data);
};

// Send an event to every connected user (for broadcast notifications)
export const emitToAll = (event: string, data: any) => {
  if (!io) return;
  io.to("all-users").emit(event, data);
};

// Send an event to admins only (new deposit/withdrawal/KYC request, etc.)
export const emitToAdmins = (event: string, data: any) => {
  if (!io) return;
  io.to("admins").emit(event, data);
};