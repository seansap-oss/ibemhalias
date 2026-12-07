"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "@/components/ui/qr-code";
import { DirectorCreate } from "@/components/admin/director-create";
import { ErpFinancePanel } from "@/components/admin/erp-finance-panel";
import { PayrollErpPanel } from "@/components/admin/payroll-erp-panel";
import { ClickAnalyticsPanel } from "@/components/analytics/click-analytics-panel";
import { SITE_BUILD_DATE, SITE_VERSION } from "@/lib/site-version";

type Plan = { id: string; name: string; student_limit: number; monthly_paise: number };
type Client = { id: string; name: string; contact_email: string; plan_id: string | null; status: string };
type SecurityAlert = {
  id: string;
  title: string;
  actor: string;
  source: string;
  reason: string;
  attemptedVpa: string | null;
  attemptedQrUrl: string | null;
  lockedVpa: string | null;
  resolved: boolean;
  createdAt: string;
};
type Data = {
  settings: { fee_bps: number; fee_includes_gst: boolean; owner_upi_id: string | null; owner_upi_masked: string };
  plans: Plan[];
  clients: Client[];
  invoices: { id: string; client_id: string; amount_paise: number; status: string }[];
  institutePayment?: {
    status: "LOCKED" | "UNCONFIGURED" | "UNSEALED" | "TAMPERED_FROZEN";
    checkoutAllowed: boolean;
    vpa: string | null;
    qrImageUrl: string | null;
    instituteName: string;
    paymentNote: string;
    lockDigest: string | null;
    tamperReason: string | null;
    envPinned: boolean;
  };
  securityAlerts?: SecurityAlert[];
  vault?: { configured: boolean; username: string; updatedAt: string | null };
};

