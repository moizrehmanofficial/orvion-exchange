"use client";

import { useState } from "react";
import { CheckIcon, CloseIcon } from "@/components/icons";

export default function ReviewActions({
  onApprove,
  onReject,
  disabled,
}: {
  onApprove: () => void;
  onReject: (reason: string) => void;
  disabled?: boolean;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  if (rejecting) {
    return (
      <div>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for rejection (shown to the user)"
          className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-2 text-sm"
        />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onReject(reason.trim());
              setRejecting(false);
              setReason("");
            }}
            className="flex-1 bg-red-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
          >
            Confirm Reject
          </button>
          <button
            type="button"
            onClick={() => setRejecting(false)}
            className="flex-1 bg-slate-100 text-slate-600 text-sm font-medium py-2.5 rounded-xl"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={onApprove}
        disabled={disabled}
        className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
      >
        <CheckIcon /> Approve
      </button>
      <button
        type="button"
        onClick={() => setRejecting(true)}
        disabled={disabled}
        className="flex-1 flex items-center justify-center gap-1.5 bg-red-50 text-red-600 text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
      >
        <CloseIcon /> Reject
      </button>
    </div>
  );
}