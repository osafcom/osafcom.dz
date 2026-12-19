"use client";

import { BarChart3, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

const KEY = "hub-charts";

/** A page's charts: open on a computer and folded on a phone, until the person chooses otherwise. */
export function Insights({ children }: { children: React.ReactNode }) {
  const [choice, setChoice] = useState<boolean | null>(null);
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved) setChoice(saved === "1");
  }, []);
  const toggle = () => {
    const open = choice ?? window.matchMedia("(min-width: 1024px)").matches;
    setChoice(!open);
    localStorage.setItem(KEY, open ? "0" : "1");
  };
  return (
    <div className="mt-3">
      <button type="button" onClick={toggle} className="no-print adm-muted flex items-center gap-1.5 text-sm font-semibold hover:text-accent">
        <BarChart3 className="size-4" />
        Graphiques
        <ChevronDown className={`size-4 transition-transform ${choice === null ? "lg:rotate-180" : choice ? "rotate-180" : ""}`} />
      </button>
      <div className={choice === null ? "hidden lg:block" : choice ? "block" : "hidden"}>{children}</div>
    </div>
  );
}
