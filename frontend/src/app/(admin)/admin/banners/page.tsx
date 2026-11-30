"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { CloseIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface AdminBanner {
  _id: string;
  imageUrl: string;
  title?: string;
  link?: string;
  type: "fixed" | "auto";
  isActive: boolean;
}

function UploadForm({ type, onDone }: { type: "fixed" | "auto"; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  const uploadMutation = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      formData.append("image", file!);
      formData.append("title", title);
      formData.append("link", link);
      formData.append("type", type);
      return apiClient.post("/admin/banners", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    },
    onSuccess: onDone,
    onError: (err) => setError(apiErrorMessage(err, "Upload failed")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!file) {
      setError("Please select an image");
      return;
    }
    uploadMutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>}

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Banner Image</label>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
        required
      />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Title (optional)</label>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
      />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Link URL (optional)</label>
      <input
        type="text"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="https://... or /assets"
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-6 text-sm"
      />

      <button
        type="submit"
        disabled={uploadMutation.isPending}
        className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3 rounded-xl disabled:opacity-50"
      >
        {uploadMutation.isPending ? "Uploading..." : "Upload Banner"}
      </button>
    </form>
  );
}

interface BannerCardProps {
  banner: AdminBanner;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  isToggling: boolean;
  isDeleting: boolean;
}

function BannerCard({ banner, onToggle, onDelete, isToggling, isDeleting }: BannerCardProps) {
  return (
    <div className="bg-white rounded-2xl p-3 shadow-sm border border-slate-100 mb-3">
      <img src={banner.imageUrl} alt={banner.title || "Banner"} className="w-full h-32 object-cover rounded-lg mb-3" />
      {banner.title && <p className="text-sm font-medium text-slate-800 mb-1">{banner.title}</p>}
      <div className="flex gap-2">
        <button
          onClick={() => onToggle(banner._id)}
          disabled={isToggling}
          className={`flex-1 text-xs font-medium py-2 rounded-lg disabled:opacity-50 ${
            banner.isActive ? "bg-slate-100 text-slate-600" : "bg-green-50 text-green-600"
          }`}
        >
          {banner.isActive ? "Disable" : "Enable"}
        </button>
        <button
          onClick={() => onDelete(banner._id)}
          disabled={isDeleting}
          className="flex-1 flex items-center justify-center gap-1 bg-red-50 text-red-600 text-xs font-medium py-2 rounded-lg disabled:opacity-50"
        >
          <CloseIcon /> Delete
        </button>
      </div>
    </div>
  );
}

export default function AdminBannersPage() {
  const queryClient = useQueryClient();
  const [showAutoForm, setShowAutoForm] = useState(false);

  const { data: banners, isLoading } = useQuery<AdminBanner[]>({
    queryKey: ["adminBanners"],
    queryFn: async () => (await apiClient.get("/admin/banners")).data,
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/banners/${id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["adminBanners"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/admin/banners/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["adminBanners"] }),
  });

  const fixedBanner = banners?.find((b) => b.type === "fixed");
  const autoBanners = banners?.filter((b) => b.type === "auto") || [];

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Home Banners</h1>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}

      {/* Fixed Banner: only one */}
      <div className="mb-6">
        <h2 className="font-semibold text-slate-800 mb-1">Fixed Banner</h2>
        <p className="text-xs text-slate-400 mb-3">
          Only one fixed banner can be active at a time. Remove the current one to add a new one.
        </p>

        {fixedBanner ? (
          <BannerCard
            banner={fixedBanner}
            onToggle={(id: string) => toggleMutation.mutate(id)}
            onDelete={(id: string) => deleteMutation.mutate(id)}
            isToggling={toggleMutation.isPending}
            isDeleting={deleteMutation.isPending}
          />
        ) : (
          <UploadForm type="fixed" onDone={() => queryClient.invalidateQueries({ queryKey: ["adminBanners"] })} />
        )}
      </div>

      {/* Auto Banners — jitne chahe */}
      <div>
        <div className="flex justify-between items-center mb-1">
          <h2 className="font-semibold text-slate-800">Auto-Sliding Banners</h2>
          <button onClick={() => setShowAutoForm(!showAutoForm)} className="text-blue-600 text-sm font-medium">
            {showAutoForm ? "Cancel" : "+ Add"}
          </button>
        </div>
        <p className="text-xs text-slate-400 mb-3">
          These rotate automatically below the fixed banner. Add as many as you like.
        </p>

        {showAutoForm && (
          <div className="mb-4">
            <UploadForm
              type="auto"
              onDone={() => {
                setShowAutoForm(false);
                queryClient.invalidateQueries({ queryKey: ["adminBanners"] });
              }}
            />
          </div>
        )}

        {!isLoading && autoBanners.length === 0 && (
          <p className="text-slate-400 text-sm">No auto banners uploaded yet</p>
        )}

        {autoBanners.map((b) => (
          <BannerCard
            key={b._id}
            banner={b}
            onToggle={(id: string) => toggleMutation.mutate(id)}
            onDelete={(id: string) => deleteMutation.mutate(id)}
            isToggling={toggleMutation.isPending}
            isDeleting={deleteMutation.isPending}
          />
        ))}
      </div>
    </div>
  );
}