"use client";

import * as React from "react";
import { Calendar, CheckCircle2, Clock, Printer, Plus, RefreshCw, Users, Wallet } from "lucide-react";
import { PayrollCalendar } from "@/components/admin/payroll-calendar";

type PayModel = "monthly" | "hourly" | "per_lecture" | "daily" | "per_task";
type StaffType = "full_time" | "casual" | "part_time" | "admin_staff";

interface StaffRow {
  id: string;
  profileId: string | null;
  name: string;
  email: string;
  role: string;
  staffCode: string;
  staffType: StaffType;
  payModel: PayModel;
  rateInr: number;
  tdsPercent: number;
  upiId: string;
  annualPaidLeaveQuota: number;
  paidLeaveUsed: number;
  autoSignInHours: number;
  autoClassesCount: number;
  autoSignInDays: number;
}

interface PayrollRun {
  id: string;
  voucherNumber: string;
  staffId: string;
  staffName: string;
  staffCode: string;
  staffType: string;
  cycle: string;
  periodLabel: string;
  payModel: string;
  rateInr: number;
  approvedUnits: number;
  grossInr: number;
  lopDeductionInr?: number;
  paidLeaveDays?: number;
  unpaidAbsentDays?: number;
  workingDaysInMonth?: number;
  taskNote?: string;
  tdsInr: number;
  bonusInr: number;
  netInr: number;
  paymentMode: string;
  utrReference: string;
  upiId: string;
  status: string;
  createdAt: string;
}

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

