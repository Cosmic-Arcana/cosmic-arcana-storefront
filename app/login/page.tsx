"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Mode = "login" | "register";

const responseMessage = (body: unknown, fallback: string): string => {
  if (!body || typeof body !== "object") return fallback;
  const message = (body as Record<string, unknown>).message;
  if (typeof message === "string") return message;
  if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
    return message.join(", ");
  }
  return fallback;
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };

    try {
      if (mode === "register") {
        const registration = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(credentials),
        });
        if (!registration.ok) {
          const result: unknown = await registration.json().catch(() => null);
          throw new Error(responseMessage(result, "Could not create account"));
        }
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(credentials),
      });
      if (!response.ok) {
        const result: unknown = await response.json().catch(() => null);
        const error =
          result && typeof result === "object" ? (result as Record<string, unknown>).error : null;
        throw new Error(typeof error === "string" ? error : "Could not sign in");
      }
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed");
    } finally {
      setPending(false);
    }
  };

  return (
    <main id="main" className="mx-auto max-w-md p-10">
      <h1 className="text-2xl font-semibold tracking-tight text-[#f5f3ff]">
        {mode === "login" ? "Sign in" : "Create account"}
      </h1>
      <p className="mt-3 text-sm leading-6 text-[#e4e4e7]">
        Your account and access tokens are managed by Cosmic Arcana Identity.
      </p>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <label className="block space-y-1 text-sm">
          <span>Email</span>
          <input
            autoComplete="email"
            className="w-full rounded-md border border-violet-500/30 bg-black/30 px-3 py-2"
            name="email"
            required
            type="email"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Password</span>
          <input
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="w-full rounded-md border border-violet-500/30 bg-black/30 px-3 py-2"
            minLength={mode === "register" ? 12 : undefined}
            name="password"
            required
            type="password"
          />
        </label>
        {error ? (
          <p className="text-sm text-rose-300" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="w-full rounded-md bg-violet-600 px-4 py-2 text-sm font-medium hover:bg-violet-500 disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button
        className="mt-4 text-sm text-amber-100 underline"
        onClick={() => {
          setError(null);
          setMode(mode === "login" ? "register" : "login");
        }}
        type="button"
      >
        {mode === "login" ? "Need an account? Register" : "Already registered? Sign in"}
      </button>
    </main>
  );
}
