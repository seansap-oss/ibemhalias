"use client";

import * as React from "react";
import Link from "next/link";
import { ErpFinancePanel } from "@/components/admin/erp-finance-panel";
import { PayrollErpPanel } from "@/components/admin/payroll-erp-panel";
import { ClickAnalyticsPanel } from "@/components/analytics/click-analytics-panel";
import { SITE_VERSION } from "@/lib/site-version";

type Order = {
  id: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone?: string | null;
  amount_paise: number;
  status: string;
  payment_reference: string | null;
  receipt_number: string | null;
  created_at: string;
};
type Item = { order_id: string; course_id: string; title_snapshot: string; amount_paise: number };
type Student = { id: string; full_name: string | null; email: string | null; student_code: string | null; created_at: string };
type Ledger = { id: string; category: string; gross_paise: number; platform_fee_paise: number; status: string; provider_reference: string | null };
type OfflinePayment = {
  id: string;
  student_name: string;
  student_email: string;
  student_phone: string;
  course_id: string | null;
  course_title: string;
  payment_mode: string;
  payment_date: string;
  amount_paise: number;
  receipt_number: string;
  enrolled: boolean;
  notes: string;
  created_at: string;
};
type CourseOption = {
  id: string;
  title: string;
  price_inr?: number | null;
  discounted_price_inr?: number | null;
};
type Report = {
  orders: Order[];
  items: Item[];
  students: Student[];
  ledger: Ledger[];
  offlinePayments?: OfflinePayment[];
  courses?: CourseOption[];
};

