"use client";

import { useActionState, useState } from "react";
import { answerQuoteAction, type AnswerState } from "@/app/[lang]/d/[token]/actions";
import type { Dictionary } from "@/lib/i18n/fr";

export function AnswerForm({ token, t }: { token: string; t: Dictionary["doc"] }) {
  const [state, action, pending] = useActionState<AnswerState, FormData>(answerQuoteAction, {});
  const [values, setValues] = useState({ name: "", phone: "", note: "" });
  const bind = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  return (
    <form action={action} className="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
      <input type="hidden" name="token" value={token} />
      <div className="sm:col-span-2">
        <h2 className="text-lg font-bold">{t.acceptTitle}</h2>
        <p className="mt-1 text-sm text-white/60">{t.acceptText}</p>
      </div>
      <label className="field">
        {t.yourName}
        <input {...bind("name")} required minLength={2} autoComplete="name" className="input" />
      </label>
      <label className="field">
        {t.yourPhone}
        <input {...bind("phone")} required type="tel" autoComplete="tel" dir="ltr" className="input" />
      </label>
      <label className="field sm:col-span-2">
        {t.note}
        <textarea {...bind("note")} rows={2} maxLength={1000} className="input" />
      </label>
      {state.error && state.error !== "closed" && state.error !== "expired" && (
        <p role="alert" className="rounded-xl bg-rose-500/15 p-3 text-sm text-rose-200 sm:col-span-2">
          {t.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" name="answer" value="accept" disabled={pending} className="btn btn-accent">
          {t.accept}
        </button>
        <button type="submit" name="answer" value="decline" disabled={pending} formNoValidate={false} className="btn btn-line">
          {t.decline}
        </button>
      </div>
    </form>
  );
}
