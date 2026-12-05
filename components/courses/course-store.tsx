"use client";
import * as React from "react";
import Link from "next/link";
import { QrCode } from "@/components/ui/qr-code";

type Course = {
  id: string;
  course_code: string;
  title: string;
  description: string;
  exam_family: string;
  exam_name: string;
  exam_stage: string;
  price_inr: number;
  discounted_price_inr: number | null;
};

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

export function CourseStore() {
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [cart, setCart] = React.useState<string[]>([]);
  const [family, setFamily] = React.useState("all");
  const [vpa, setVpa] = React.useState<string | null>(null);
  const [qrImageUrl, setQrImageUrl] = React.useState<string | null>(null);
  const [checkoutAllowed, setCheckoutAllowed] = React.useState(false);
  const [lockDigest, setLockDigest] = React.useState<string | null>(null);
  const [copiedVpa, setCopiedVpa] = React.useState(false);
  const [instituteName, setInstituteName] = React.useState("Ibemhal IAS");
  const [paymentNote, setPaymentNote] = React.useState(
    "Make sure you are sending payment to the right QR code for Ibemhal IAS."
  );
  const [showLiveQr, setShowLiveQr] = React.useState(false);
  const [buyer, setBuyer] = React.useState({
    name: "",
    email: "",
    phone: "",
    paymentReference: "",
  });
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem("ibemhal-course-cart") || "[]");
    } catch {}
    const requested = new URLSearchParams(window.location.search).get("add");
    if (requested && !saved.includes(requested)) saved.push(requested);
    if (requested) window.history.replaceState(null, "", window.location.pathname);
    setCart(saved);
    localStorage.setItem("ibemhal-course-cart", JSON.stringify(saved));
    void Promise.all([
      fetch("/api/courses/catalog", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) throw new Error("Unable to load courses.");
        return r.json();
      }),
      fetch("/api/checkout/payment-settings", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) throw new Error("Unable to load payment settings.");
        return r.json();
      }),
    ])
      .then(([c, p]) => {
        setCourses(c.courses || []);
        const allowed = Boolean(p.checkoutAllowed);
        setCheckoutAllowed(allowed);
        setVpa(allowed ? p.vpa || null : null);
        setQrImageUrl(allowed ? p.qrImageUrl || null : null);
        setLockDigest(allowed ? p.lockDigest || null : null);
        if (p.instituteName) setInstituteName(p.instituteName);
        if (p.paymentNote) setPaymentNote(p.paymentNote);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Unable to load courses.")
      );
  }, []);

  const selected = courses.filter((c) => cart.includes(c.id));
  const total = selected.reduce(
    (n, c) => n + Number(c.discounted_price_inr ?? c.price_inr),
    0
  );

  function toggle(id: string) {
    setCart((current) => {
      const next = current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
      localStorage.setItem("ibemhal-course-cart", JSON.stringify(next));
      return next;
    });
  }

  async function checkout(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutAllowed) {
      setError(
        "Online UPI checkout is locked pending Super Admin verification. Please contact support."
      );
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...buyer,
          courseIds: selected.map((c) => c.id),
          expectedVpa: vpa,
          expectedLockDigest: lockDigest,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Checkout failed");
      setMessage(
        j.pendingMessage ||
          `Order ${j.order.id} submitted. We received your payment reference and will verify and get back to you shortly.`
      );
      setCart([]);
      localStorage.removeItem("ibemhal-course-cart");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
    } finally {
      setBusy(false);
    }
  }

  const canPay = checkoutAllowed && Boolean(vpa || qrImageUrl);

  return (
    <main className="min-h-screen bg-[#faf8f4] p-5 text-slate-900 md:p-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/" className="text-sm font-bold text-indigo-700">
          ← Ibemhal IAS
        </Link>
        <h1 className="mt-3 text-4xl font-black">Courses &amp; Packages</h1>
        <p className="mb-7 text-slate-600">
          Browse without signing in. Add a course or package and pay the coaching centre by locked UPI as a guest.
        </p>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div>
            <div className="mb-4 flex gap-2 overflow-x-auto">
              {["all", "national", "banking", "state", "other"].map((x) => (
                <button
                  key={x}
                  onClick={() => setFamily(x)}
                  className={`rounded-full px-4 py-2 text-sm font-bold capitalize ${
                    family === x ? "bg-[#202b70] text-white" : "border bg-white"
                  }`}
                >
                  {x}
                </button>
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {courses
                .filter((c) => family === "all" || c.exam_family === family)
                .map((c) => (
                  <article
                    key={c.id}
                    className="rounded-2xl border bg-white p-5 shadow-sm"
                  >
                    <span className="text-xs font-bold text-indigo-700">
                      {c.course_code} · {c.exam_family} / {c.exam_name} /{" "}
                      {c.exam_stage}
                    </span>
                    <h2 className="mt-3 text-xl font-black">{c.title}</h2>
                    <p className="mt-2 line-clamp-3 min-h-14 text-sm text-slate-600">
                      {c.description}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t pt-4">
                      <b>{money(Number(c.discounted_price_inr ?? c.price_inr))}</b>
                      <div className="flex gap-2">
                        <Link
                          href={`/courses/${c.id}`}
                          className="rounded-lg border px-3 py-2 text-sm font-bold"
                        >
                          Outline
                        </Link>
                        <button
                          onClick={() => toggle(c.id)}
                          className="rounded-lg bg-[#202b70] px-3 py-2 text-sm font-bold text-white"
                        >
                          {cart.includes(c.id) ? "Remove" : "Add"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
            </div>
            {!courses.length && (
              <p className="rounded-xl border bg-white p-6 text-slate-500">
                No published courses yet.
              </p>
            )}
          </div>

          <aside className="h-fit rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="text-xl font-black">Cart · {selected.length}</h2>
            {selected.map((c) => (
              <div
                key={c.id}
                className="flex justify-between gap-2 border-b py-3 text-sm"
              >
                <span>{c.title}</span>
                <b>{money(Number(c.discounted_price_inr ?? c.price_inr))}</b>
              </div>
            ))}
            <div className="mt-4 flex justify-between font-black">
              <span>Total</span>
              <span>{money(total)}</span>
            </div>
            {selected.length > 0 && (
              <form onSubmit={checkout} className="mt-5 space-y-3">
                {(
                  [
                    ["name", "Full name", "text"],
                    ["email", "Receipt email", "email"],
                    ["phone", "WhatsApp / Phone number", "tel"],
                  ] as const
                ).map(([key, label, type]) => (
                  <label key={key} className="block text-sm font-semibold">
                    {label}
                    <input
                      required
                      type={type}
                      minLength={key === "phone" ? 10 : undefined}
                      value={buyer[key]}
                      onChange={(e) =>
                        setBuyer({ ...buyer, [key]: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border p-2.5"
                    />
                  </label>
                ))}

                {canPay ? (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-slate-900">
                    <div className="flex items-center justify-between gap-2">
                      <b className="text-slate-950">{instituteName}</b>
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        VERIFIED QR
                      </span>
                    </div>
                    {vpa && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded border border-indigo-200 bg-white px-2.5 py-1.5">
                        <span className="break-all font-mono text-xs font-bold">
                          {vpa}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(vpa);
                            setCopiedVpa(true);
                            setTimeout(() => setCopiedVpa(false), 1800);
                          }}
                          className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-slate-200"
                        >
                          {copiedVpa ? "Copied" : "Copy UPI"}
                        </button>
                      </div>
                    )}
                    <p className="mt-2 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-slate-950">
                      {paymentNote}
                    </p>
                    <div className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-indigo-200 bg-white p-3">
                      {qrImageUrl && !showLiveQr ? (
                        <img
                          src={qrImageUrl}
                          alt={`${instituteName} QR`}
                          className="h-44 w-44 rounded-lg object-contain"
                        />
                      ) : vpa ? (
                        <QrCode
                          value={`upi://pay?pa=${encodeURIComponent(
                            vpa
                          )}&pn=${encodeURIComponent(
                            instituteName
                          )}&am=${total.toFixed(2)}&cu=INR`}
                          size={160}
                          logoText="IB"
                        />
                      ) : null}
                      {qrImageUrl && vpa && (
                        <button
                          type="button"
                          onClick={() => setShowLiveQr((s) => !s)}
                          className="text-xs font-bold text-indigo-700 underline"
                        >
                          {showLiveQr
                            ? "Show Uploaded Institute QR"
                            : "Flip to Live Amount QR"}
                        </button>
                      )}
                      {vpa && (
                        <a
                          className="font-bold text-indigo-700 underline"
                          href={`upi://pay?pa=${encodeURIComponent(
                            vpa
                          )}&pn=${encodeURIComponent(
                            instituteName
                          )}&am=${total.toFixed(2)}&cu=INR`}
                        >
                          Open UPI app
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
                    Payments are temporarily locked pending Super Admin UPI/QR verification. You cannot proceed until the Super Admin unlocks and verifies the official QR code.
                  </div>
                )}

                <label className="block text-sm font-semibold">
                  UPI transaction reference
                  <input
                    required
                    disabled={!canPay}
                    minLength={6}
                    maxLength={64}
                    pattern="[a-zA-Z0-9-]+"
                    value={buyer.paymentReference}
                    onChange={(e) =>
                      setBuyer({ ...buyer, paymentReference: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border p-2.5 disabled:bg-slate-100"
                  />
                </label>
                <button
                  disabled={busy || !canPay}
                  className="w-full rounded-xl bg-[#202b70] p-3 font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Submitting…" : "Submit for verification"}
                </button>
              </form>
            )}
            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            {message && (
              <p
                role="status"
                className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800"
              >
                {message}
              </p>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
