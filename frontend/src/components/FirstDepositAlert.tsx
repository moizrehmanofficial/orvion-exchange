"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownIcon } from "@/components/icons";

export default function FirstDepositAlert({ onDismiss }: { onDismiss: () => void }) {
  const router = useRouter();
  const [closing, setClosing] = useState(false);

  const handleDeposit = () => {
    router.push("/assets/deposit");
    onDismiss();
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-[380px] bg-gradient-to-br from-blue-600 to-indigo-600 rounded-3xl p-7 text-center text-white relative overflow-hidden">
        <div className="w-16 h-16 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center mx-auto mb-4">
          <ArrowDownIcon />
        </div>
        <h2 className="text-xl font-bold mb-2">Get a 5% Welcome Bonus! 🎉</h2>
        <p className="text-sm text-blue-100 mb-4">
          Make your first deposit of $50 or more and get a{" "}
          <span className="font-semibold text-white">5% bonus</span> on it, and so does whoever referred you!
        </p>
        <div className="bg-white/10 rounded-xl p-3 mb-5 text-xs text-blue-100">
          Any amount from $50 qualifies. The bonus is 5% of your first deposit.
        </div>
        <button
          onClick={handleDeposit}
          className="w-full bg-white text-blue-600 font-semibold py-3 rounded-xl mb-2"
        >
          Deposit Now
        </button>
        <button onClick={onDismiss} className="w-full text-blue-100 text-sm py-2">
          Maybe Later
        </button>
      </div>
    </div>
  );
}