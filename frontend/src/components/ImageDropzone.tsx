"use client";

import { useEffect, useRef, useState, DragEvent, KeyboardEvent } from "react";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_MB = 4;

interface ImageDropzoneProps {
  label: string;
  hint?: string;
  file: File | null;
  onChange: (file: File | null) => void;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export default function ImageDropzone({ label, hint, file, onChange }: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Preview URL banao aur cleanup pe free karo (memory leak se bachne ke liye)
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const acceptFile = (f: File | undefined | null) => {
    if (!f) return;
    if (!ALLOWED_TYPES.includes(f.type)) {
      setError("Only JPEG, PNG or WEBP images are allowed");
      return;
    }
    if (f.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`Image must be smaller than ${MAX_SIZE_MB} MB`);
      return;
    }
    setError("");
    onChange(f);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const openPicker = () => inputRef.current?.click();

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openPicker();
    }
  };

  return (
    <div className="mb-4">
      <label className="text-xs font-medium text-slate-500 mb-1.5 block">{label}</label>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          acceptFile(e.target.files?.[0]);
          e.target.value = ""; // same file dobara select karne ki ijazat
        }}
      />

      {file && previewUrl ? (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <img src={previewUrl} alt={label} className="w-full h-44 object-cover bg-slate-50" />
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-white">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-700 truncate">{file.name}</p>
              <p className="text-[11px] text-slate-400">{formatSize(file.size)}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={openPicker}
                className="text-xs font-medium text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="text-xs font-medium text-red-500 bg-red-50 px-3 py-1.5 rounded-lg"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={openPicker}
          onKeyDown={handleKeyDown}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed px-4 py-8 cursor-pointer transition ${
            dragging ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-slate-50 hover:border-blue-300"
          }`}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={dragging ? "text-blue-600" : "text-slate-400"}
          >
            <path d="M12 16V4M12 4l-4 4M12 4l4 4M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-sm font-medium text-slate-700 mt-2">
            Drag and drop or <span className="text-blue-600">browse</span>
          </p>
          <p className="text-[11px] text-slate-400 mt-1">{hint || `JPEG, PNG or WEBP, up to ${MAX_SIZE_MB} MB`}</p>
        </div>
      )}

      {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}
    </div>
  );
}