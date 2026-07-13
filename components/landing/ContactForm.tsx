"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, AlertCircle, Send } from "lucide-react";
import type { Dictionary } from "@/lib/dictionary";

type Status = "idle" | "submitting" | "success" | "error" | "unavailable";

interface ContactFormProps {
  dict: Dictionary["contact"]["form"];
}

export function ContactForm({ dict }: ContactFormProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [values, setValues] = useState({ name: "", email: "", subject: "", message: "" });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("submitting");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (res.ok) {
        setStatus("success");
        setValues({ name: "", email: "", subject: "", message: "" });
        return;
      }

      const data = await res.json().catch(() => ({}));
      setStatus(data.error === "not_configured" ? "unavailable" : "error");
    } catch {
      setStatus("error");
    }
  };

  if (status === "success") {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-8 sm:p-10 text-center">
        <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-gray-900 mb-2">{dict.successTitle}</h3>
        <p className="text-gray-500">{dict.successMessage}</p>
      </div>
    );
  }

  const disabled = status === "submitting";

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 p-8 sm:p-10 space-y-5">
      <div>
        <label htmlFor="name" className="block text-sm font-semibold text-gray-900 mb-2">
          {dict.nameLabel}
        </label>
        <input
          id="name"
          type="text"
          required
          disabled={disabled}
          placeholder={dict.namePlaceholder}
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue transition-colors disabled:opacity-60"
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-gray-900 mb-2">
          {dict.emailLabel}
        </label>
        <input
          id="email"
          type="email"
          required
          disabled={disabled}
          placeholder={dict.emailPlaceholder}
          value={values.email}
          onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue transition-colors disabled:opacity-60"
        />
      </div>

      <div>
        <label htmlFor="subject" className="block text-sm font-semibold text-gray-900 mb-2">
          {dict.subjectLabel}
        </label>
        <input
          id="subject"
          type="text"
          disabled={disabled}
          placeholder={dict.subjectPlaceholder}
          value={values.subject}
          onChange={(e) => setValues((v) => ({ ...v, subject: e.target.value }))}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue transition-colors disabled:opacity-60"
        />
      </div>

      <div>
        <label htmlFor="message" className="block text-sm font-semibold text-gray-900 mb-2">
          {dict.messageLabel}
        </label>
        <textarea
          id="message"
          required
          rows={5}
          disabled={disabled}
          placeholder={dict.messagePlaceholder}
          value={values.message}
          onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue transition-colors resize-none disabled:opacity-60"
        />
      </div>

      {(status === "error" || status === "unavailable") && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">
            {status === "unavailable" ? dict.unavailableMessage : dict.errorMessage}
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={disabled}
        className="w-full inline-flex items-center justify-center gap-2 bg-gray-900 text-white px-6 py-3.5 rounded-xl font-semibold hover:bg-black transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {disabled ? dict.submittingLabel : dict.submitLabel}
        {!disabled && <Send className="w-4 h-4" />}
      </button>
    </form>
  );
}
