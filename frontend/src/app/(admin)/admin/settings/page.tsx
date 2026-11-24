"use client";

import { useHalo, type Mode, type Glass } from "@/store/haloStore";
import { ACCENTS, WALLS, wallCSS, type AccentKey, type WallKey } from "@/lib/haloTheme";
import { islandToast } from "@/components/halo/Island";

const Seg = ({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) => (
  <div className="inline-flex p-[3px] rounded-full border" style={{ background: "var(--surface-2)", borderColor: "var(--line)" }}>
    {options.map((o) => (
      <button
        key={o}
        type="button"
        onClick={() => onChange(o)}
        className="h-[27px] px-3 rounded-full text-xs font-medium capitalize transition"
        style={value === o ? { background: "var(--surface-3)", color: "var(--text)" } : { color: "var(--muted)" }}
      >
        {o}
      </button>
    ))}
  </div>
);

export default function AdminSettingsPage() {
  const { mode, wall, accent, glass, reduce, set } = useHalo();
  const light = mode === "light";

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-1">Settings</h1>
      <p className="text-xs mb-4" style={{ color: "var(--muted)" }}>The whole admin panel re-tints as you choose</p>

      <section className="bg-white rounded-2xl p-4 border border-slate-100 mb-3">
        <h2 className="font-semibold text-sm mb-3">Appearance</h2>

        <div className="flex items-center justify-between py-3 border-t border-slate-100">
          <div>
            <p className="text-sm font-medium">Theme</p>
            <p className="text-xs text-slate-400">Auto switches by time: Light 6 AM to 6 PM, Dark at night</p>
          </div>
          <Seg value={mode} options={["light", "dark", "auto"]} onChange={(v) => set({ mode: v as Mode })} />
        </div>

        <div className="py-3 border-t border-slate-100">
          <p className="text-sm font-medium">Wallpaper</p>
          <p className="text-xs text-slate-400 mb-3">Sits behind every glass surface</p>
          <div className="grid grid-cols-5 gap-2">
            {(Object.keys(WALLS) as WallKey[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => set({ wall: w })}
                aria-label={`${w} wallpaper`}
                className="aspect-[16/10] rounded-xl transition"
                style={{
                  background: wallCSS(w, light),
                  boxShadow: wall === w ? "0 0 0 2px var(--accent)" : "inset 0 0 0 1px var(--line-2)",
                }}
              />
            ))}
          </div>
        </div>

        <div className="py-3 border-t border-slate-100">
          <p className="text-sm font-medium">Accent</p>
          <p className="text-xs text-slate-400 mb-3">{ACCENTS[accent].n}</p>
          <div className="flex gap-3">
            {(Object.keys(ACCENTS) as AccentKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => set({ accent: k })}
                aria-label={`${ACCENTS[k].n} accent`}
                className="w-7 h-7 rounded-full transition hover:scale-110"
                style={{
                  background: ACCENTS[k].c,
                  boxShadow: accent === k ? `0 0 0 3px var(--solid), 0 0 0 5px ${ACCENTS[k].c}` : "none",
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between py-3 border-t border-slate-100">
          <div>
            <p className="text-sm font-medium">Glass</p>
            <p className="text-xs text-slate-400">Clear shows more of the wallpaper</p>
          </div>
          <Seg value={glass} options={["clear", "tinted"]} onChange={(v) => set({ glass: v as Glass })} />
        </div>

        <div className="flex items-center justify-between py-3 border-t border-slate-100">
          <div>
            <p className="text-sm font-medium">Reduce transparency</p>
            <p className="text-xs text-slate-400">Solid surfaces, no frost</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={reduce}
            onClick={() => set({ reduce: !reduce })}
            className="relative w-[46px] h-7 rounded-full border transition"
            style={{ background: reduce ? "var(--accent)" : "var(--surface-3)", borderColor: "var(--line-2)" }}
          >
            <span
              className="absolute top-[2px] left-[2px] w-[22px] h-[22px] rounded-full bg-white shadow transition-transform"
              style={{ transform: reduce ? "translateX(18px)" : "none" }}
            />
          </button>
        </div>
      </section>

      <button
        onClick={() => islandToast({ text: "Appearance saved" })}
        className="text-sm font-medium text-white px-4 py-2 rounded-full"
        style={{ background: "var(--accent)" }}
      >
        Test island
      </button>
    </div>
  );
}