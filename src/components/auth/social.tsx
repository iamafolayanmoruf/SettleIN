"use client";

import { useState } from "react";
import { signInWithSocial } from "@/lib/auth/client";
import type { SocialProvider } from "@/lib/auth/types";

const providers: { id: SocialProvider; label: string }[] = [
  { id: "google", label: "Google" },
  { id: "apple", label: "Apple" },
  { id: "azure", label: "Microsoft" },
];

export function SocialSignIn({ intent = "login", hideGoogle = false }: { intent?: "login" | "signup"; hideGoogle?: boolean }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<SocialProvider | null>(null);

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-muted uppercase">
        <span className="h-px flex-1 bg-border" />
        Or continue with
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className={`mt-4 grid gap-2 ${hideGoogle ? "grid-cols-2" : "grid-cols-3"}`}>
        {providers.filter((provider) => !(hideGoogle && provider.id === "google")).map((provider) => (
          <button
            key={provider.id}
            type="button"
            disabled={pending !== null}
            onClick={() => {
              setPending(provider.id);
              setMessage("");
              void signInWithSocial(provider.id, intent).then((result) => {
                setPending(null);
                if (!result.ok) setMessage(result.message);
              });
            }}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-2 text-sm font-semibold transition hover:-translate-y-0.5 hover:bg-card disabled:opacity-60"
          >
            <Mark id={provider.id} />
            <span className="sr-only sm:not-sr-only">{provider.label}</span>
          </button>
        ))}
      </div>
      {message ? (
        <p role="status" className="mt-3 text-sm text-muted">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export function Mark({ id }: { id: SocialProvider }) {
  if (id === "google") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8A6.4 6.4 0 1 1 12 5.6c1.8 0 3 .8 3.7 1.4l2.5-2.4C16.8 3.2 14.6 2.2 12 2.2 6.8 2.2 2.6 6.4 2.6 11.6S6.8 21 12 21c5.4 0 9-3.8 9-9.1 0-.6 0-1-.1-1.5H12z" />
      </svg>
    );
  }
  if (id === "apple") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-foreground" aria-hidden="true">
        <path d="M16.4 12.6c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.3-.1-2.6.8-3.3.8s-1.7-.8-2.9-.8c-1.5 0-2.8.9-3.6 2.2-1.5 2.7-.4 6.6 1.1 8.8.7 1.1 1.6 2.3 2.7 2.2 1.1 0 1.5-.7 2.8-.7s1.7.7 2.9.7 1.9-1.1 2.6-2.1c.8-1.2 1.1-2.3 1.2-2.4-.1 0-2.2-.9-2.2-3.6zM14.7 6.4c.6-.7 1-1.7.9-2.7-1 .1-2.1.6-2.8 1.4-.6.7-1.1 1.7-.9 2.6 1 .1 2-.5 2.8-1.3z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#F25022" d="M3 3h8.2v8.2H3z" />
      <path fill="#7FBA00" d="M12.8 3H21v8.2h-8.2z" />
      <path fill="#00A4EF" d="M3 12.8h8.2V21H3z" />
      <path fill="#FFB900" d="M12.8 12.8H21V21h-8.2z" />
    </svg>
  );
}
