"use client";

import { useRouter } from "next/navigation";
import { Button, Icon } from "@/components/ui";

export default function FirstDepositAlert({ onDismiss }: { onDismiss: () => void }) {
  const router = useRouter();

  const handleDeposit = () => {
    router.push("/assets/deposit");
    onDismiss();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={onDismiss} />
      <div className="relative w-full max-w-[340px] rounded-sheet overflow-hidden bg-white animate-pop-in">
        <div className="bg-gradient-to-br from-primary to-primary-soft px-6 pt-7 pb-6 text-center text-white">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center">
            <Icon name="gift" size={28} />
          </div>
          <h2 className="text-lg font-semibold">Get a 5% welcome bonus</h2>
          <p className="text-[13px] text-white/85 mt-1">On your first deposit of $50 or more</p>
        </div>
        <div className="p-5">
          <p className="text-[13px] text-ink-2 text-center leading-5 mb-5">
            The bonus is 5% of your first deposit. Whoever referred you earns 5% too.
          </p>
          <Button onClick={handleDeposit}>Deposit now</Button>
          <Button variant="ghost" className="mt-1" onClick={onDismiss}>
            Maybe later
          </Button>
        </div>
      </div>
    </div>
  );
}
