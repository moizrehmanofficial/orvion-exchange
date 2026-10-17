"use client";

import { useRouter } from "next/navigation";
import { BackIcon, ShieldIcon } from "@/components/icons";

export default function SupportPage() {
  const router = useRouter();

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">Support</h1>
      </div>

      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 mb-4 text-center">
        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
          <ShieldIcon />
        </div>
        <p className="font-medium text-slate-800 mb-1">Need help?</p>
        <p className="text-sm text-slate-500 mb-4">
          Our support team is here to help with deposits, withdrawals, KYC, or any account issues.
        </p>
        
          <a href="mailto:mdangerous786@gmail.com"
          className="inline-block bg-blue-600 text-white text-sm font-medium px-6 py-2.5 rounded-xl"
        >
          Email Support
        </a>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-50">
          <p className="text-sm font-medium text-slate-800">Deposit or withdrawal issue?</p>
          <p className="text-xs text-slate-400 mt-1">
            Include your transaction ID from the deposit or withdrawal history when contacting support.
          </p>
        </div>
        <div className="p-4 border-b border-slate-50">
          <p className="text-sm font-medium text-slate-800">KYC rejected?</p>
          <p className="text-xs text-slate-400 mt-1">
            Check the rejection reason on your Identity Verification page, then resubmit with clearer photos.
          </p>
        </div>
        <div className="p-4">
          <p className="text-sm font-medium text-slate-800">Lost access to your account?</p>
          <p className="text-xs text-slate-400 mt-1">
            Use the Forgot Password option on the login screen, or contact support if you also lost access to 2FA.
          </p>
        </div>
      </div>
    </div>
  );
}