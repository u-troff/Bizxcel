"use client";

import { useActionState } from "react";

import { login, type LoginState } from "./actions";

const inputClass =
  "w-full rounded-[6px] border-2 border-border bg-white px-4 py-3.5 font-sans text-lg text-ink focus:border-gold focus:outline-none";

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState | undefined, FormData>(login, undefined);

  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="admin-email" className="mb-2 block font-sans text-base font-semibold text-ink">
          Email
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={state?.email ?? ""}
          required
          autoFocus
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="admin-password" className="mb-2 block font-sans text-base font-semibold text-ink">
          Password
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </div>

      {state?.error ? (
        <p role="alert" className="text-base font-semibold text-navy">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-[6px] bg-gold px-6 py-4 font-sans text-lg font-semibold text-white transition-colors hover:bg-gold-hover disabled:opacity-70"
      >
        {pending ? "Checking" : "Log in"}
      </button>
    </form>
  );
}
