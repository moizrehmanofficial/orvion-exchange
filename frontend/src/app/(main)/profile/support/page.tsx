"use client";

import { Page, Icon } from "@/components/ui";

const SUPPORT_EMAIL = "mdangerous786@gmail.com";

const FAQ = [
  {
    q: "Deposit or withdrawal issue?",
    a: "Include the amount and time from your deposit or withdrawal records when you contact support.",
  },
  {
    q: "Verification rejected?",
    a: "Check the reason on the Identity verification page, then submit again with clearer photos.",
  },
  {
    q: "Lost access to your account?",
    a: "Use Forgot password on the login screen, or contact support if you also lost access to your authenticator.",
  },
];

export default function SupportPage() {
  return (
    <Page title="Customer support" backHref="/profile">
      <div className="bg-card rounded-card p-5 mb-5 text-center">
        <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-primary-tint text-primary flex items-center justify-center">
          <Icon name="support" size={28} />
        </div>
        <p className="text-[15px] font-semibold text-ink mb-1">Need help?</p>
        <p className="text-[13px] text-ink-2 mb-4">
          Our support team helps with deposits, withdrawals, verification and account issues.
        </p>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-card bg-primary text-white text-[15px] font-semibold"
        >
          <Icon name="mail" size={18} /> Email support
        </a>
      </div>

      <p className="text-[13px] font-semibold text-ink mb-2">Common questions</p>
      <div className="bg-card rounded-card divide-y divide-line">
        {FAQ.map((f) => (
          <details key={f.q} className="group px-4 py-3.5">
            <summary className="flex items-center justify-between cursor-pointer list-none text-[14px] font-medium text-ink">
              {f.q}
              <Icon name="chevron-down" size={18} className="text-ink-2 transition-transform group-open:rotate-180" />
            </summary>
            <p className="text-[13px] text-ink-2 mt-2 leading-5">{f.a}</p>
          </details>
        ))}
      </div>
    </Page>
  );
}
