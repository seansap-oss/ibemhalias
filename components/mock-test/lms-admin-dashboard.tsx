"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart3,
  ClipboardCheck,
  FileQuestion,
  LayoutDashboard,
  PlusCircle,
  Search,
  Sparkles,
  Trophy,
  Wand2,
} from "lucide-react";
import LmsQuestionBank from "./lms-question-bank";
import LmsTestBuilder from "./lms-test-builder";
import { AiExamMakerPanel } from "./ai-exam-maker-panel";

type UnifiedTab = "overview" | "builder" | "bank" | "ai_maker";

export default function LmsAdminMockDashboard() {
  const [tests, setTests] = React.useState<any[]>([]);
  const [attempts, setAttempts] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<UnifiedTab>("overview");
  const [builderTestId, setBuilderTestId] = React.useState<string>("new");
  const [search, setSearch] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/admin/mock-tests", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/mock-results", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({ attempts: [] })),
    ])
      .then(([t, a]) => {
        setTests(t.tests ?? []);
        setAttempts(a.attempts ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openBuilder = (testId = "new") => {
    setBuilderTestId(testId);
    setActiveTab("builder");
  };

  const toggleStatus = async (id: string, next: string) => {
    setBusyId(id);
    try {
      const r = await fetch(`/api/admin/mock-tests/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const d = await r.json();
      if (!r.ok) return alert(d.error || "Unable to update test.");
      loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const published = tests.filter((t) => t.status === "published").length;
  const drafts = tests.filter((t) => t.status !== "published").length;
  const filteredTests = tests.filter((t) =>
    `${t.title} ${t.exam_category ?? ""} ${t.subject ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="lms-mock-body">
      <div className="lms-mock-heading">
        <div>
          <div className="lms-mock-eyebrow">D3 · UNIFIED EXAM WORKSPACE</div>
          <h1>Mock Test, Question Bank &amp; AI Exam Maker</h1>
          <p>
            One screen for staff: manage tests, create exams manually or with Smart Import,
            review the Question Bank, and generate exams from PDF, text, or YouTube.
          </p>
        </div>
        <div className="lms-heading-actions">
          <button
            type="button"
            className="lms-secondary"
            onClick={() => setActiveTab("ai_maker")}
          >
            <Wand2 className="h-4 w-4" /> AI Exam Maker
          </button>
          <button
            type="button"
            className="lms-primary"
            onClick={() => openBuilder("new")}
          >
            <PlusCircle className="h-4 w-4" /> Create Mock Test
          </button>
        </div>
      </div>

      <div className="lms-chip-row mb-4" role="tablist" aria-label="Unified Mock Test workspace">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          className={activeTab === "overview" ? "active" : ""}
          onClick={() => setActiveTab("overview")}
        >
          <span className="inline-flex items-center gap-1.5">
            <LayoutDashboard className="h-3.5 w-3.5" />
            All Tests &amp; Overview ({tests.length})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "builder"}
          className={activeTab === "builder" ? "active" : ""}
          onClick={() => setActiveTab("builder")}
        >
          <span className="inline-flex items-center gap-1.5">
            <PlusCircle className="h-3.5 w-3.5" />
            {builderTestId === "new" ? "Test Creation & Smart Import" : "Editing Test"}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "bank"}
          className={activeTab === "bank" ? "active" : ""}
          onClick={() => setActiveTab("bank")}
        >
          <span className="inline-flex items-center gap-1.5">
            <FileQuestion className="h-3.5 w-3.5" />
            Question Bank
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ai_maker"}
          className={activeTab === "ai_maker" ? "active" : ""}
          onClick={() => setActiveTab("ai_maker")}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            AI Exam Maker
          </span>
        </button>
      </div>

      {activeTab === "overview" && (
        <>
          <div className="lms-stat-grid">
            <div className="lms-stat">
              <span>Total Tests</span>
              <strong>{loading ? "—" : tests.length}</strong>
              <ClipboardCheck />
            </div>
            <div className="lms-stat">
              <span>Published</span>
              <strong>{loading ? "—" : published}</strong>
              <Sparkles />
            </div>
            <div className="lms-stat">
              <span>Drafts</span>
              <strong>{loading ? "—" : drafts}</strong>
              <FileQuestion />
            </div>
            <div className="lms-stat">
              <span>Submitted Attempts</span>
              <strong>{loading ? "—" : attempts.length}</strong>
              <Trophy />
            </div>
          </div>

          <div className="lms-action-grid">
            <button
              type="button"
              onClick={() => openBuilder("new")}
              className="lms-action-card text-left"
            >
              <PlusCircle />
              <div>
                <b>Create a Mock Test</b>
                <span>Build MCQ, multiple-answer, true/false, numeric, or Smart Import tests.</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("bank")}
              className="lms-action-card text-left"
            >
              <FileQuestion />
              <div>
                <b>Question Bank</b>
                <span>Review imported, AI-generated, and manual questions in one place.</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("ai_maker")}
              className="lms-action-card text-left"
            >
              <Sparkles />
              <div>
                <b>AI Exam Maker</b>
                <span>Generate &amp; publish an exam from PDF, pasted text/MCQs, or YouTube.</span>
              </div>
            </button>
            <Link href="/admin/mock-test/reports" className="lms-action-card">
              <BarChart3 />
              <div>
                <b>Reports &amp; Analytics</b>
                <span>View attempts, average score, pass rate and accuracy.</span>
              </div>
            </Link>
          </div>

          <section className="lms-panel">
            <div className="lms-panel-head">
              <div>
                <h2>All Mock Tests</h2>
                <p>Click Edit Test to open the Test Builder &amp; Smart Import right inside this screen.</p>
              </div>
              <div className="lms-search">
                <Search />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tests…"
                />
              </div>
            </div>
            {filteredTests.length === 0 ? (
              <div className="lms-empty">
                No tests match. Create a new test or generate one with AI Exam Maker.
              </div>
            ) : (
              <div className="lms-test-grid">
                {filteredTests.map((test) => (
                  <article className="lms-test-card" key={test.id}>
                    <div className="lms-test-top">
                      <span>{test.exam_category || "Exam"}</span>
                      <em>{test.status}</em>
                    </div>
                    <h3>{test.title}</h3>
                    <p>{test.description || "No description yet."}</p>
                    <div className="lms-meta">
                      <span>{test.duration_minutes || 0} min</span>
                      <span>{test.total_marks || 0} marks</span>
                      <span>{test.language || "English"}</span>
                    </div>
                    <div className="lms-card-actions">
                      <button type="button" onClick={() => openBuilder(test.id)}>
                        Edit / Questions
                      </button>
                      {test.status === "published" ? (
                        <button
                          type="button"
                          disabled={busyId === test.id}
                          onClick={() => toggleStatus(test.id, "draft")}
                        >
                          Unpublish
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === test.id}
                          onClick={() => toggleStatus(test.id, "published")}
                        >
                          Publish
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {activeTab === "builder" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
            <span className="font-semibold text-slate-600">
              {builderTestId === "new"
                ? "Creating a new Mock Test"
                : "Editing selected Mock Test"}
            </span>
            <div className="flex items-center gap-2">
              {builderTestId !== "new" && (
                <button
                  type="button"
                  className="lms-secondary"
                  onClick={() => setBuilderTestId("new")}
                >
                  + Start New Test
                </button>
              )}
              <button
                type="button"
                className="lms-secondary"
                onClick={() => {
                  loadOverview();
                  setActiveTab("overview");
                }}
              >
                Back to All Tests
              </button>
            </div>
          </div>
          <LmsTestBuilder
            embedded
            testId={builderTestId}
            onTestSaved={(saved) => {
              if (saved?.id) setBuilderTestId(saved.id);
              loadOverview();
            }}
          />
        </div>
      )}

      {activeTab === "bank" && (
        <LmsQuestionBank embedded onCreateTest={() => openBuilder("new")} />
      )}

      {activeTab === "ai_maker" && (
        <section className="lms-panel">
          <div className="lms-panel-head">
            <div>
              <h2>AI Exam Maker</h2>
              <p>
                Upload a PDF, paste MCQs/study notes, or ingest a YouTube lecture — then
                publish directly into your Mock Tests list.
              </p>
            </div>
          </div>
          <AiExamMakerPanel
            onExamCreated={() => loadOverview()}
            onOpenBuilder={(id) => openBuilder(id)}
          />
        </section>
      )}
    </div>
  );
}
