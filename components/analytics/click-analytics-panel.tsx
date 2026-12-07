"use client";

import * as React from "react";
import { BarChart3, ExternalLink, MousePointerClick, RefreshCw, TrendingUp } from "lucide-react";

interface CodeStat {
  trackingCode: string;
  elementKind: string;
  label: string;
  targetUrl: string;
  pagePath: string;
  clicks: number;
  uniqueVisitors: number;
  lastClickedAt: string;
}

interface CourseStat {
  id: string;
  code: string;
  title: string;
  clicks: number;
  soldCount: number;
  revenuePaise: number;
}

interface AnalyticsPayload {
  totalClicks: number;
  uniqueVisitors: number;
  roleCounts: Record<string, number>;
  topCodes: CodeStat[];
  courseLeaderboard: CourseStat[];
}

const inr = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);

export function ClickAnalyticsPanel({ title = "Click Codes, Bestsellers & Interest Analytics" }: { title?: string }) {
  const [data, setData] = React.useState<AnalyticsPayload | null>(null);
  const [filterKind, setFilterKind] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/analytics/track", { cache: "no-store" });
      if (r.ok) setData(await r.json());
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const visibleCodes = (data?.topCodes || []).filter(
    (c) => filterKind === "all" || c.elementKind === filterKind
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-black text-[#14256f]">
            <MousePointerClick className="h-5 w-5 text-indigo-600" />
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Every button, hero CTA, course card, video, and link gets a unique Tracking Code so you know what sells and what visitors click most.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Tracked Clicks</div>
          <div className="mt-1 text-2xl font-black text-[#14256f]">{data?.totalClicks ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Unique Visitors</div>
          <div className="mt-1 text-2xl font-black text-indigo-700">{data?.uniqueVisitors ?? 0}</div>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
          <div className="text-[11px] font-bold uppercase text-emerald-700">Visitor vs Student</div>
          <div className="mt-1 text-sm font-black text-emerald-950">
            Visitors: {data?.roleCounts?.visitor ?? 0} · Students: {data?.roleCounts?.student ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-4">
          <div className="text-[11px] font-bold uppercase text-amber-800">Top Clicked Code</div>
          <div className="mt-1 truncate font-mono text-xs font-black text-amber-950">
            {data?.topCodes?.[0]?.trackingCode || "Awaiting clicks"}
          </div>
        </div>
      </div>

      {/* Bestseller Courses vs Click Interest */}
      <div className="rounded-xl border border-slate-200 p-4">
        <h4 className="flex items-center gap-2 text-sm font-black text-slate-900">
          <TrendingUp className="h-4 w-4 text-emerald-600" />
          Course Bestsellers vs Visitor Click Interest
        </h4>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] uppercase text-slate-400">
                <th className="pb-2">Code</th>
                <th className="pb-2">Course</th>
                <th className="pb-2">Clicks</th>
                <th className="pb-2">Paid Sales</th>
                <th className="pb-2 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.courseLeaderboard || []).map((c) => (
                <tr key={c.id}>
                  <td className="py-2 font-mono font-bold text-indigo-700">{c.code}</td>
                  <td className="py-2 font-semibold text-slate-800">{c.title}</td>
                  <td className="py-2 font-bold">{c.clicks}</td>
                  <td className="py-2 font-bold text-emerald-700">{c.soldCount}</td>
                  <td className="py-2 text-right font-black">{inr(c.revenuePaise)}</td>
                </tr>
              ))}
              {(!data || data.courseLeaderboard.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-500">
                    Course click &amp; sales rankings will populate as visitors explore and purchase courses.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* All Tracked Codes */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-sm font-black text-slate-900">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            Tracked Buttons, Heroes, Videos &amp; URLs
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {["all", "course", "hero", "button", "video", "resource", "url"].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterKind(k)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
                  filterKind === k ? "bg-[#14256f] text-white" : "border bg-slate-50 text-slate-600"
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] uppercase text-slate-400">
                <th className="pb-2">Tracking Code</th>
                <th className="pb-2">Type</th>
                <th className="pb-2">Label / Text</th>
                <th className="pb-2">Page / URL</th>
                <th className="pb-2 text-right">Clicks</th>
                <th className="pb-2 text-right">Unique</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleCodes.slice(0, 30).map((row) => (
                <tr key={row.trackingCode} className="hover:bg-slate-50">
                  <td className="py-2 font-mono font-bold text-[#14256f]">{row.trackingCode}</td>
                  <td className="py-2">
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                      {row.elementKind}
                    </span>
                  </td>
                  <td className="py-2 max-w-[220px] truncate font-medium text-slate-800">{row.label}</td>
                  <td className="py-2 max-w-[200px] truncate text-slate-500">
                    {row.targetUrl ? (
                      <span className="inline-flex items-center gap-1">
                        <ExternalLink className="h-3 w-3 shrink-0" /> {row.targetUrl}
                      </span>
                    ) : (
                      row.pagePath
                    )}
                  </td>
                  <td className="py-2 text-right font-black">{row.clicks}</td>
                  <td className="py-2 text-right font-semibold text-slate-600">{row.uniqueVisitors}</td>
                </tr>
              ))}
              {visibleCodes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-5 text-center text-slate-500">
                    No tracked clicks in this category yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