const rupees = (p: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(p / 100);

export function OwnerDashboard() {
  const router = useRouter();
  const [data, setData] = React.useState<Data | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [upi, setUpi] = React.useState("");
  const [fee, setFee] = React.useState("2.00");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [plan, setPlan] = React.useState("");
  const [badgeVisible, setBadgeVisible] = React.useState(true);
  const [badgeBusy, setBadgeBusy] = React.useState(false);
  const [instVpa, setInstVpa] = React.useState("");
  const [instQrUrl, setInstQrUrl] = React.useState("");
  const [instNote, setInstNote] = React.useState("");
  const [vaultUser, setVaultUser] = React.useState("");
  const [vaultPass, setVaultPass] = React.useState("");
  const [vaultMsg, setVaultMsg] = React.useState("");

  async function load() {
    try {
      const [r, b] = await Promise.all([
        fetch("/api/owner/platform", { cache: "no-store" }),
        fetch("/api/site/version-badge", { cache: "no-store" }),
      ]);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setData(j);
      setFee((j.settings.fee_bps / 100).toFixed(2));
      if (j.institutePayment) {
        setInstVpa((prev) => prev || j.institutePayment.vpa || "");
        setInstQrUrl((prev) => prev || j.institutePayment.qrImageUrl || "");
        setInstNote((prev) => prev || j.institutePayment.paymentNote || "");
      }
      if (j.vault?.username) {
        setVaultUser((prev) => prev || j.vault.username);
      }
      if (b.ok) {
        const bj = await b.json();
        setBadgeVisible(Boolean(bj.visible));
      }
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load billing");
    }
  }

  React.useEffect(() => {
    void load();
  }, []);

  async function toggleVersionBadge() {
    setBadgeBusy(true);
    setError("");
    try {
      const next = !badgeVisible;
      const r = await fetch("/api/site/version-badge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visible: next }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to update version badge");
      setBadgeVisible(Boolean(j.visible));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update version badge");
    } finally {
      setBadgeBusy(false);
    }
  }

  async function save(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/owner/platform", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save");
    } finally {
      setBusy(false);
    }
  }

  const openAlerts = (data?.securityAlerts || []).filter((a) => !a.resolved);
  const instState = data?.institutePayment;

  return (
    <main className="min-h-screen bg-[#faf8f4] text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-6 py-4">
        <div>
          <b className="text-xl text-[#202b70]">AViT-Solutions</b>
          <p className="text-xs text-slate-500">
            Private Super Admin · Developer &amp; ERP Control · Version {SITE_VERSION} ({SITE_BUILD_DATE})
          </p>
        </div>
        <button
          className="rounded-lg border px-3 py-2 text-sm"
          onClick={async () => {
            await fetch("/api/owner/logout", { method: "POST" });
            router.replace("/owner/login");
          }}
        >
          Sign out
        </button>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 p-6">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={async () => {
              const r = await fetch("/api/owner/open-admin", { method: "POST" });
              if (r.ok) window.location.href = "/admin/dashboard";
              else setError("Unable to open admin workspace.");
            }}
            className="rounded-lg bg-[#202b70] px-4 py-2 text-sm font-bold text-white"
          >
            Open Admin Workspace
          </button>
          <a href="/director/dashboard" className="rounded-lg bg-[#c37a26] px-4 py-2 text-sm font-bold text-white">
            Open Director&apos;s View
          </a>
          <a href="/owner/activity" className="rounded-lg border bg-white px-4 py-2 text-sm font-bold text-[#202b70]">
            All Platform Logins &amp; Activity
          </a>
          <a href="/admin/finance" className="rounded-lg border bg-white px-4 py-2 text-sm font-bold text-[#202b70]">
            ERP Finance, Tax &amp; Expenses
          </a>
          <a href="/owner/fees" className="rounded-lg border bg-white px-4 py-2 text-sm font-bold text-[#202b70]">
            Fee Receipts
          </a>
        </div>

        <div>
          <h1 className="text-3xl font-black">Platform overview</h1>
          <p className="text-sm text-slate-500">
            Super Admin oversees Admin, Director, Teachers, Students, ERP Finance, Expenses, Tax &amp; Platform Fees.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {/* Super Admin Institute UPI & QR Security Lock + Tamper Alert Monitor */}
        <section className="rounded-2xl border-2 border-[#202b70]/25 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-[#14256f]">
                Bulletproof Institute UPI &amp; QR Security Lock
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Only Super Admin or Developer can set or modify the official Course Checkout UPI ID &amp; QR Code. Any tampering or unauthorized edit freezes payments and alerts Super Admin here.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-black ${
                instState?.status === "TAMPERED_FROZEN"
                  ? "bg-red-100 text-red-700"
                  : instState?.status === "LOCKED"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
              }`}
            >
              {instState?.status || "LOADING"}
            </span>
          </div>

          {(openAlerts.length > 0 || instState?.status === "TAMPERED_FROZEN") && (
            <div className="mt-4 rounded-xl border-2 border-red-300 bg-red-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-sm text-red-800">
                  SECURITY ALERT ({openAlerts.length} unresolved) — Checkout is Frozen
                </b>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void save({ action: "resolve_upi_alerts" })}
                  className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Verify &amp; Unfreeze Checkout
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {openAlerts.map((alert) => (
                  <div key={alert.id} className="rounded-lg border border-red-200 bg-white p-2.5 text-xs">
                    <div className="font-bold text-red-700">{alert.title}</div>
                    <div className="mt-0.5 text-slate-700">
                      Actor: <b>{alert.actor}</b> · Source: {alert.source} · {new Date(alert.createdAt).toLocaleString()}
                    </div>
                    <div className="mt-0.5 text-slate-600">{alert.reason}</div>
                    {(alert.attemptedVpa || alert.attemptedQrUrl) && (
                      <div className="mt-0.5 font-mono text-[11px] text-red-600">
                        Attempted: {alert.attemptedVpa || ""} {alert.attemptedQrUrl || ""}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <label className="block text-xs font-bold text-slate-700">
              Official Institute UPI ID
              <input
                value={instVpa}
                onChange={(e) => setInstVpa(e.target.value)}
                placeholder="e.g. ibemhalias@sbi"
                className="mt-1 w-full rounded-lg border p-2.5 text-sm font-semibold"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Official QR Code Image URL (https://)
              <input
                value={instQrUrl}
                onChange={(e) => setInstQrUrl(e.target.value)}
                placeholder="Optional HTTPS QR image URL"
                className="mt-1 w-full rounded-lg border p-2.5 text-sm"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Checkout Security Note
              <input
                value={instNote}
                onChange={(e) => setInstNote(e.target.value)}
                placeholder="Make sure you are sending payment to Ibemhal IAS"
                className="mt-1 w-full rounded-lg border p-2.5 text-sm"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {instState?.lockDigest ? `Seal Digest: ${instState.lockDigest}` : "Not yet sealed"}
              {instState?.envPinned ? " · Developer Env Pin Active" : ""}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void save({
                  action: "lock_institute_upi",
                  payment_upi_id: instVpa,
                  qr_image_url: instQrUrl,
                  institute_name: "Ibemhal IAS",
                  payment_note: instNote,
                })
              }
              className="rounded-lg bg-[#14256f] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              Lock &amp; Seal Official UPI &amp; QR
            </button>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white p-5">
          <div>
            <h2 className="text-base font-bold text-[#14256f]">Footer Version, Date &amp; Live Timecode</h2>
            <p className="mt-1 text-xs text-slate-500">
              Currently <b>{badgeVisible ? "Visible on public footer" : "Hidden (Production mode)"}</b> — v{SITE_VERSION} · {SITE_BUILD_DATE}. Only Super Admin can toggle this.
            </p>
          </div>
          <button
            type="button"
            disabled={badgeBusy}
            onClick={() => void toggleVersionBadge()}
            className={`rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
              badgeVisible ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {badgeBusy ? "Saving…" : badgeVisible ? "Hide Version & Timecode" : "Show Version & Timecode"}
          </button>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Client centres", data?.clients.length ?? "—"],
            ["Unpaid invoices", data?.invoices.filter((i) => i.status === "unpaid").length ?? "—"],
            ["Platform fee", data ? `${(data.settings.fee_bps / 100).toFixed(2)}% incl. GST` : "—"],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">{label}</p>
              <b className="mt-2 block text-2xl">{value}</b>
            </div>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border bg-white p-5">
            <h2 className="text-lg font-bold">Payment settings</h2>
            <p className="mt-1 text-xs text-slate-500">Only Super Admin can update these values. The UPI ID is masked after saving.</p>
            <label className="mt-5 block text-sm font-semibold">Platform fee, including GST (%)</label>
            <input type="number" min="0" max="10" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} className="mt-2 w-full rounded-lg border p-3" />
            <label className="mt-4 block text-sm font-semibold">Owner UPI · {data?.settings.owner_upi_masked || "Not set"}</label>
            <input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="Enter a new UPI ID to change it" className="mt-2 w-full rounded-lg border p-3" />
            <button
              disabled={busy}
              onClick={() => {
                void save({
                  action: "settings",
                  fee_bps: Math.round(Number(fee) * 100),
                  ...(upi ? { owner_upi_id: upi } : {}),
                });
                setUpi("");
              }}
              className="mt-4 rounded-lg bg-[#202b70] px-5 py-2.5 font-bold text-white"
            >
              Save payment settings
            </button>
            {data?.settings.owner_upi_id && (
              <div className="mt-4 rounded-xl border p-4">
                <p className="mb-3 text-sm font-bold">Owner UPI QR preview</p>
                <QrCode value={`upi://pay?pa=${encodeURIComponent(data.settings.owner_upi_id)}&pn=AViT-Solutions`} size={180} logoText="AV" />
                <p className="mt-2 text-xs text-slate-500">Static QR only. Invoice payment verification is required before marking paid.</p>
              </div>
            )}
            <p className="mt-4 text-xs text-amber-700">A payment provider must confirm settlement and fees before live collection.</p>
          </section>

          <section className="rounded-2xl border bg-white p-5">
            <h2 className="text-lg font-bold">Add a client centre</h2>
            <p className="mt-1 text-xs text-slate-500">Creates the client record. Account invitations and billing activation follow after payment integration.</p>
            <input aria-label="Centre name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Centre name" className="mt-5 w-full rounded-lg border p-3" />
            <input aria-label="Contact email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Contact email" className="mt-3 w-full rounded-lg border p-3" />
            <select aria-label="Plan" value={plan} onChange={(e) => setPlan(e.target.value)} className="mt-3 w-full rounded-lg border p-3">
              <option value="">Select plan</option>
              {data?.plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              disabled={busy}
              onClick={() => {
                void save({ action: "client", name, contact_email: email, plan_id: plan });
                setName("");
                setEmail("");
              }}
              className="mt-4 rounded-lg bg-[#202b70] px-5 py-2.5 font-bold text-white"
            >
              Add centre
            </button>
          </section>
        </div>

        <section className="rounded-2xl border border-indigo-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-[#14256f]">Super Admin Vault Credentials (Supabase Scrypt)</h2>
              <p className="mt-1 text-xs text-slate-500">
                Stored hashed inside Supabase (service-role only, invisible to Admin/Director).{" "}
                <b>Status: {data?.vault?.configured ? `Active (${data.vault.username})` : "Using Env Bootstrap"}</b>
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <input
              value={vaultUser}
              onChange={(e) => setVaultUser(e.target.value)}
              placeholder="Super Admin Username (min 3 chars)"
              className="rounded-lg border p-2.5 text-sm"
            />
            <input
              type="password"
              value={vaultPass}
              onChange={(e) => setVaultPass(e.target.value)}
              placeholder="New Super Admin Password (min 8 chars)"
              className="rounded-lg border p-2.5 text-sm"
            />
            <button
              type="button"
              disabled={busy || vaultUser.trim().length < 3 || vaultPass.length < 8}
              onClick={async () => {
                setVaultMsg("");
                await save({ action: "update_owner_vault", username: vaultUser.trim(), password: vaultPass });
                setVaultPass("");
                setVaultMsg(`Saved Super Admin Vault credentials for "${vaultUser.trim()}" in Supabase.`);
              }}
              className="rounded-lg bg-[#14256f] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Save Super Admin Vault Login
            </button>
          </div>
          {vaultMsg && <p className="mt-3 text-xs font-bold text-emerald-700">{vaultMsg}</p>}
        </section>

        <DirectorCreate />
        <section className="space-y-3">
          <h2 className="text-xl font-black text-[#14256f]">Staff &amp; Casual Teacher Payroll ERP</h2>
          <PayrollErpPanel />
        </section>
        <ClickAnalyticsPanel title="Platform-Wide Click Codes, Bestsellers & Visitor Interest" />
        <section className="space-y-3">
          <h2 className="text-xl font-black text-[#14256f]">Live ERP Finance, 2% Maintenance Fee &amp; Invoices</h2>
          <ErpFinancePanel />
        </section>
        <a href="/owner/activity" className="inline-block rounded-lg border px-4 py-2 font-bold text-[#202b70]">
          Open platform activity
        </a>
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="text-lg font-bold">Monthly plans</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {data?.plans.map((p) => (
              <PlanCard key={p.id} plan={p} busy={busy} save={save} />
            ))}
          </div>
        </section>
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="text-lg font-bold">Client centres</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="text-slate-500">
                  <th className="pb-3">Centre</th>
                  <th>Contact</th>
                  <th>Plan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data?.clients.map((c) => (
                  <tr className="border-t" key={c.id}>
                    <td className="py-3 font-semibold">{c.name}</td>
                    <td>{c.contact_email}</td>
                    <td>{data.plans.find((p) => p.id === c.plan_id)?.name || "Unassigned"}</td>
                    <td>{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

function PlanCard({
  plan,
  busy,
  save,
}: {
  plan: Plan;
  busy: boolean;
  save: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [limit, setLimit] = React.useState(String(plan.student_limit));
  const [price, setPrice] = React.useState(String(plan.monthly_paise / 100));
  return (
    <div className="rounded-xl border p-4">
      <b>{plan.name}</b>
      <label className="mt-3 block text-xs">Student limit</label>
      <input type="number" min="1" value={limit} onChange={(e) => setLimit(e.target.value)} className="mt-1 w-full rounded-lg border p-2" />
      <label className="mt-3 block text-xs">Monthly fee (₹)</label>
      <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 w-full rounded-lg border p-2" />
      <button
        disabled={busy}
        onClick={() =>
          void save({
            action: "plan",
            id: plan.id,
            student_limit: Number(limit),
            monthly_paise: Math.round(Number(price) * 100),
          })
        }
        className="mt-3 rounded-lg border border-[#202b70] px-4 py-2 text-sm font-bold text-[#202b70]"
      >
        Save {plan.name}
      </button>
      <p className="mt-2 text-xs text-slate-400">Current: {rupees(plan.monthly_paise)}/month</p>
    </div>
  );
}