const money = (p: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(p / 100);

export function FinanceWorkspace({ view = "overview" }: { view?: "overview" | "students" | "fees" | "payroll" }) {
  const [report, setReport] = React.useState<Report | null>(null);
  const [error, setError] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [channelFilter, setChannelFilter] = React.useState<"all" | "upi" | "walkin" | "pending">("all");
  const [busyId, setBusyId] = React.useState("");
  const [actionBanner, setActionBanner] = React.useState<{
    message: string;
    whatsappUrl?: string;
  } | null>(null);

  // Walk-in / office payment form state
  const [walkInOpen, setWalkInOpen] = React.useState(view === "fees");
  const [savingWalkIn, setSavingWalkIn] = React.useState(false);
  const [studentName, setStudentName] = React.useState("");
  const [studentEmail, setStudentEmail] = React.useState("");
  const [studentPhone, setStudentPhone] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [paymentMode, setPaymentMode] = React.useState<"cash" | "upi" | "bank" | "card">("cash");
  const [amountRupees, setAmountRupees] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [autoEnroll, setAutoEnroll] = React.useState(true);

  const loadReport = React.useCallback(async () => {
    try {
      const r = await fetch("/api/admin/finance-erp", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to load finance");
      setReport(j);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load finance");
    }
  }, []);

  React.useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const orders = report?.orders || [];
  const items = report?.items || [];
  const students = report?.students || [];
  const ledger = report?.ledger || [];
  const offlinePayments = report?.offlinePayments || [];
  const courses = report?.courses || [];

  const paidOrders = orders.filter((o) => o.status === "paid");
  const pendingOrders = orders.filter((o) => o.status === "pending");
  const onlineCollected = paidOrders.reduce((n, o) => n + o.amount_paise, 0);
  const offlineCollected = offlinePayments.reduce((n, o) => n + o.amount_paise, 0);
  const totalCollected = onlineCollected + offlineCollected;
  const awaiting = pendingOrders.reduce((n, o) => n + o.amount_paise, 0);
  const platform = ledger
    .filter((l) => l.category === "platform_transaction_fee" && l.status === "pending")
    .reduce((n, l) => n + l.gross_paise, 0);

  const nav = [
    { href: "/admin/finance", label: "Overview" },
    { href: "/admin/finance/students", label: "Student records" },
    { href: "/admin/finance/fees", label: "Fees & receipts" },
    { href: "/admin/finance/payments", label: "Review UPI payments" },
    { href: "/admin/finance/payroll", label: "Staff & Payroll" },
  ];

  async function handleReviewUpi(id: string, action: "verify" | "reject") {
    setBusyId(id);
    setError("");
    setActionBanner(null);
    try {
      const r = await fetch("/api/admin/course-payments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Verification failed");

      if (action === "verify") {
        const parts = ["UPI payment verified, dashboard updated & student enrolled!"];
        if (j.studentCreated && j.tempPassword) {
          parts.push(`New Student Account created (Temp Password: ${j.tempPassword}).`);
        }
        const cleanPhone = String(j.buyerPhone || "").replace(/[^0-9]/g, "");
        const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
        const whatsappUrl =
          waPhone && j.whatsappMessage
            ? `https://wa.me/${waPhone}?text=${encodeURIComponent(j.whatsappMessage)}`
            : undefined;
        setActionBanner({ message: parts.join(" "), whatsappUrl });
      } else {
        setActionBanner({ message: "Pending UPI order marked as rejected." });
      }
      await loadReport();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update payment");
    } finally {
      setBusyId("");
    }
  }

  function handleCourseSelect(nextId: string) {
    setCourseId(nextId);
    const chosen = courses.find((c) => c.id === nextId);
    if (chosen) {
      const suggested = chosen.discounted_price_inr ?? chosen.price_inr;
      if (suggested && suggested > 0) {
        setAmountRupees(String(suggested));
      }
    }
  }

  async function handleWalkInSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSavingWalkIn(true);
    setError("");
    setActionBanner(null);
    try {
      const chosenCourse = courses.find((c) => c.id === courseId);
      const r = await fetch("/api/erp/summary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "add_offline_payment",
          student_name: studentName.trim(),
          student_email: studentEmail.trim(),
          student_phone: studentPhone.trim(),
          course_id: courseId || null,
          course_title: chosenCourse?.title || "Office Course Purchase",
          payment_mode: paymentMode,
          amount_rupees: Number(amountRupees),
          auto_enroll: autoEnroll,
          notes: notes.trim(),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to record walk-in payment");

      const parts = [`Walk-in payment recorded (${j.receipt_number}) & ERP updated!`];
      if (j.enrolled) parts.push("Student enrolled in course.");
      if (j.studentCreated && j.tempPassword) {
        parts.push(`New Student Login created — Email: ${studentEmail.trim()} · Temp Password: ${j.tempPassword}`);
      }
      const cleanPhone = studentPhone.replace(/[^0-9]/g, "");
      const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      const waText = `Welcome to Ibemhal IAS, ${studentName.trim()}! Your payment of Rs.${amountRupees} (${j.receipt_number}) is confirmed.${
        j.tempPassword
          ? ` Sign in at ${typeof window !== "undefined" ? window.location.origin : ""}/login with Email: ${studentEmail.trim()} and Password: ${j.tempPassword}`
          : ""
      }`;
      setActionBanner({
        message: parts.join(" "),
        whatsappUrl: waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}` : undefined,
      });

      setStudentName("");
      setStudentEmail("");
      setStudentPhone("");
      setCourseId("");
      setAmountRupees("");
      setNotes("");
      await loadReport();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to record walk-in payment");
    } finally {
      setSavingWalkIn(false);
    }
  }

  type UnifiedRow = {
    id: string;
    channel: "upi" | "walkin";
    channelLabel: string;
    buyerName: string;
    buyerEmail: string;
    courseTitle: string;
    amountPaise: number;
    reference: string;
    status: string;
    receiptNumber: string;
    receiptHref?: string;
    createdAt: string;
  };

  const unifiedRows: UnifiedRow[] = React.useMemo(() => {
    const upiRows: UnifiedRow[] = orders.map((o) => ({
      id: o.id,
      channel: "upi",
      channelLabel: "Online UPI",
      buyerName: o.buyer_name,
      buyerEmail: o.buyer_email,
      courseTitle:
        items
          .filter((i) => i.order_id === o.id)
          .map((i) => i.title_snapshot)
          .join(", ") || "Course",
      amountPaise: o.amount_paise,
      reference: o.payment_reference || "—",
      status: o.status,
      receiptNumber: o.receipt_number || "",
      receiptHref: o.receipt_number ? `/api/checkout/receipt?id=${o.id}` : undefined,
      createdAt: o.created_at,
    }));

    const walkInRows: UnifiedRow[] = offlinePayments.map((p) => ({
      id: p.id,
      channel: "walkin",
      channelLabel: `Walk-In (${p.payment_mode.toUpperCase()})`,
      buyerName: p.student_name,
      buyerEmail: p.student_email || p.student_phone || "Office Walk-In",
      courseTitle: p.course_title,
      amountPaise: p.amount_paise,
      reference: p.notes || p.payment_mode.toUpperCase(),
      status: "paid",
      receiptNumber: p.receipt_number || "OFFLINE",
      createdAt: p.created_at || p.payment_date,
    }));

    return [...upiRows, ...walkInRows]
      .filter((row) => {
        if (channelFilter === "upi") return row.channel === "upi";
        if (channelFilter === "walkin") return row.channel === "walkin";
        if (channelFilter === "pending") return row.status === "pending";
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders, items, offlinePayments, channelFilter]);

  return (
    <main className="min-h-screen bg-[#faf8f4] p-5 text-slate-900 md:p-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/admin/dashboard" className="text-sm font-bold text-indigo-700">
          ← Admin workspace
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Ibemhal IAS · Finance &amp; Fees · Version {SITE_VERSION}
            </p>
            <h1 className="mt-2 text-3xl font-black">
              {view === "overview"
                ? "Finance overview"
                : view === "students"
                  ? "Student records"
                  : view === "payroll"
                    ? "Staff & Teacher Payroll"
                    : "Fees & receipts"}
            </h1>
            <p className="text-sm text-slate-600">
              Live Online UPI verification, Walk-In office admissions, and unified ERP totals.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {view === "fees" && (
              <button
                type="button"
                onClick={() => setWalkInOpen((prev) => !prev)}
                className="rounded-xl border border-[#202b70] bg-white px-4 py-3 text-sm font-bold text-[#202b70]"
              >
                {walkInOpen ? "Hide Walk-In Form" : "+ Record Walk-In Purchase"}
              </button>
            )}
            <Link
              href="/admin/finance/payments"
              className="rounded-xl bg-[#202b70] px-4 py-3 text-sm font-bold text-white"
            >
              Review {pendingOrders.length} pending UPI
            </Link>
          </div>
        </div>

        <nav className="my-6 flex gap-2 overflow-x-auto">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold ${
                n.href ===
                (view === "overview"
                  ? "/admin/finance"
                  : view === "students"
                    ? "/admin/finance/students"
                    : view === "payroll"
                      ? "/admin/finance/payroll"
                      : "/admin/finance/fees")
                  ? "bg-[#202b70] text-white"
                  : "border bg-white"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        {actionBanner && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
            <span>{actionBanner.message}</span>
            {actionBanner.whatsappUrl && (
              <a
                href={actionBanner.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                Send WhatsApp Confirmation
              </a>
            )}
          </div>
        )}

        {!report && !error && <p>Loading finance records…</p>}

        {report && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border bg-white p-5">
                <p className="text-sm text-slate-500">Total Verified Collections</p>
                <b className="mt-3 block text-2xl">{money(totalCollected)}</b>
                <p className="mt-1 text-xs text-slate-500">
                  UPI: {money(onlineCollected)} · Walk-In: {money(offlineCollected)}
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-5">
                <p className="text-sm text-slate-500">Awaiting UPI Verification</p>
                <b className="mt-3 block text-2xl text-amber-700">{money(awaiting)}</b>
                <p className="mt-1 text-xs text-slate-500">{pendingOrders.length} pending bank check</p>
              </div>
              <div className="rounded-2xl border bg-white p-5">
                <p className="text-sm text-slate-500">Total Confirmed Admissions</p>
                <b className="mt-3 block text-2xl">{paidOrders.length + offlinePayments.length}</b>
                <p className="mt-1 text-xs text-slate-500">
                  {paidOrders.length} online · {offlinePayments.length} walk-in
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-5">
                <p className="text-sm text-slate-500">Platform Fees Due</p>
                <b className="mt-3 block text-2xl">{money(platform)}</b>
                <p className="mt-1 text-xs text-slate-500">Owner ERP settlement</p>
              </div>
            </div>

            {view === "fees" && walkInOpen && (
              <section className="mt-5 rounded-2xl border bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black text-[#202b70]">
                      Record Walk-In / Office Purchase &amp; Auto-Enroll
                    </h2>
                    <p className="text-xs text-slate-500">
                      For students paying at the coaching desk (Cash, Counter UPI, Bank, or Card). Automatically creates their student account, enrolls them, and updates the ERP dashboard.
                    </p>
                  </div>
                </div>
                <form onSubmit={handleWalkInSubmit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Student full name *"
                    className="rounded-xl border px-3 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="email"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="Student email (for login) *"
                    className="rounded-xl border px-3 py-2.5 text-sm"
                  />
                  <input
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="WhatsApp / phone number"
                    className="rounded-xl border px-3 py-2.5 text-sm"
                  />
                  <select
                    value={courseId}
                    onChange={(e) => handleCourseSelect(e.target.value)}
                    className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Select course to enroll…</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as "cash" | "upi" | "bank" | "card")}
                    className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="cash">Cash (Office Desk)</option>
                    <option value="upi">Counter UPI / QR Scan</option>
                    <option value="bank">Bank Transfer / NEFT</option>
                    <option value="card">Debit / Credit Card</option>
                  </select>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    placeholder="Amount received (₹) *"
                    className="rounded-xl border px-3 py-2.5 text-sm font-bold"
                  />
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional UTR / receipt note"
                    className="rounded-xl border px-3 py-2.5 text-sm sm:col-span-2"
                  />
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoEnroll}
                      onChange={(e) => setAutoEnroll(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Auto-create student login &amp; enroll immediately
                  </label>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <button
                      type="submit"
                      disabled={savingWalkIn}
                      className="rounded-xl bg-[#202b70] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                    >
                      {savingWalkIn ? "Recording & Enrolling…" : "Save Walk-In Payment & Enroll"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {view === "payroll" ? (
              <div className="mt-5">
                <PayrollErpPanel />
              </div>
            ) : view === "students" ? (
              <section className="mt-5 rounded-2xl border bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-black">Registered students · {students.length}</h2>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student"
                    className="rounded-lg border px-3 py-2"
                  />
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead>
                      <tr>
                        {["Student", "Email", "Verified purchases", "Total paid"].map((x) => (
                          <th className="pb-3" key={x}>
                            {x}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {students
                        .filter((s) =>
                          `${s.full_name} ${s.email} ${s.student_code}`
                            .toLowerCase()
                            .includes(search.toLowerCase())
                        )
                        .map((s) => {
                          const emailLower = (s.email || "").toLowerCase();
                          const ownOnline = paidOrders.filter(
                            (o) => o.buyer_email.toLowerCase() === emailLower
                          );
                          const ownOffline = offlinePayments.filter(
                            (p) => emailLower && p.student_email.toLowerCase() === emailLower
                          );
                          const totalCount = ownOnline.length + ownOffline.length;
                          const totalPaid =
                            ownOnline.reduce((n, o) => n + o.amount_paise, 0) +
                            ownOffline.reduce((n, p) => n + p.amount_paise, 0);
                          return (
                            <tr key={s.id} className="border-t">
                              <td className="py-3">
                                <b>{s.full_name || "Student"}</b>
                                <small className="block text-slate-500">{s.student_code}</small>
                              </td>
                              <td>{s.email}</td>
                              <td>{totalCount}</td>
                              <td>{money(totalPaid)}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : (
              <>
                <section className="mt-5 rounded-2xl border bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-black">
                      {view === "fees" ? "Unified Transactions & Receipts" : "Recent Course Orders & Walk-Ins"}
                    </h2>
                    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                      {(
                        [
                          ["all", "All"],
                          ["pending", `Pending UPI (${pendingOrders.length})`],
                          ["upi", "Online UPI"],
                          ["walkin", "Walk-In"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setChannelFilter(key)}
                          className={`rounded-lg px-3 py-1.5 ${
                            channelFilter === key
                              ? "bg-[#202b70] text-white"
                              : "border bg-slate-50 text-slate-700"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[920px] text-left text-sm">
                      <thead>
                        <tr>
                          {["Channel", "Buyer", "Courses", "Amount", "UPI Ref / Mode", "Status", "Receipt / Action"].map(
                            (x) => (
                              <th className="pb-3" key={x}>
                                {x}
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {unifiedRows.map((row) => (
                          <tr key={`${row.channel}-${row.id}`} className="border-t">
                            <td className="py-3">
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
                                  row.channel === "upi"
                                    ? "bg-indigo-50 text-indigo-700"
                                    : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {row.channelLabel}
                              </span>
                            </td>
                            <td className="py-3">
                              <b>{row.buyerName}</b>
                              <small className="block text-slate-500">{row.buyerEmail}</small>
                            </td>
                            <td>{row.courseTitle}</td>
                            <td className="font-bold">{money(row.amountPaise)}</td>
                            <td>{row.reference}</td>
                            <td
                              className={`font-semibold ${
                                row.status === "paid"
                                  ? "text-emerald-700"
                                  : row.status === "pending"
                                    ? "text-amber-700"
                                    : "text-slate-500"
                              }`}
                            >
                              {row.status}
                            </td>
                            <td>
                              {row.channel === "upi" && row.status === "pending" ? (
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyId === row.id}
                                    onClick={() => void handleReviewUpi(row.id, "verify")}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-50"
                                  >
                                    {busyId === row.id ? "…" : "Verify & Enroll"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === row.id}
                                    onClick={() => void handleReviewUpi(row.id, "reject")}
                                    className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : row.receiptHref ? (
                                <a
                                  className="text-indigo-700 underline"
                                  href={row.receiptHref}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {row.receiptNumber}
                                </a>
                              ) : (
                                <span className="text-xs font-semibold text-slate-600">
                                  {row.receiptNumber || "—"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!unifiedRows.length && <p className="p-5 text-slate-500">No matching records yet.</p>}
                  </div>
                </section>
                <p className="mt-4 text-xs text-slate-500">
                  Static UPI QR payments require a quick bank/GPay check before clicking Verify &amp; Enroll. Walk-in payments record and enroll immediately.
                </p>
                {view === "overview" && (
                  <div className="mt-6 space-y-6">
                    <ErpFinancePanel />
                    <ClickAnalyticsPanel />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
