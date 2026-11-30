"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";

interface SelectableUser {
  _id: string;
  uid: string;
  fullName: string;
  email: string;
}

interface UserMultiSelectProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export default function UserMultiSelect({ selectedIds, onChange }: UserMultiSelectProps) {
  const [search, setSearch] = useState("");

  const { data } = useQuery<{ users: SelectableUser[] }>({
    queryKey: ["userMultiSelect", search],
    queryFn: async () => (await apiClient.get(`/admin/users?search=${encodeURIComponent(search)}&limit=50`)).data,
  });

  const toggleUser = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };

  return (
    <div>
      <input
        type="text"
        placeholder="Search by UID, name, email..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-2 text-sm"
      />

      <div className="bg-white rounded-2xl border border-slate-100 max-h-64 overflow-y-auto">
        {data?.users.map((u) => (
          <label
            key={u._id}
            className="flex items-center gap-3 p-3 border-b border-slate-50 last:border-0 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={selectedIds.includes(u._id)}
              onChange={() => toggleUser(u._id)}
              className="w-4 h-4"
            />
            <div>
              <p className="text-sm text-slate-800">{u.fullName}</p>
              <p className="text-xs text-slate-400">UID: {u.uid} · {u.email}</p>
            </div>
          </label>
        ))}
        {data?.users.length === 0 && (
          <p className="text-slate-400 text-sm p-3">No users found</p>
        )}
      </div>
    </div>
  );
}