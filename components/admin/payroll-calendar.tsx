"use client";

import * as React from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Plus,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import type { PublicHoliday } from "@/lib/payroll/holidays";

export interface CalendarStaffOption {
  id: string;
  name: string;
  role: string;
  staffCode: string;
  staffType: string;
  payModel: string;
  rateInr: number;
}

export interface CalendarShiftItem {
  id: string;
  date: string;
  staffId: string;
  staffName: string;
  staffRole: string;
  staffType: string;
  payModel: string;
  rateInr: number;
  startTime: string;
  endTime: string;
  units: number;
  workType: string;
  estimatedPayInr: number;
  note: string;
}

type CalendarViewMode = "month" | "week" | "workweek" | "weekend" | "list" | "year";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function diffHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(eh)) return 1;
  const mins = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
  return mins > 0 ? Number((mins / 60).toFixed(2)) : 1;
}

export function PayrollCalendar({
  staff,
  onCalendarChanged,
}: {
  staff: CalendarStaffOption[];
  onCalendarChanged?: () => void;
}) {
  const todayStr = React.useMemo(
    () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
    []
  );
  const [cursorDate, setCursorDate] = React.useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = React.useState<string>(todayStr);
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>("month");
  const [staffFilter, setStaffFilter] = React.useState<string>("all");

  const [shifts, setShifts] = React.useState<CalendarShiftItem[]>([]);
  const [holidays, setHolidays] = React.useState<PublicHoliday[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");

  // Assign Staff Form
  const [assignStaffId, setAssignStaffId] = React.useState<string>("");
  const [startTime, setStartTime] = React.useState("10:00");
  const [endTime, setEndTime] = React.useState("12:00");
  const [units, setUnits] = React.useState("2");
  const [workType, setWorkType] = React.useState("regular_class");
  const [shiftNote, setShiftNote] = React.useState("");

  // Mark Holiday / Bandh Form
  const [showHolidayForm, setShowHolidayForm] = React.useState(false);
  const [holidayTitle, setHolidayTitle] = React.useState("");
  const [holidayCategory, setHolidayCategory] = React.useState<"bandh" | "manipur_holiday" | "institute_off">("bandh");
  const [paidDayOff, setPaidDayOff] = React.useState(true);

  React.useEffect(() => {
    if (!assignStaffId && staff.length > 0) {
      setAssignStaffId(staff[0].id);
    }
  }, [staff, assignStaffId]);

  const activeYear = cursorDate.getFullYear();
  const activeMonth = cursorDate.getMonth();

  const loadCalendar = React.useCallback(async () => {
    setLoading(true);
    try {
      const from = viewMode === "year"
        ? `${activeYear}-01-01`
        : `${activeYear}-${String(activeMonth + 1).padStart(2, "0")}-01`;
      const lastDay = new Date(activeYear, activeMonth + 1, 0).getDate();
      const to = viewMode === "year"
        ? `${activeYear}-12-31`
        : `${activeYear}-${String(activeMonth + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

      const qs = new URLSearchParams({ from, to });
      if (staffFilter !== "all") qs.set("staffId", staffFilter);

      const r = await fetch(`/api/admin/payroll/calendar?${qs.toString()}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to load calendar");
      setShifts(j.shifts || []);
      setHolidays(j.holidays || []);
    } catch (e: any) {
      setErr(e?.message || "Unable to load calendar");
    } finally {
      setLoading(false);
    }
  }, [activeYear, activeMonth, viewMode, staffFilter]);

  React.useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const shiftsByDate = React.useMemo(() => {
    const map = new Map<string, CalendarShiftItem[]>();
    for (const s of shifts) {
      const arr = map.get(s.date) || [];
      arr.push(s);
      map.set(s.date, arr);
    }
    return map;
  }, [shifts]);

  const holidaysByDate = React.useMemo(() => {
    const map = new Map<string, PublicHoliday[]>();
    for (const h of holidays) {
      const arr = map.get(h.date) || [];
      arr.push(h);
      map.set(h.date, arr);
    }
    return map;
  }, [holidays]);

  function shiftMonth(delta: number) {
    setCursorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  async function handleAssignShift(e: React.FormEvent) {
    e.preventDefault();
    const chosen = staff.find((s) => s.id === assignStaffId);
    if (!chosen) return setErr("Select a staff member first.");

    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await fetch("/api/admin/payroll/calendar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "assign_shift",
          date: selectedDate,
          staffId: chosen.id,
          staffName: chosen.name,
          staffRole: chosen.role,
          staffType: chosen.staffType,
          payModel: chosen.payModel,
          rateInr: chosen.rateInr,
          startTime,
          endTime,
          units: Number(units || 0),
          workType,
          note: shiftNote,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to assign shift");
      setShiftNote("");
      setMsg(`Assigned ${chosen.name} on ${selectedDate} & synced to Payroll Engine.`);
      await loadCalendar();
      onCalendarChanged?.();
    } catch (e: any) {
      setErr(e?.message || "Unable to assign shift");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteShift(id: string) {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/admin/payroll/calendar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete_shift", id }),
      });
      if (!r.ok) throw new Error("Unable to remove shift");
      await loadCalendar();
      onCalendarChanged?.();
    } catch (e: any) {
      setErr(e?.message || "Unable to remove shift");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveHoliday(e: React.FormEvent) {
    e.preventDefault();
    if (!holidayTitle.trim()) return;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await fetch("/api/admin/payroll/calendar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "save_holiday",
          date: selectedDate,
          title: holidayTitle.trim(),
          category: holidayCategory,
          paidDayOff,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Unable to mark holiday");
      setHolidayTitle("");
      setShowHolidayForm(false);
      setMsg(`Marked ${selectedDate} as "${holidayTitle.trim()}".`);
      await loadCalendar();
    } catch (e: any) {
      setErr(e?.message || "Unable to mark holiday");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteHoliday(id: string) {
    setBusy(true);
    try {
      await fetch("/api/admin/payroll/calendar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete_holiday", id }),
      });
      await loadCalendar();
    } finally {
      setBusy(false);
    }
  }

  // Dashboard Stats
  const todayShifts = shiftsByDate.get(todayStr) || [];
  const uniqueStaffToday = new Set(todayShifts.filter((s) => s.workType !== "unpaid_lop").map((s) => s.staffId)).size;
  const totalHoursMonth = shifts
    .filter((s) => s.payModel === "hourly" || s.workType === "office_duty" || s.workType === "regular_class")
    .reduce((sum, s) => sum + Number(s.units || 0), 0);
  const accruedPayroll = shifts.reduce((sum, s) => sum + Number(s.estimatedPayInr || 0), 0);
  const holidayCount = holidays.length;

  // Month Grid Cells
  const firstOfMonth = new Date(activeYear, activeMonth, 1);
  const startDow = firstOfMonth.getDay();
  const daysInMonth = new Date(activeYear, activeMonth + 1, 0).getDate();
  const monthCells: (Date | null)[] = [];
  for (let i = 0; i < startDow; i++) monthCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) monthCells.push(new Date(activeYear, activeMonth, d));
  while (monthCells.length % 7 !== 0) monthCells.push(null);

  // Week / Workweek / Weekend Dates centered on selectedDate
  const selObj = new Date(`${selectedDate}T00:00:00`);
  const weekStart = new Date(selObj);
  weekStart.setDate(selObj.getDate() - selObj.getDay());
  const weekDaysAll = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });
  const visibleWeekDays =
    viewMode === "workweek"
      ? weekDaysAll.slice(1, 7) // Mon-Sat
      : viewMode === "weekend"
        ? [weekDaysAll[0], weekDaysAll[6]] // Sun & Sat
        : weekDaysAll;

  const selectedShifts = shiftsByDate.get(selectedDate) || [];
  const selectedHolidays = holidaysByDate.get(selectedDate) || [];
  const selectedDayPay = selectedShifts.reduce((sum, s) => sum + s.estimatedPayInr, 0);

  return (
    <div className="space-y-5">
      {/* Calendar Dashboard KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-400">
            <span>Staff Present Today</span>
            <Users className="h-4 w-4 text-[#14256f]" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-[#14256f]">{uniqueStaffToday}</div>
          <div className="text-[11px] text-slate-500">{todayShifts.length} shifts logged today</div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-black uppercase text-blue-700">
            <span>Units / Hours Logged</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-blue-950">{totalHoursMonth.toFixed(1)}</div>
          <div className="text-[11px] text-blue-700">{MONTHS[activeMonth]} {activeYear}</div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-black uppercase text-emerald-700">
            <span>Calendar Accrued Pay</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-emerald-950">{inr(accruedPayroll)}</div>
          <div className="text-[11px] text-emerald-700">Auto-synced to Payroll Engine</div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-black uppercase text-amber-800">
            <span>Holidays &amp; Bandh Days</span>
            <Flag className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-amber-950">{holidayCount}</div>
          <div className="text-[11px] text-amber-800">India + Manipur + Custom Offs</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
          >
            <option value="all">All Staff &amp; Faculty ({staff.length})</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.staffCode})
              </option>
            ))}
          </select>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button type="button" onClick={() => shiftMonth(-1)} className="rounded-lg p-1.5 hover:bg-white">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCursorDate(now);
                setSelectedDate(todayStr);
              }}
              className="px-2.5 py-1 text-xs font-bold text-[#14256f] hover:underline"
            >
              Today
            </button>
            <button type="button" onClick={() => shiftMonth(1)} className="rounded-lg p-1.5 hover:bg-white">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <select
            value={activeMonth}
            onChange={(e) => setCursorDate(new Date(activeYear, Number(e.target.value), 1))}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold"
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i}>{m}</option>
            ))}
          </select>

          <select
            value={activeYear}
            onChange={(e) => setCursorDate(new Date(Number(e.target.value), activeMonth, 1))}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                ["month", "Month"],
                ["week", "Week"],
                ["workweek", "Workweek"],
                ["weekend", "Weekend"],
                ["list", "List"],
                ["year", "Year"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setViewMode(k)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  viewMode === k ? "bg-[#14256f] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowHolidayForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            <Flag className="h-3.5 w-3.5" /> Mark Holiday / Bandh
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">{msg}</div>}
      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">{err}</div>}

      {/* Main Split: Calendar View (Left) + Selected Date Panel (Right) */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* LEFT: Calendar Views */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm overflow-x-auto">
          {viewMode === "month" && (
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 border-b pb-2 text-center text-[11px] font-black uppercase text-slate-400">
                {WEEKDAYS.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 border-b border-l border-r border-slate-100">
                {monthCells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} className="min-h-[104px] bg-slate-50/50" />;
                  const ymd = toYmd(cell);
                  const dayShifts = shiftsByDate.get(ymd) || [];
                  const dayHolidays = holidaysByDate.get(ymd) || [];
                  const isSelected = ymd === selectedDate;
                  const isToday = ymd === todayStr;

                  return (
                    <button
                      key={ymd}
                      type="button"
                      onClick={() => setSelectedDate(ymd)}
                      className={`min-h-[104px] p-1.5 text-left align-top flex flex-col gap-1 transition hover:bg-indigo-50/40 ${
                        isSelected ? "ring-2 ring-inset ring-[#14256f] bg-indigo-50/50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            isToday ? "bg-[#14256f] text-white" : "text-slate-700"
                          }`}
                        >
                          {cell.getDate()}
                        </span>
                        {dayShifts.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-400">{dayShifts.length} staff</span>
                        )}
                      </div>

                      {dayHolidays.map((h, hi) => (
                        <div
                          key={`${h.title}-${hi}`}
                          className={`truncate rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            h.category === "bandh" || h.category === "institute_off"
                              ? "bg-rose-600 text-white"
                              : h.region === "Manipur"
                                ? "bg-amber-500 text-white"
                                : "bg-orange-100 text-orange-900"
                          }`}
                          title={`${h.title} (${h.region})`}
                        >
                          {h.region === "Manipur" ? "Manipur: " : ""}
                          {h.title}
                        </div>
                      ))}

                      {dayShifts.slice(0, 2).map((s) => (
                        <div
                          key={s.id}
                          className={`truncate rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            s.workType === "unpaid_lop"
                              ? "bg-rose-100 text-rose-800"
                              : s.workType === "paid_leave"
                                ? "bg-sky-100 text-sky-800"
                                : s.staffType === "casual" || s.staffType === "part_time"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-[#14256f] text-white"
                          }`}
                        >
                          {s.staffName.split(" ")[0]} · {s.units}
                          {s.payModel === "hourly" ? "h" : s.payModel === "per_lecture" ? "cl" : "u"}
                        </div>
                      ))}
                      {dayShifts.length > 2 && (
                        <span className="px-1 text-[10px] font-bold text-indigo-700">
                          +{dayShifts.length - 2} more
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(viewMode === "week" || viewMode === "workweek" || viewMode === "weekend") && (
            <div className={`grid gap-3 ${viewMode === "weekend" ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3 lg:grid-cols-6"}`}>
              {visibleWeekDays.map((d) => {
                const ymd = toYmd(d);
                const dayShifts = shiftsByDate.get(ymd) || [];
                const dayHolidays = holidaysByDate.get(ymd) || [];
                const isSelected = ymd === selectedDate;
                return (
                  <div
                    key={ymd}
                    onClick={() => setSelectedDate(ymd)}
                    className={`cursor-pointer rounded-xl border p-3 space-y-2 ${
                      isSelected ? "border-[#14256f] bg-indigo-50/40 ring-2 ring-[#14256f]/20" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b pb-1.5">
                      <span className="text-xs font-black text-slate-900">
                        {WEEKDAYS[d.getDay()]} {d.getDate()}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500">{dayShifts.length} staff</span>
                    </div>
                    {dayHolidays.map((h, i) => (
                      <div key={i} className="rounded bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-900">
                        {h.title}
                      </div>
                    ))}
                    <div className="space-y-1.5">
                      {dayShifts.map((s) => (
                        <div key={s.id} className="rounded-lg border bg-white p-2 text-[11px]">
                          <div className="font-bold text-slate-900">{s.staffName}</div>
                          <div className="text-[10px] text-slate-500">
                            {s.startTime}–{s.endTime} · {s.units}u · {inr(s.estimatedPayInr)}
                          </div>
                        </div>
                      ))}
                      {dayShifts.length === 0 && (
                        <div className="text-[11px] text-slate-400">No shifts logged</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === "list" && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b text-[11px] uppercase text-slate-400">
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Staff</th>
                    <th className="pb-2">Time / Type</th>
                    <th className="pb-2">Units</th>
                    <th className="pb-2 text-right">Est. Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shifts.map((s) => (
                    <tr key={s.id} onClick={() => setSelectedDate(s.date)} className="cursor-pointer hover:bg-slate-50">
                      <td className="py-2 font-mono font-bold">{s.date}</td>
                      <td className="py-2 font-semibold">{s.staffName}</td>
                      <td className="py-2 text-slate-500">{s.startTime}–{s.endTime} ({s.workType.replace("_", " ")})</td>
                      <td className="py-2 font-bold">{s.units}</td>
                      <td className="py-2 text-right font-black text-emerald-700">{inr(s.estimatedPayInr)}</td>
                    </tr>
                  ))}
                  {shifts.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-500">No shifts logged in this month yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === "year" && (
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {MONTHS.map((mName, mIdx) => {
                const prefix = `${activeYear}-${String(mIdx + 1).padStart(2, "0")}`;
                const mShifts = shifts.filter((s) => s.date.startsWith(prefix));
                const mPay = mShifts.reduce((sum, s) => sum + s.estimatedPayInr, 0);
                const mHolidays = holidays.filter((h) => h.date.startsWith(prefix)).length;
                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      setCursorDate(new Date(activeYear, mIdx, 1));
                      setViewMode("month");
                    }}
                    className={`rounded-xl border p-3.5 text-left transition hover:border-[#14256f] ${
                      mIdx === activeMonth ? "border-[#14256f] bg-indigo-50/40" : "border-slate-200 bg-slate-50/50"
                    }`}
                  >
                    <div className="font-black text-[#14256f]">{mName} {activeYear}</div>
                    <div className="mt-1.5 text-xs text-slate-600">{mShifts.length} shifts · {mHolidays} holidays</div>
                    <div className="mt-1 text-sm font-black text-emerald-700">{inr(mPay)}</div>
                  </button>
                );
              })}
            </div>
          )}

          {loading && <div className="mt-3 text-xs text-slate-400">Syncing calendar…</div>}
        </div>

        {/* RIGHT: Selected Date Panel */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col gap-4">
          <div className="border-b pb-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-indigo-700">
                <CalendarIcon className="h-3.5 w-3.5" /> Selected Date
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-black text-emerald-800">
                {inr(selectedDayPay)}
              </span>
            </div>
            <h3 className="mt-1 text-lg font-black text-slate-900">{selectedDate}</h3>
            <p className="text-xs text-slate-500">
              {selectedShifts.length} staff shift(s) logged on this date
            </p>
          </div>

          {/* Holidays on Selected Date */}
          {selectedHolidays.length > 0 && (
            <div className="space-y-1.5">
              {selectedHolidays.map((h, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
                  <div>
                    <div className="font-bold text-amber-950">{h.title}</div>
                    <div className="text-[10px] text-amber-800">
                      {h.region} · {h.paidDayOff ? "Paid Day Off (No LOP)" : "Unpaid"}
                    </div>
                  </div>
                  {h.isCustom && h.id && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteHoliday(h.id!)}
                      className="p-1 text-rose-600 hover:bg-rose-100 rounded"
                      title="Remove custom holiday"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Mark Holiday / Bandh Inline Form */}
          {showHolidayForm && (
            <form onSubmit={handleSaveHoliday} className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 space-y-2">
              <div className="text-xs font-black text-amber-950">Mark {selectedDate} as Holiday / Bandh</div>
              <input
                required
                value={holidayTitle}
                onChange={(e) => setHolidayTitle(e.target.value)}
                placeholder="e.g. Imphal Bandh — All Batches Closed"
                className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs"
              />
              <select
                value={holidayCategory}
                onChange={(e) => setHolidayCategory(e.target.value as any)}
                className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="bandh">Bandh / Non-Working Day</option>
                <option value="manipur_holiday">Manipur State Holiday</option>
                <option value="institute_off">Institute Special Day Off</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <input type="checkbox" checked={paidDayOff} onChange={(e) => setPaidDayOff(e.target.checked)} />
                Paid Day Off for Monthly Staff (no LOP deduction)
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-amber-600 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
              >
                Save Holiday / Bandh
              </button>
            </form>
          )}

          {/* List of Everyone Who Worked on Selected Date */}
          <div className="max-h-60 overflow-y-auto space-y-2">
            {selectedShifts.map((s) => (
              <div key={s.id} className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{s.staffName}</div>
                  <div className="text-[11px] text-slate-500">
                    {s.startTime}–{s.endTime} · <b>{s.units}</b> ({s.workType.replace("_", " ")})
                  </div>
                  {s.note && <div className="text-[10px] text-slate-500 italic truncate">{s.note}</div>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-black text-emerald-700">{inr(s.estimatedPayInr)}</span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteShift(s.id)}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    title="Remove shift"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {selectedShifts.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                No staff shifts logged on {selectedDate} yet. Assign someone below.
              </div>
            )}
          </div>

          {/* + Assign Staff Form */}
          <form onSubmit={handleAssignShift} className="border-t pt-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#14256f]">
              <Plus className="h-3.5 w-3.5" /> Assign Staff to {selectedDate}
            </div>

            <select
              required
              value={assignStaffId}
              onChange={(e) => setAssignStaffId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.payModel} · ₹{s.rateInr})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label>
                <span className="block text-[10px] font-bold text-slate-500">Start</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    setUnits(String(diffHours(e.target.value, endTime)));
                  }}
                  className="mt-0.5 w-full rounded-lg border px-2 py-1.5 text-xs"
                />
              </label>
              <label>
                <span className="block text-[10px] font-bold text-slate-500">End</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    setUnits(String(diffHours(startTime, e.target.value)));
                  }}
                  className="mt-0.5 w-full rounded-lg border px-2 py-1.5 text-xs"
                />
              </label>
              <label>
                <span className="block text-[10px] font-bold text-slate-500">Hrs / Units</span>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border px-2 py-1.5 text-xs font-bold"
                />
              </label>
            </div>

            <select
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="regular_class">Regular Class / Teaching</option>
              <option value="extra_session">Extra Doubt / Offline Session</option>
              <option value="office_duty">Admin / Office Duty</option>
              <option value="task_deliverable">Task / Copy Evaluation</option>
              <option value="paid_leave">Paid Leave / Sick Leave (CL/SL)</option>
              <option value="unpaid_lop">Unpaid Absent (LOP Deduction)</option>
            </select>

            <input
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              placeholder="Note / Batch / Task (optional)"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />

            <button
              type="submit"
              disabled={busy || staff.length === 0}
              className="w-full rounded-xl bg-[#14256f] py-2.5 text-xs font-bold text-white hover:bg-[#1e3594] disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save & Sync to Payroll"}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