export function PayrollErpPanel() {
  const [cycle, setCycle] = React.useState<"daily" | "weekly" | "custom" | "monthly">("weekly");
  const [panelTab, setPanelTab] = React.useState<"calculator" | "calendar">("calculator");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [windowInfo, setWindowInfo] = React.useState<{ startDate: string; endDate: string } | null>(null);
  const [staff, setStaff] = React.useState<StaffRow[]>([]);
  const [runs, setRuns] = React.useState<PayrollRun[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");

  // Editable draft overrides per staff row
  const [unitsDraft, setUnitsDraft] = React.useState<Record<string, string>>({});
  const [workingDaysDraft, setWorkingDaysDraft] = React.useState<Record<string, string>>({});
  const [paidLeaveDraft, setPaidLeaveDraft] = React.useState<Record<string, string>>({});
  const [unpaidAbsentDraft, setUnpaidAbsentDraft] = React.useState<Record<string, string>>({});
  const [taskNoteDraft, setTaskNoteDraft] = React.useState<Record<string, string>>({});
  const [bonusDraft, setBonusDraft] = React.useState<Record<string, string>>({});
  const [utrDraft, setUtrDraft] = React.useState<Record<string, string>>({});
  const [modeDraft, setModeDraft] = React.useState<Record<string, "upi" | "bank" | "cash">>({});

  // Inline Rate Editor Modal
  const [editingStaff, setEditingStaff] = React.useState<StaffRow | null>(null);

  // Add Casual / Part-Time Faculty Form
  const [showAddStaff, setShowAddStaff] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newRole, setNewRole] = React.useState("instructor");
  const [newType, setNewType] = React.useState<StaffType>("casual");
  const [newModel, setNewModel] = React.useState<PayModel>("hourly");
  const [newRate, setNewRate] = React.useState("1200");
  const [newTds, setNewTds] = React.useState("10");
  const [newUpi, setNewUpi] = React.useState("");

  // Printable Payslip Modal
  const [slipRun, setSlipRun] = React.useState<PayrollRun | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const qs = new URLSearchParams({ cycle });
      if (cycle === "custom" && fromDate) qs.set("from", fromDate);
      if (cycle === "custom" && toDate) qs.set("to", toDate);
      const r = await fetch(`/api/admin/payroll?${qs.toString()}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to load payroll ERP");

      setWindowInfo(j.window || null);
      const loadedStaff: StaffRow[] = j.staff || [];
      setStaff(loadedStaff);
      setRuns(j.runs || []);

      const nextUnits: Record<string, string> = {};
      const nextWorkingDays: Record<string, string> = {};
      const nextPaidLeaves: Record<string, string> = {};
      const nextUnpaidLop: Record<string, string> = {};

      // Pull calendar shifts for this pay window so Calendar & Payroll Engine stay 2-way synced
      const calMap = new Map<string, { workUnits: number; paidLeaves: number; unpaidLop: number }>();
      if (j.window?.startDate && j.window?.endDate) {
        const cr = await fetch(
          `/api/admin/payroll/calendar?from=${j.window.startDate}&to=${j.window.endDate}`,
          { cache: "no-store" }
        ).catch(() => null);
        if (cr?.ok) {
          const cj = await cr.json();
          for (const sh of cj.shifts || []) {
            const agg = calMap.get(sh.staffId) || { workUnits: 0, paidLeaves: 0, unpaidLop: 0 };
            if (sh.workType === "paid_leave") agg.paidLeaves += 1;
            else if (sh.workType === "unpaid_lop") agg.unpaidLop += 1;
            else agg.workUnits += Number(sh.units || 0);
            calMap.set(sh.staffId, agg);
          }
        }
      }

      for (const s of loadedStaff) {
        const cal = calMap.get(s.id);
        if (cal && cal.workUnits > 0 && s.payModel !== "monthly") {
          nextUnits[s.id] = String(Number(cal.workUnits.toFixed(2)));
        } else if (s.payModel === "hourly") {
          nextUnits[s.id] = String(s.autoSignInHours || 0);
        } else if (s.payModel === "per_lecture") {
          nextUnits[s.id] = String(s.autoClassesCount || 0);
        } else if (s.payModel === "daily") {
          nextUnits[s.id] = String(s.autoSignInDays || 1);
        } else if (s.payModel === "per_task") {
          nextUnits[s.id] = "1";
        } else {
          nextUnits[s.id] = "1";
        }
        nextWorkingDays[s.id] = "26";
        if (cal?.paidLeaves) nextPaidLeaves[s.id] = String(cal.paidLeaves);
        if (cal?.unpaidLop) nextUnpaidLop[s.id] = String(cal.unpaidLop);
      }
      setUnitsDraft(nextUnits);
      setWorkingDaysDraft((prev) => ({ ...nextWorkingDays, ...prev }));
      if (Object.keys(nextPaidLeaves).length) setPaidLeaveDraft((prev) => ({ ...prev, ...nextPaidLeaves }));
      if (Object.keys(nextUnpaidLop).length) setUnpaidAbsentDraft((prev) => ({ ...prev, ...nextUnpaidLop }));
    } catch (e: any) {
      setErr(e?.message || "Unable to load payroll data");
    } finally {
      setLoading(false);
    }
  }, [cycle, fromDate, toDate]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function calcRow(s: StaffRow) {
    const units = Math.max(0, Number(unitsDraft[s.id] ?? 0));
    const bonus = Math.max(0, Number(bonusDraft[s.id] ?? 0));
    const workingDays = Math.max(1, Number(workingDaysDraft[s.id] ?? 26));
    const paidLeaveDays = Math.max(0, Number(paidLeaveDraft[s.id] ?? 0));
    const unpaidAbsentDays = Math.max(0, Number(unpaidAbsentDraft[s.id] ?? 0));
    const taskNote = taskNoteDraft[s.id] || "";

    const rawBase = units * s.rateInr;
    const lopDeduction =
      s.payModel === "monthly" && unpaidAbsentDays > 0
        ? Number(((s.rateInr / workingDays) * unpaidAbsentDays).toFixed(2))
        : 0;

    const gross = Math.max(0, Number((rawBase - lopDeduction + bonus).toFixed(2)));
    const tds = Number(((gross * s.tdsPercent) / 100).toFixed(2));
    const net = Math.max(0, Number((gross - tds).toFixed(2)));
    return { units, bonus, workingDays, paidLeaveDays, unpaidAbsentDays, lopDeduction, taskNote, gross, tds, net };
  }

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("add-staff");
    setMsg("");
    setErr("");
    try {
      const r = await fetch("/api/admin/payroll", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "save_staff_rate",
          name: newName,
          email: newEmail,
          role: newRole,
          staffType: newType,
          payModel: newModel,
          rateInr: Number(newRate || 0),
          tdsPercent: Number(newTds || 0),
          upiId: newUpi,
          isCustomOnly: true,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to save staff member");
      setNewName("");
      setNewEmail("");
      setNewUpi("");
      setShowAddStaff(false);
      setMsg("Staff / casual faculty member added to Payroll ERP.");
      await load();
    } catch (e: any) {
      setErr(e?.message || "Unable to save staff member");
    } finally {
      setBusyId("");
    }
  }

  async function handleUpdateRate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    setBusyId(editingStaff.id);
    setMsg("");
    setErr("");
    try {
      const r = await fetch("/api/admin/payroll", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "save_staff_rate",
          staffId: editingStaff.id,
          name: editingStaff.name,
          email: editingStaff.email,
          role: editingStaff.role,
          staffCode: editingStaff.staffCode,
          staffType: editingStaff.staffType,
          payModel: editingStaff.payModel,
          rateInr: editingStaff.rateInr,
          tdsPercent: editingStaff.tdsPercent,
          upiId: editingStaff.upiId,
          annualPaidLeaveQuota: editingStaff.annualPaidLeaveQuota,
          paidLeaveUsed: editingStaff.paidLeaveUsed,
          isCustomOnly: editingStaff.profileId === null,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed to update rate");
      setEditingStaff(null);
      setMsg(`Updated pay configuration for ${editingStaff.name}.`);
      await load();
    } catch (e: any) {
      setErr(e?.message || "Failed to update rate");
    } finally {
      setBusyId("");
    }
  }

  async function handleRecordPayout(s: StaffRow, status: "paid" | "pending") {
    const calc = calcRow(s);
    if (calc.net <= 0) {
      setErr(`Enter approved hours/units for ${s.name} before calculating payout.`);
      return;
    }
    setBusyId(s.id);
    setMsg("");
    setErr("");
    try {
      const periodLabel = windowInfo ? `${windowInfo.startDate} to ${windowInfo.endDate}` : cycle;
      const r = await fetch("/api/admin/payroll", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "record_payout",
          staffId: s.id,
          staffName: s.name,
          staffCode: s.staffCode,
          staffType: s.staffType,
          cycle,
          periodLabel,
          payModel: s.payModel,
          rateInr: s.rateInr,
          approvedUnits: calc.units,
          grossInr: calc.gross,
          lopDeductionInr: calc.lopDeduction,
          paidLeaveDays: calc.paidLeaveDays,
          unpaidAbsentDays: calc.unpaidAbsentDays,
          workingDaysInMonth: calc.workingDays,
          taskNote: calc.taskNote,
          tdsInr: calc.tds,
          bonusInr: calc.bonus,
          netInr: calc.net,
          paymentMode: modeDraft[s.id] || "upi",
          utrReference: utrDraft[s.id] || "",
          upiId: s.upiId,
          status,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to record payout");
      setMsg(
        `${j.voucherNumber}: Recorded ${inr(calc.net)} (${status.toUpperCase()}) for ${s.name}${
          status === "paid" ? " & synced to ERP Expense Ledger." : "."
        }`
      );
      await load();
    } catch (e: any) {
      setErr(e?.message || "Unable to record payout");
    } finally {
      setBusyId("");
    }
  }

  const totalCalculatedNet = staff.reduce((sum, s) => sum + calcRow(s).net, 0);
  const casualCost = staff
    .filter((s) => s.staffType === "casual" || s.staffType === "part_time")
    .reduce((sum, s) => sum + calcRow(s).net, 0);
  const totalAutoHours = staff.reduce((sum, s) => sum + s.autoSignInHours, 0);
  const totalPaidRuns = runs.filter((r) => r.status === "paid").reduce((sum, r) => sum + r.netInr, 0);

  return (
    <div className="space-y-6">
      {/* Switcher: Payroll Calculator vs Google Calendar Attendance & Holidays */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setPanelTab("calculator")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-black transition ${
              panelTab === "calculator" ? "bg-[#14256f] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Wallet className="h-3.5 w-3.5" /> Payroll Calculator &amp; Payouts
          </button>
          <button
            type="button"
            onClick={() => setPanelTab("calendar")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-black transition ${
              panelTab === "calendar" ? "bg-[#14256f] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" /> Calendar View &amp; Manipur Holidays
          </button>
        </div>
        <span className="text-xs font-semibold text-slate-500">
          {panelTab === "calendar"
            ? "Click any date to see who worked, assign hours, or mark Bandh / State Holidays."
            : "Calendar-logged hours & leaves sync automatically into this pay cycle."}
        </span>
      </div>

      {panelTab === "calendar" ? (
        <PayrollCalendar staff={staff} onCalendarChanged={() => void load()} />
      ) : (
        <>
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-400">
            <span>Current Cycle Payable</span>
            <Wallet className="h-4 w-4 text-[#14256f]" />
          </div>
          <div className="mt-2 text-2xl font-black text-[#14256f]">{inr(totalCalculatedNet)}</div>
          <div className="mt-1 text-xs text-slate-500">
            {staff.length} staff &amp; faculty · {cycle.toUpperCase()}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-emerald-700">
            <span>Casual &amp; Part-Time Pay</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-900">{inr(casualCost)}</div>
          <div className="mt-1 text-xs text-emerald-700">Hourly / Per-Lecture / Daily</div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-blue-700">
            <span>Auto Sign-In Hours</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-blue-950">{totalAutoHours.toFixed(1)} hrs</div>
          <div className="mt-1 text-xs text-blue-700">
            {windowInfo ? `${windowInfo.startDate} → ${windowInfo.endDate}` : "Selected window"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-400">
            <span>Disbursed to Date</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{inr(totalPaidRuns)}</div>
          <div className="mt-1 text-xs text-slate-500">{runs.length} payroll vouchers logged</div>
        </div>
      </div>

      {/* Cycle Filter + Actions Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-[#14256f]">Staff &amp; Casual Teacher Payroll Engine</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Hybrid tracking: pulls live portal Sign-In Hours &amp; Classes Taught, with editable Approved Units before payout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(["daily", "weekly", "custom", "monthly"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                    cycle === c ? "bg-[#14256f] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {c === "daily" ? "Daily (EOD)" : c === "custom" ? "Custom Days" : c}
                </button>
              ))}
            </div>

            {cycle === "custom" && (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>

            <button
              type="button"
              onClick={() => setShowAddStaff((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14256f] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1e3594]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Casual / Staff
            </button>
          </div>
        </div>

        {msg && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">
            {err}
          </div>
        )}

        {/* Add Casual / Staff Form */}
        {showAddStaff && (
          <form onSubmit={handleAddStaff} className="mt-4 grid gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 md:grid-cols-4">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Faculty / Staff Full Name *"
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email (optional)"
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as StaffType)}
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="casual">Casual / Visiting Faculty</option>
              <option value="part_time">Part-Time Teacher</option>
              <option value="full_time">Full-Time Faculty</option>
              <option value="admin_staff">Admin / Office Staff</option>
            </select>
            <select
              value={newModel}
              onChange={(e) => setNewModel(e.target.value as PayModel)}
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="hourly">Hourly Rate (₹/hr)</option>
              <option value="per_lecture">Per Lecture (₹/class)</option>
              <option value="per_task">Per Task / Deliverable (₹/task)</option>
              <option value="daily">Daily Stipend (₹/day)</option>
              <option value="monthly">Monthly Fixed (₹/month)</option>
            </select>
            <input
              type="number"
              min="0"
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              placeholder="Rate (₹)"
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            />
            <input
              type="number"
              min="0"
              max="30"
              value={newTds}
              onChange={(e) => setNewTds(e.target.value)}
              placeholder="TDS % (e.g. 10)"
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            />
            <input
              value={newUpi}
              onChange={(e) => setNewUpi(e.target.value)}
              placeholder="Staff UPI ID (for payout)"
              className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
            />
            <button
              type="submit"
              disabled={busyId === "add-staff"}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800"
            >
              {busyId === "add-staff" ? "Saving…" : "Save Faculty / Staff"}
            </button>
          </form>
        )}

        {/* Staff Payroll Table */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] uppercase tracking-wider text-slate-400">
                <th className="pb-3">Staff &amp; Role</th>
                <th className="pb-3">Pay Rate</th>
                <th className="pb-3">Auto Sign-In / Classes</th>
                <th className="pb-3">Approved Units</th>
                <th className="pb-3">Bonus (₹)</th>
                <th className="pb-3">Gross / TDS / Net</th>
                <th className="pb-3">Mode &amp; UTR Ref</th>
                <th className="pb-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((s) => {
                const calc = calcRow(s);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-3">
                      <div className="font-bold text-slate-900">{s.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          {s.staffCode}
                        </span>
                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                          {s.staffType.replace("_", " ")}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 pr-3">
                      <div className="font-bold text-slate-900">
                        {inr(s.rateInr)}
                        <span className="text-slate-400 font-normal">
                          /{s.payModel === "hourly" ? "hr" : s.payModel === "per_lecture" ? "class" : s.payModel === "per_task" ? "task" : s.payModel === "daily" ? "day" : "mo"}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        TDS: {s.tdsPercent}%
                        {s.payModel === "monthly" && (
                          <span> · CL/SL Left: {Math.max(0, s.annualPaidLeaveQuota - s.paidLeaveUsed)}/{s.annualPaidLeaveQuota}d</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingStaff({ ...s })}
                        className="mt-0.5 text-[10px] font-bold text-indigo-600 hover:underline"
                      >
                        Edit Rate / UPI
                      </button>
                    </td>

                    <td className="py-3 pr-3">
                      <div className="inline-flex flex-col gap-1">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                          Sign-In: {s.autoSignInHours} hrs ({s.autoSignInDays}d)
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          Live Classes: {s.autoClassesCount}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 pr-3">
                      <div className="flex flex-col gap-1">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          title={s.payModel === "monthly" ? "Months (e.g. 1)" : "Approved Units"}
                          value={unitsDraft[s.id] ?? "0"}
                          onChange={(e) => setUnitsDraft((prev) => ({ ...prev, [s.id]: e.target.value }))}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 font-bold text-slate-900"
                        />
                        {s.payModel === "monthly" && (
                          <div className="grid grid-cols-3 gap-1 text-[10px]">
                            <label title="Working Days in Month">
                              <span className="block text-slate-400">Days</span>
                              <input
                                type="number"
                                min="1"
                                max="31"
                                value={workingDaysDraft[s.id] ?? "26"}
                                onChange={(e) => setWorkingDaysDraft((p) => ({ ...p, [s.id]: e.target.value }))}
                                className="w-12 rounded border px-1 py-0.5"
                              />
                            </label>
                            <label title="Paid Leave / CL / SL / Holiday (No deduction)">
                              <span className="block text-emerald-700">Paid L</span>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={paidLeaveDraft[s.id] ?? "0"}
                                onChange={(e) => setPaidLeaveDraft((p) => ({ ...p, [s.id]: e.target.value }))}
                                className="w-12 rounded border border-emerald-300 px-1 py-0.5"
                              />
                            </label>
                            <label title="Unpaid Absent Days (Loss of Pay deduction)">
                              <span className="block text-rose-600">LOP</span>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={unpaidAbsentDraft[s.id] ?? "0"}
                                onChange={(e) => setUnpaidAbsentDraft((p) => ({ ...p, [s.id]: e.target.value }))}
                                className="w-12 rounded border border-rose-300 px-1 py-0.5"
                              />
                            </label>
                          </div>
                        )}
                        {s.payModel === "per_task" && (
                          <input
                            placeholder="Task note (e.g. 50 Mains copies)"
                            value={taskNoteDraft[s.id] || ""}
                            onChange={(e) => setTaskNoteDraft((p) => ({ ...p, [s.id]: e.target.value }))}
                            className="w-36 rounded border px-2 py-0.5 text-[10px]"
                          />
                        )}
                      </div>
                    </td>

                    <td className="py-3 pr-3">
                      <input
                        type="number"
                        min="0"
                        value={bonusDraft[s.id] ?? "0"}
                        onChange={(e) => setBonusDraft((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold text-slate-900"
                      />
                    </td>

                    <td className="py-3 pr-3">
                      <div className="text-[11px] text-slate-500">
                        Gross: {inr(calc.gross)} · TDS: -{inr(calc.tds)}
                      </div>
                      {calc.lopDeduction > 0 && (
                        <div className="text-[10px] font-bold text-rose-600">
                          LOP ({calc.unpaidAbsentDays}d): -{inr(calc.lopDeduction)}
                        </div>
                      )}
                      <div className="text-sm font-black text-emerald-700">Net: {inr(calc.net)}</div>
                    </td>

                    <td className="py-3 pr-3">
                      <div className="flex flex-col gap-1">
                        <select
                          value={modeDraft[s.id] || "upi"}
                          onChange={(e) =>
                            setModeDraft((prev) => ({ ...prev, [s.id]: e.target.value as "upi" | "bank" | "cash" }))
                          }
                          className="rounded-lg border px-2 py-1 text-[11px] font-semibold"
                        >
                          <option value="upi">UPI {s.upiId ? `(${s.upiId})` : ""}</option>
                          <option value="bank">Bank NEFT/IMPS</option>
                          <option value="cash">Office Cash</option>
                        </select>
                        <input
                          placeholder="UTR / Ref (optional)"
                          value={utrDraft[s.id] || ""}
                          onChange={(e) => setUtrDraft((prev) => ({ ...prev, [s.id]: e.target.value }))}
                          className="w-32 rounded-lg border px-2 py-1 text-[11px]"
                        />
                      </div>
                    </td>

                    <td className="py-3 text-right">
                      <div className="inline-flex flex-col gap-1">
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => void handleRecordPayout(s, "paid")}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {busyId === s.id ? "Saving…" : "Pay & Sync ERP"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => void handleRecordPayout(s, "pending")}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Save Draft Voucher
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!loading && staff.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No staff or casual faculty records found yet. Click &quot;+ Add Casual / Staff&quot; to begin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payout Vouchers & Payslip History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-black text-[#14256f]">Payroll Vouchers &amp; Payslips History</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Every paid voucher automatically syncs to the main ERP Expense Ledger under &quot;Payroll&quot;.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] uppercase text-slate-400">
                <th className="pb-2">Voucher</th>
                <th className="pb-2">Staff</th>
                <th className="pb-2">Period</th>
                <th className="pb-2">Units × Rate</th>
                <th className="pb-2">Net Paid</th>
                <th className="pb-2">Status</th>
                <th className="pb-2 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.map((run) => (
                <tr key={run.id}>
                  <td className="py-3 font-mono font-bold text-slate-800">{run.voucherNumber}</td>
                  <td className="py-3 font-semibold">{run.staffName}</td>
                  <td className="py-3 text-slate-500">
                    {run.periodLabel} ({run.cycle})
                  </td>
                  <td className="py-3">
                    {run.approvedUnits} × {inr(run.rateInr)}
                  </td>
                  <td className="py-3 font-black text-emerald-700">{inr(run.netInr)}</td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        run.status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSlipRun(run)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#14256f] hover:bg-slate-50"
                    >
                      <Printer className="h-3 w-3" /> View / Print Slip
                    </button>
                  </td>
                </tr>
              ))}
              {runs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No payroll vouchers recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit Rate Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4">
          <form onSubmit={handleUpdateRate} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3">
            <h4 className="text-lg font-black text-[#14256f]">Edit Pay Rate · {editingStaff.name}</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-bold text-slate-600">Staff Type</span>
                <select
                  value={editingStaff.staffType}
                  onChange={(e) => setEditingStaff({ ...editingStaff, staffType: e.target.value as StaffType })}
                  className="mt-1 w-full rounded-lg border p-2"
                >
                  <option value="casual">Casual / Visiting</option>
                  <option value="part_time">Part-Time</option>
                  <option value="full_time">Full-Time</option>
                  <option value="admin_staff">Admin Staff</option>
                </select>
              </label>
              <label className="block">
                <span className="font-bold text-slate-600">Pay Model</span>
                <select
                  value={editingStaff.payModel}
                  onChange={(e) => setEditingStaff({ ...editingStaff, payModel: e.target.value as PayModel })}
                  className="mt-1 w-full rounded-lg border p-2"
                >
                  <option value="hourly">Hourly (₹/hr)</option>
                  <option value="per_lecture">Per Lecture</option>
                  <option value="per_task">Per Task (₹/task)</option>
                  <option value="daily">Daily Stipend</option>
                  <option value="monthly">Monthly Fixed</option>
                </select>
              </label>
              <label className="block">
                <span className="font-bold text-slate-600">Rate (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={editingStaff.rateInr}
                  onChange={(e) => setEditingStaff({ ...editingStaff, rateInr: Number(e.target.value || 0) })}
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-slate-600">TDS (%)</span>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={editingStaff.tdsPercent}
                  onChange={(e) => setEditingStaff({ ...editingStaff, tdsPercent: Number(e.target.value || 0) })}
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-slate-600">Annual Paid Leave Quota (CL+SL)</span>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={editingStaff.annualPaidLeaveQuota}
                  onChange={(e) => setEditingStaff({ ...editingStaff, annualPaidLeaveQuota: Number(e.target.value || 0) })}
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-slate-600">Paid Leave Used This Year</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={editingStaff.paidLeaveUsed}
                  onChange={(e) => setEditingStaff({ ...editingStaff, paidLeaveUsed: Number(e.target.value || 0) })}
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-bold text-slate-600">Staff UPI ID</span>
              <input
                value={editingStaff.upiId}
                onChange={(e) => setEditingStaff({ ...editingStaff, upiId: e.target.value })}
                placeholder="teacher@okaxis"
                className="mt-1 w-full rounded-lg border p-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg border px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === editingStaff.id}
                className="rounded-lg bg-[#14256f] px-4 py-2 text-xs font-bold text-white"
              >
                Save Rate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {slipRun && (
        <div className="fixed inset-0 z-[150] grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b pb-4">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-indigo-700">Ibemhal IAS · Salary / Honorarium Slip</div>
                <h4 className="mt-1 text-xl font-black text-slate-900">{slipRun.staffName}</h4>
                <div className="text-xs text-slate-500">
                  Voucher: {slipRun.voucherNumber} · Cycle: {slipRun.periodLabel}
                </div>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black uppercase text-emerald-800">
                {slipRun.status}
              </span>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span>Pay Model &amp; Approved Units:</span><b>{slipRun.approvedUnits} ({slipRun.payModel}) @ {inr(slipRun.rateInr)}</b></div>
              {slipRun.taskNote && (
                <div className="flex justify-between text-xs text-slate-600"><span>Task / Deliverable Note:</span><b>{slipRun.taskNote}</b></div>
              )}
              {slipRun.payModel === "monthly" && (
                <>
                  <div className="flex justify-between text-xs text-slate-600"><span>Paid Leave / Holiday Days Used:</span><b>{slipRun.paidLeaveDays || 0} day(s) (No deduction)</b></div>
                  <div className="flex justify-between text-xs text-rose-700"><span>Unpaid Absent Days (LOP · {slipRun.workingDaysInMonth || 26}d base):</span><b>{slipRun.unpaidAbsentDays || 0} day(s) (-{inr(slipRun.lopDeductionInr || 0)})</b></div>
                </>
              )}
              <div className="flex justify-between"><span>Gross Amount (after LOP):</span><b>{inr(slipRun.grossInr)}</b></div>
              <div className="flex justify-between"><span>Bonus / Allowance:</span><b>{inr(slipRun.bonusInr)}</b></div>
              <div className="flex justify-between text-rose-700"><span>TDS / Deductions:</span><b>-{inr(slipRun.tdsInr)}</b></div>
              <div className="flex justify-between border-t pt-2 text-base font-black text-[#14256f]">
                <span>Net Payable:</span>
                <span>{inr(slipRun.netInr)}</span>
              </div>
              <div className="pt-2 text-xs text-slate-500">
                Mode: {slipRun.paymentMode.toUpperCase()} {slipRun.utrReference ? `· Ref/UTR: ${slipRun.utrReference}` : ""}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 print:hidden">
              <button type="button" onClick={() => window.print()} className="rounded-lg bg-[#14256f] px-4 py-2 text-xs font-bold text-white">
                Print / Save PDF
              </button>
              <button type="button" onClick={() => setSlipRun(null)} className="rounded-lg border px-4 py-2 text-xs font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
