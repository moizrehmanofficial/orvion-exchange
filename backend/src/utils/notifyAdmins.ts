import { User, IUser } from "../models/user.model";
import { Notification, INotification } from "../models/notification.model";
import { emitToUser } from "../services/socket.service";
import { sendPushToUsers } from "../services/push.service";

export const notifyAdmins = async (
  title: string,
  message: string,
  type: INotification["type"],
  pushUrl?: string,
  options: { mainAdminOnly?: boolean } = {}
) => {
  const roles: IUser["role"][] = options.mainAdminOnly ? ["main_admin"] : ["main_admin", "sub_admin"];
  const admins = await User.find({ role: { $in: roles } }).select("_id");
  const link = pushUrl || "/admin/notifications";

  await Promise.all(
    admins.map(async (admin) => {
      const notification = await Notification.create({ userId: admin._id, title, message, type, link });
      emitToUser(admin._id.toString(), "notification:new", {
        _id: notification._id,
        title,
        message,
        type,
        link,
        isRead: false,
        createdAt: notification.createdAt,
      });
    })
  );

  sendPushToUsers(
    admins.map((a) => a._id),
    { title, body: message, url: link }
  ).catch((err) => console.error("Admin push failed:", err));
};