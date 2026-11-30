"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import { CrownIcon, EyeIcon, EyeOffIcon } from "@/components/icons";
import TabBar from "@/components/TabBar";
import { apiErrorMessage } from "@/lib/apiError";

interface AdminUser {
  _id: string;
  uid: string;
  fullName: string;
  username: string;
  email: string;
  role: string;
}

function AdminList() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  const { data: admins, isLoading } = useQuery<AdminUser[]>({
    queryKey: ["adminList"],
    queryFn: async () => (await apiClient.get("/admin/admins")).data,
  });

  const revoke = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/admins/${id}/revoke`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["adminList"] }),
  });

  return (
    <div>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}

      {admins?.map((a) => {
        const isMain = a.role === "main_admin";
        return (
          <div key={a._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3 flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-full flex items-center justify-center font-semibold shrink-0 ${
                isMain ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"
              }`}
            >
              {isMain ? <CrownIcon /> : a.fullName?.[0]?.toUpperCase()}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800 truncate">{a.fullName}</p>
              <p className="text-xs text-slate-400 truncate">@{a.username} · {a.email}</p>
              <span
                className={`inline-block mt-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  isMain ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"
                }`}
              >
                {isMain ? "Main Admin" : "Manager"}
              </span>
            </div>

            {!isMain && a._id !== currentUser?.id && (
              <button
                onClick={() => {
                  if (confirm(`Remove admin access for ${a.fullName}?`)) revoke.mutate(a._id);
                }}
                disabled={revoke.isPending}
                className="text-xs font-medium text-red-500 bg-red-50 px-3 py-1.5 rounded-lg disabled:opacity-50"
              >
                Revoke
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function NewAdminForm({ onCreated }: { onCreated: () => void }) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("sub_admin");
  const [error, setError] = useState("");

  const create = useMutation({
    mutationFn: () => apiClient.post("/admin/admins", { fullName, username, email, password, role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminList"] });
      onCreated();
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    create.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>}

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Role</label>
      <div className="flex bg-slate-100 rounded-xl p-1 mb-1.5">
        <button
          type="button"
          onClick={() => setRole("sub_admin")}
          className={`flex-1 py-2 rounded-lg text-sm font-medium ${role === "sub_admin" ? "bg-white shadow-sm text-blue-600" : "text-slate-500"}`}
        >
          Manager
        </button>
        <button
          type="button"
          onClick={() => setRole("main_admin")}
          className={`flex-1 py-2 rounded-lg text-sm font-medium ${role === "main_admin" ? "bg-white shadow-sm text-amber-600" : "text-slate-500"}`}
        >
          Main Admin
        </button>
      </div>
      <p className="text-xs text-slate-400 mb-4">
        {role === "sub_admin"
          ? "Managers can review withdrawals and verification, and view users read-only."
          : "Main Admins have full access, including revenue, user editing and admin management."}
      </p>

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Full Name</label>
      <input
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-3 text-sm"
        required
      />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Username</label>
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))}
        placeholder="lowercase letters and numbers only"
        maxLength={20}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-3 text-sm"
        required
      />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Email</label>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-3 text-sm"
        required
      />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Password</label>
      <div className="relative mb-5">
        <input
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 pr-11 text-sm"
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
        >
          {showPassword ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>

      <button
        type="submit"
        disabled={create.isPending}
        className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
      >
        {create.isPending ? "Creating..." : "Create Admin Account"}
      </button>
    </form>
  );
}

export default function AdminManagementPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [tab, setTab] = useState("admins");

  if (currentUser?.role !== "main_admin") {
    return (
      <div className="p-4">
        <p className="text-slate-400 text-sm">Only Main Admin can access this page.</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Admin Management</h1>

      <TabBar
        tabs={[
          { key: "admins", label: "Admins" },
          { key: "new", label: "New Admin" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "admins" && <AdminList />}
      {tab === "new" && <NewAdminForm onCreated={() => setTab("admins")} />}
    </div>
  );
}