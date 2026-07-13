import { CheckCircle2, RefreshCw } from "lucide-react";
import type { Dictionary } from "@/lib/dictionary";

interface StorefrontIllustrationProps {
  illu: Dictionary["boutech"]["hero"]["illu"];
}

/**
 * Stylized storefront composition built from design-system shapes — an
 * illustration, deliberately abstract (placeholder bars instead of fake
 * product data), not a screenshot of the real app.
 */
export function StorefrontIllustration({ illu }: StorefrontIllustrationProps) {
  const tiles = [0, 1, 2, 3, 4, 5];

  return (
    <div className="relative" aria-hidden>
      <div className="absolute -inset-8 bg-brand-purple/[0.15] rounded-full blur-[100px]" />

      <div className="relative rounded-3xl bg-white/[0.04] border border-white/[0.1] backdrop-blur-sm p-5 sm:p-6 shadow-2xl shadow-black/40">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
        </div>

        <div className="flex items-center gap-3 mt-5">
          <div className="w-9 h-9 rounded-xl bg-brand-gradient" />
          <div>
            <div className="text-white/80 text-xs font-semibold">{illu.shopName}</div>
            <div className="h-1.5 w-16 bg-white/10 rounded-full mt-1.5" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mt-5">
          {tiles.map((tile) => (
            <div key={tile} className="rounded-xl bg-white/[0.06] border border-white/[0.06] p-2">
              <div
                className={`aspect-square rounded-lg ${
                  tile === 1 ? "bg-brand-gradient opacity-80" : "bg-white/[0.08]"
                }`}
              />
              <div className="h-1.5 w-3/4 bg-white/15 rounded-full mt-2" />
              <div className="h-1.5 w-1/2 bg-white/[0.08] rounded-full mt-1" />
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-white/[0.06] border border-white/[0.06] p-3">
          <div className="flex items-center gap-2">
            <div className="h-7 w-11 bg-white rounded-md flex items-center justify-center p-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
              <img src="/payments/cib.svg" alt="" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="h-7 w-11 bg-white rounded-md flex items-center justify-center p-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- keep both marks consistent */}
              <img src="/payments/baridimob.png" alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
          <span className="rounded-lg bg-brand-gradient px-4 py-2 text-white text-xs font-bold">
            {illu.checkout}
          </span>
        </div>
      </div>

      <div className="absolute -top-4 -end-3 sm:-end-5 animate-float">
        <span className="inline-flex items-center gap-1.5 bg-white text-gray-900 shadow-xl rounded-full px-3.5 py-2 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
          {illu.delivery}
        </span>
      </div>
      <div className="absolute -bottom-4 -start-3 sm:-start-5 animate-float" style={{ animationDelay: "1.6s" }}>
        <span className="inline-flex items-center gap-1.5 bg-gray-900 text-white border border-white/10 shadow-xl rounded-full px-3.5 py-2 text-xs font-semibold">
          <RefreshCw className="w-3.5 h-3.5 text-brand-blue" />
          {illu.stock}
        </span>
      </div>
    </div>
  );
}
