"use client";
import * as React from "react";
import { useRouter } from "next/navigation";

export function OwnerLogin() {
  const router = useRouter();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Sign-in failed");
      router.replace("/owner/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f7fb] p-5">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border bg-white p-8 shadow-xl">
        <p className="text-xs font-black uppercase tracking-widest text-amber-600">Private owner access</p>
        <h1 className="mt-2 text-2xl font-black text-[#172765]">AViT-Solutions</h1>
        <p className="mt-2 text-sm text-slate-500">Super Admin sign-in (Stealth Vault)</p>

        <label className="mt-6 block text-sm font-bold" htmlFor="owner-username">
          Username
        </label>
        <input
          id="owner-username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Super Admin username"
          className="mt-2 w-full rounded-xl border px-4 py-3"
        />

        <label className="mt-4 block text-sm font-bold" htmlFor="owner-password">
          Password
        </label>
        <input
          id="owner-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="mt-2 w-full rounded-xl border px-4 py-3"
        />

        <button
          disabled={busy}
          className="mt-5 w-full rounded-xl bg-[#202b70] px-4 py-3 font-bold text-white disabled:opacity-50"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
