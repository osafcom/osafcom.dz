"use client";

import { Download, Mail, Printer } from "lucide-react";
import { useActionState } from "react";
import { emailReceiptAction, type ReceiptState } from "@/app/[lang]/payer/[token]/actions";
import type { Dictionary } from "@/lib/i18n/fr";

export function ReceiptActions({ t, token, number, email }: { t: Dictionary["pay"]; token: string; number: string; email: string }) {
  const [state, action, pending] = useActionState<ReceiptState, FormData>(emailReceiptAction, {});
  return (
    <div className="no-print grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => window.print()} className="btn btn-line">
          <Printer className="size-4" />
          {t.print}
        </button>
        <a href={`/api/payments/${token}/${number}`} className="btn btn-accent">
          <Download className="size-4" />
          {t.receipt}
        </a>
      </div>
      <form action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="number" value={number} />
        <input name="email" type="email" required defaultValue={email} aria-label={t.email} placeholder={t.email} dir="ltr" className="input !w-auto min-w-0 flex-1" />
        <button type="submit" disabled={pending} className="btn btn-line">
          <Mail className="size-4" />
          {t.sendReceipt}
        </button>
      </form>
      {state.sent && <p role="status" className="text-sm text-emerald-300">{t.sent}</p>}
      {state.failed && <p role="alert" className="text-sm text-rose-300">{t.notSent}</p>}
    </div>
  );
}
