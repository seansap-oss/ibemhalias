"use client";

import * as React from "react";
import { SITE_BUILD_DATE, SITE_VERSION } from "@/lib/site-version";

function formatIstTime(date: Date) {
  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

export function FooterVersionBadge() {
  const [visible, setVisible] = React.useState(true);
  const [version, setVersion] = React.useState(SITE_VERSION);
  const [buildDate, setBuildDate] = React.useState(SITE_BUILD_DATE);
  const [timecode, setTimecode] = React.useState<string>("");

  React.useEffect(() => {
    let active = true;

    setTimecode(formatIstTime(new Date()));
    const interval = setInterval(() => {
      setTimecode(formatIstTime(new Date()));
    }, 1000);

    fetch("/api/site/version-badge", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setVisible(Boolean(data.visible));
        if (data.version) setVersion(String(data.version));
        if (data.buildDate) setBuildDate(String(data.buildDate));
      })
      .catch(() => undefined);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-500">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
      <span>v{version}</span>
      <span className="text-slate-300">·</span>
      <span>{buildDate}</span>
      {timecode && (
        <>
          <span className="text-slate-300">·</span>
          <span className="font-mono tabular-nums text-slate-600">{timecode} IST</span>
        </>
      )}
    </div>
  );
}
