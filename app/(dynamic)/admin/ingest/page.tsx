"use client";

import Link from "next/link";
import { AiExamMakerPanel } from "@/components/mock-test/ai-exam-maker-panel";

export default function AdminIngestPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Online Exam Maker &amp; Content Ingestion</h1>
        <p className="text-muted-foreground">
          Upload a PDF, paste MCQs/notes, or ingest a YouTube lecture — then publish directly to the Online Exam Conductor.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-700">
          <span className="font-bold text-[#14256f]">Where do your MCQs go?</span>
          <span>1. Generate MCQs below → 2. Click <b>Save &amp; Publish Exam</b> → 3. View &amp; manage them in</span>
          <Link href="/admin/mock-test" className="font-bold text-[#14256f] underline">
            Mock Tests &amp; Exam Conductor
          </Link>
          <span>and on your</span>
          <Link href="/admin/dashboard" className="font-bold text-[#14256f] underline">
            Admin Dashboard
          </Link>
          <span>.</span>
        </div>
      </div>

      <AiExamMakerPanel />
    </div>
  );
}
