"use client";

import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import {
  BackIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ShieldIcon,
  TrendUpIcon,
  UsersIcon,
  CoinIcon,
  BellIcon,
} from "@/components/icons";

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

const TYPE_CONFIG: Record<string, { icon: () => React.JSX.Element; bg: string; text: string }> = {
  deposit: { icon: ArrowDownIcon, bg: "bg-green-50", text: "text-green-600" },
  withdrawal: { icon: ArrowUpIcon, bg: "bg-orange-50", text: "text-orange-600" },
  kyc: { icon: ShieldIcon, bg: "bg-blue-50", text: "text-blue-600" },
  trade: { icon: TrendUpIcon, bg: "bg-purple-50", text: "text-purple-600" },
  referral: { icon: UsersIcon, bg: "bg-cyan-50", text: "text-cyan-600" },
  salary: { icon: CoinIcon, bg: "bg-yellow-50", text: "text-yellow-600" },
  system: { icon: BellIcon, bg: "bg-slate-100", text: "text-slate-500" },
  broadcast: { icon: BellIcon, bg: "bg-indigo-50", text: "text-indigo-600" },
};

const timeAgo = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

export default function AdminNotificationsPage() {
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
      queryClient.invalidateQueries({ queryKey: ["adminUnreadCount"] });
    },
  });

  const handleClick = (n: NotificationItem) => {
    if (!n.isRead) markRead.mutate(n._id);
    if (n.link) router.push(n.link);
  };

  const unreadCount = notifications?.filter((n) => !n.isRead).length || 0;

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-slate-600">
            <BackIcon />
          </button>
          <h1 className="text-lg font-semibold">Notifications</h1>
        </div>
        {unreadCount > 0 && (
          <span className="text-xs bg-blue-600 text-white px-2.5 py-1 rounded-full font-medium">
            {unreadCount} new
          </span>
        )}
      </div>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && notifications?.length === 0 && (
        <div className="text-center py-16">
          <div className="w-14 h-14 bg-slate-100 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-3">
            <BellIcon />
          </div>
          <p className="text-slate-400 text-sm">No notifications yet</p>
        </div>
      )}

      {notifications?.map((n) => {
        const config = TYPE_CONFIG[n.type] || TYPE_CONFIG.system;
        const Icon = config.icon;
        return (
          <button
            key={n._id}
            onClick={() => handleClick(n)}
            className={`w-full text-left rounded-2xl p-4 shadow-sm border mb-2 flex gap-3 ${
              n.isRead ? "bg-white border-slate-100" : "bg-blue-50/40 border-blue-100"
            }`}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${config.bg} ${config.text}`}>
              <Icon />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-start gap-2">
                <p className="text-sm font-medium text-slate-800">{n.title}</p>
                {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1.5" />}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
              <p className="text-xs text-slate-300 mt-1.5">{timeAgo(n.createdAt)}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}