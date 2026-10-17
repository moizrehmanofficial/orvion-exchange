"use client";

import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon } from "@/components/icons";

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: notifications, isLoading } = useQuery<NotificationItem[]>({
    queryKey: ["notifications"],
    queryFn: async () => (await apiClient.get("/notification")).data,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiClient.post(`/notification/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unreadCount"] });
    },
  });

  const handleClick = (n: NotificationItem) => {
    if (!n.isRead) markRead.mutate(n._id);
    if (n.link) router.push(n.link);
  };

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">Notifications</h1>
      </div>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && notifications?.length === 0 && (
        <p className="text-slate-400 text-sm">No notifications yet</p>
      )}

      {notifications?.map((n) => (
        <button
          key={n._id}
          onClick={() => handleClick(n)}
          className={`w-full text-left rounded-2xl p-4 shadow-sm border mb-2 ${
            n.isRead ? "bg-white border-slate-100" : "bg-blue-50 border-blue-100"
          }`}
        >
          <div className="flex justify-between items-start mb-1">
            <p className="text-sm font-medium text-slate-800">{n.title}</p>
            {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />}
          </div>
          <p className="text-xs text-slate-500">{n.message}</p>
          <p className="text-xs text-slate-300 mt-1.5">
            {new Date(n.createdAt).toLocaleString()}
          </p>
        </button>
      ))}
    </div>
  );
}