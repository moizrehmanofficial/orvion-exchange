"use client";

export interface TabItem {
  key: string;
  label: string;
  count?: number;
}

export default function TabBar({
  tabs,
  active,
  onChange,
}: {
  tabs: TabItem[];
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
            active === t.key ? "bg-white shadow-sm text-blue-600" : "text-slate-500"
          }`}
        >
          {t.label}
          {!!t.count && (
            <span className="min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] rounded-full inline-flex items-center justify-center">
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}