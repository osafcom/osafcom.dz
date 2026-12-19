"use client";

import { useState } from "react";

/**
 * A whole number typed freely: the field can be emptied and retyped, and only valid values are
 * passed on. Leaving it empty brings the previous value back.
 */
export function QuantityInput({ value, onChange, min = 1, max = 9999, ...props }: { value: number; onChange: (value: number) => void; min?: number; max?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max">) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...props}
      inputMode="numeric"
      value={draft ?? String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const typed = e.target.value.replace(/\D/g, "").slice(0, String(max).length);
        setDraft(typed);
        if (typed && Number(typed) >= min) onChange(Math.min(max, Number(typed)));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
    />
  );
}
