"use client";

import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { fmtDateTime } from "@/lib/format";
import { Page, Icon, ListState } from "@/components/ui";

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

const TYPE_ICON: Record<string, { icon: string; cls: string }> = {
  deposit: { icon: "deposit", cls: "bg-success-tint text-success" },
  withdrawal: { icon: "withdraw", cls: "bg-warning-tint text-warning-ink" },
  kyc: { icon: "id-card", cls: "bg-primary-tint text-primary" },
  trade: { icon: "trade", cls: "bg-primary-tint text-primary" },
  referral: { icon: "users", cls: "bg-success-tint text-success" },
  salary: { icon: "wallet", cls: "bg-success-tint text-success" },
  broadcast: { icon: "speaker", cls: "bg-warning-tint text-warning-ink" },
  system: { icon: "bell", cls: "bg-card text-ink-2" },
};

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<NotificationItem[]>({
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
    <Page title="Notifications" backHref="/home">
      <ListState
        isLoading={isLoading}
        isError={isError && !data}
        onRetry={() => refetch()}
        isEmpty={(data || []).length === 0}
        skeleton={<div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[72px] rounded-card bg-[#e9ecf1] animate-pulse" />)}</div>}
        empty={{ title: "No notifications yet", description: "Updates about deposits, withdrawals and trades show up here." }}
      >
        <ul className="space-y-2">
          {data?.map((n) => {
            const t = TYPE_ICON[n.type] || TYPE_ICON.system;
            return (
              <li key={n._id}>
                <button
                  type="button"
                  onClick={() => handleClick(n)}
                  className={`w-full flex gap-3 text-left rounded-card p-3.5 ${n.isRead ? "bg-card" : "bg-primary-tint"}`}
                >
                  <span className={`w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center ${t.cls} ${n.isRead ? "" : "bg-white"}`}>
                    <Icon name={t.icon} size={18} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-start justify-between gap-2">
                      <span className={`text-[14px] text-ink ${n.isRead ? "font-medium" : "font-semibold"}`}>{n.title}</span>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" aria-label="Unread" />}
                    </span>
                    <span className="block text-[13px] text-ink-2 mt-0.5 leading-[18px]">{n.message}</span>
                    <span className="block num text-[11px] text-ink-3 mt-1.5">{fmtDateTime(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </ListState>
    </Page>
  );
}
