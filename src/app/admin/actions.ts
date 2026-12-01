"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  ADMIN_COOKIE,
  SESSION_SECONDS,
  adminConfigured,
  checkCredentials,
  clearFailures,
  createSessionToken,
  isLockedOut,
  recordFailure,
} from "@/lib/sars-admin";

export interface LoginState {
  error?: string;
  /** Sent back so the email stays filled in: React clears the form after an action. */
  email?: string;
}

export async function login(_previous: LoginState | undefined, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!adminConfigured()) return { error: "Login is not set up yet.", email };

  const requestHeaders = await headers();
  const ip = (requestHeaders.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (isLockedOut(ip)) return { error: "Too many tries. Wait 15 minutes, then try again.", email };

  if (!checkCredentials(email, password)) {
    recordFailure(ip);
    // Slows down guessing.
    await new Promise((resolve) => setTimeout(resolve, 800));
    return { error: "That email or password is not right.", email };
  }

  clearFailures(ip);
  const store = await cookies();
  store.set(ADMIN_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: SESSION_SECONDS,
  });
  redirect("/admin");
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin");
}
