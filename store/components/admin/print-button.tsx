"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" className="adm-btn no-print" onClick={() => window.print()}>
      <Printer className="size-4" />
      Imprimer
    </button>
  );
}
