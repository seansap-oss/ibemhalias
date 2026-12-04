"use client";

import * as React from "react";
import Link from "next/link";
import { PlusCircle, RefreshCw, Search } from "lucide-react";

export default function LmsQuestionBank({
  embedded = false,
  onCreateTest,
}: {
  embedded?: boolean;
  onCreateTest?: () => void;
}) {
  const [questions, setQuestions] = React.useState<any[]>([]);
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "verified" | "needs_verification">("all");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(() => {
    setLoading(true);
    fetch("/api/admin/mock-questions", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setQuestions(d.questions ?? []))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const filtered = questions.filter((x) => {
    const matchesQuery = `${x.question_text} ${x.exam ?? ""} ${x.subject ?? ""} ${x.topic ?? ""} ${x.question_type ?? ""}`
      .toLowerCase()
      .includes(q.toLowerCase());
    const matchesStatus =
      statusFilter === "all" || x.verification_status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const content = (
    <>
      <div className="lms-mock-heading">
        <div>
          <div className="lms-mock-eyebrow">QUESTION BANK</div>
          <h1>Question Bank</h1>
          <p>Review all questions created manually, via AI Exam Maker, or through Smart Import.</p>
        </div>
        <div className="lms-heading-actions">
          <button type="button" className="lms-secondary" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          {onCreateTest ? (
            <button type="button" className="lms-primary" onClick={onCreateTest}>
              <PlusCircle className="h-4 w-4" /> Create Test
            </button>
          ) : (
            <Link className="lms-primary" href="/admin/mock-test/tests/new">
              <PlusCircle className="h-4 w-4" /> Create Test
            </Link>
          )}
        </div>
      </div>

      <div className="lms-toolbar">
        <div className="lms-search">
          <Search />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search question bank…"
          />
        </div>
        <div className="lms-chip-row">
          <button
            type="button"
            className={statusFilter === "all" ? "active" : ""}
            onClick={() => setStatusFilter("all")}
          >
            All ({questions.length})
          </button>
          <button
            type="button"
            className={statusFilter === "verified" ? "active" : ""}
            onClick={() => setStatusFilter("verified")}
          >
            Verified ({questions.filter((x) => x.verification_status === "verified").length})
          </button>
          <button
            type="button"
            className={statusFilter === "needs_verification" ? "active" : ""}
            onClick={() => setStatusFilter("needs_verification")}
          >
            Needs Review ({questions.filter((x) => x.verification_status !== "verified").length})
          </button>
        </div>
        <span>{loading ? "Loading…" : `${filtered.length} questions`}</span>
      </div>

      <div className="lms-bank-list">
        {filtered.map((item: any) => (
          <article key={item.id}>
            <div>
              <b>{item.question_text}</b>
              <span>
                {item.exam || "General"} · {item.subject || "General"} ·{" "}
                {item.topic || "Uncategorised"} · {item.question_type}
              </span>
            </div>
            <em className={item.verification_status === "verified" ? "verified" : "needs"}>
              {item.verification_status}
            </em>
          </article>
        ))}
      </div>
      {!loading && filtered.length === 0 && (
        <div className="lms-empty">No questions found.</div>
      )}
    </>
  );

  return embedded ? <div>{content}</div> : <div className="lms-mock-body">{content}</div>;
}
