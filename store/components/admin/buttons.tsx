"use client";

import { useFormStatus } from "react-dom";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { confirm?: string };

/** Submit button that waits for the action to finish and can ask before it runs. */
export function Submit({ children, className = "adm-btn adm-btn-primary", confirm, onClick, ...props }: Props) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      {...props}
      className={`${className} ${pending ? "opacity-60" : ""}`}
      disabled={pending || props.disabled}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </button>
  );
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="adm-btn adm-btn-primary" onClick={() => window.print()}>
      {label}
    </button>
  );
}
