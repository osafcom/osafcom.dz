"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { payAction, type PayState } from "@/app/[lang]/payer/[token]/actions";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/fr";

export function PayForm({ lang, t, token, email, captcha }: { lang: Locale; t: Dictionary["pay"]; token: string; email: string; captcha: { image: string; token: string } }) {
  const [state, action, pending] = useActionState<PayState, FormData>(payAction, {});
  const current = state.captcha ?? captcha;
  const errors: Record<string, string> = { captcha: t.captchaWrong, terms: t.termsMissing, rate: t.rate, unavailable: t.unavailable, closed: t.closed, paid: t.alreadyPaid, amount: t.tooSmall };
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="locale" value={lang} />
      <input type="hidden" name="captchaToken" value={current.token} />
      <label className="field">
        {t.email}
        <input name="email" type="email" defaultValue={email} autoComplete="email" dir="ltr" className="input" />
      </label>
      <label className="field">
        {t.captcha}
        <span className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.image} alt="" width={145} height={44} className="rounded-lg" />
          <input key={current.token} name="captcha" required inputMode="numeric" autoComplete="off" maxLength={5} pattern="[0-9]{5}" dir="ltr" className="input !w-36 text-center text-lg tracking-[0.3em]" />
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm text-white/75">
        <input type="checkbox" name="terms" required className="mt-1 size-4 accent-[#f55e11]" />
        <span>
          {t.terms}{" "}
          <Link href={`/${lang}/conditions`} target="_blank" className="font-semibold text-accent underline">
            {t.termsLink}
          </Link>
          .
        </span>
      </label>
      {state.error && (
        <p role="alert" className="rounded-xl bg-rose-500/15 p-3 text-sm text-rose-200">
          {state.error === "gateway" ? state.message : errors[state.error]}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-accent justify-center text-base">
        <Lock className="size-4" />
        {pending ? t.redirecting : t.submit}
      </button>
    </form>
  );
}
