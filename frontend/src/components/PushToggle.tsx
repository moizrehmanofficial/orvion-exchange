"use client";

import { useEffect, useState } from "react";
import { BellIcon } from "@/components/icons";
import { isPushSupported, isSubscribedOnThisDevice, subscribeToPush, unsubscribeFromPush } from "@/lib/push";
import { apiErrorMessage } from "@/lib/apiError";

export default function PushToggle() {
  const [checking, setChecking] = useState(true);
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    // Check support and the current subscription, then update the state once
    const check = async () => {
      const ok = isPushSupported();
      const subscribed = ok ? await isSubscribedOnThisDevice().catch(() => false) : false;
      if (cancelled) return;
      setSupported(ok);
      setEnabled(subscribed);
      setChecking(false);
    };
    check();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggle = async () => {
    setError("");
    setLoading(true);
    try {
      if (enabled) {
        await unsubscribeFromPush();
        setEnabled(false);
      } else {
        await subscribeToPush();
        setEnabled(true);
      }
    } catch (err) {
      setError(apiErrorMessage(err, err instanceof Error ? err.message : "Something went wrong"));
    } finally {
      setLoading(false);
    }
  };

  if (checking) return null;

  if (!supported) {
    return (
      <div className="bg-slate-50 rounded-2xl p-4 mb-4">
        <p className="text-xs text-slate-500">
          Push notifications are not available in this browser. On iPhone, add Orvion Exchange to your
          Home Screen first, then open it from there.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center shrink-0">
          <BellIcon />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-800">Push Notifications</p>
          <p className="text-xs text-slate-400">
            {enabled ? "On for this device" : "Get alerts even when the app is closed"}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={handleToggle}
          disabled={loading}
          className={`relative w-11 h-6 rounded-full transition shrink-0 disabled:opacity-50 ${
            enabled ? "bg-blue-600" : "bg-slate-300"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
              enabled ? "translate-x-5" : ""
            }`}
          />
        </button>
      </div>
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </div>
  );
}