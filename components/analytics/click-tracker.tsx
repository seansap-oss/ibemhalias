"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

function slugifyCode(raw: string, maxLen = 28) {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, maxLen);
}

function getVisitorId(): string {
  try {
    const key = "ibemhal_visitor_id";
    let v = window.localStorage.getItem(key);
    if (!v) {
      v = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return "anon";
  }
}

export function ClickTracker() {
  const pathname = usePathname() || "/";

  React.useEffect(() => {
    // Super Admin routes stay completely radar-free
    if (pathname.startsWith("/owner")) return;

    const visitorId = getVisitorId();

    const sendEvent = (payload: {
      trackingCode: string;
      elementKind: string;
      label: string;
      targetUrl?: string;
      courseId?: string;
    }) => {
      const body = JSON.stringify({
        ...payload,
        pagePath: pathname,
        visitorId,
      });

      try {
        if (navigator.sendBeacon) {
          const blob = new Blob([body], { type: "application/json" });
          navigator.sendBeacon("/api/analytics/track", blob);
          return;
        }
      } catch {
        // Fallback to fetch
      }

      void fetch("/api/analytics/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined);
    };

    const onClick = (event: MouseEvent) => {
      const rawTarget = event.target as HTMLElement | null;
      if (!rawTarget) return;
      const el = rawTarget.closest("[data-track], a, button, [role='button']") as HTMLElement | null;
      if (!el) return;

      const explicitCode = el.getAttribute("data-track") || "";
      const explicitKind = el.getAttribute("data-track-kind") || "";
      const courseId = el.getAttribute("data-course-id") || "";
      const href = el.getAttribute("href") || "";
      const rawLabel = (
        el.getAttribute("aria-label") ||
        el.getAttribute("title") ||
        el.textContent ||
        href ||
        "Action"
      )
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);

      let elementKind = explicitKind || "button";
      let trackingCode = explicitCode;

      if (!trackingCode) {
        if (href.startsWith("/courses/") && href.length > 9) {
          elementKind = "course";
          trackingCode = `CRS-${slugifyCode(href.replace("/courses/", ""), 32)}`;
        } else if (href.startsWith("/resources/") || href.includes(".pdf")) {
          elementKind = "resource";
          trackingCode = `RES-${slugifyCode(href.split("/").pop() || rawLabel, 28)}`;
        } else if (href.startsWith("http")) {
          elementKind = "url";
          try {
            const u = new URL(href);
            trackingCode = `URL-${slugifyCode(u.hostname + u.pathname, 32)}`;
          } catch {
            trackingCode = `URL-${slugifyCode(rawLabel, 28)}`;
          }
        } else if (pathname === "/" && (el.closest("#hero") || el.closest("section")?.className.includes("hero"))) {
          elementKind = "hero";
          trackingCode = `HERO-${slugifyCode(rawLabel || href, 28)}`;
        } else {
          const prefix = pathname === "/" ? "HOME" : slugifyCode(pathname.split("/").filter(Boolean).join("-"), 14);
          trackingCode = `BTN-${prefix || "APP"}-${slugifyCode(rawLabel || href, 24) || "CLICK"}`;
        }
      }

      if (!trackingCode || trackingCode.length < 3) return;

      sendEvent({
        trackingCode,
        elementKind,
        label: rawLabel || trackingCode,
        targetUrl: href || undefined,
        courseId: courseId || undefined,
      });
    };

    const onPlay = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.tagName !== "VIDEO") return;
      const vid = target as HTMLVideoElement;
      const title = vid.getAttribute("data-track") || vid.getAttribute("title") || vid.currentSrc.split("/").pop() || "VIDEO";
      sendEvent({
        trackingCode: title.startsWith("VID-") ? title : `VID-${slugifyCode(title, 30)}`,
        elementKind: "video",
        label: title.slice(0, 80),
        targetUrl: vid.currentSrc || undefined,
      });
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("play", onPlay, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("play", onPlay, true);
    };
  }, [pathname]);

  return null;
}
