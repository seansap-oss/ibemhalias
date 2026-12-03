"use client";

import { useMemo, useRef, useState } from "react";
import {
  FileText, Sparkles, Upload, ClipboardPaste, Loader2, CheckCircle2,
  AlertTriangle, Trash2, ChevronDown, ChevronUp, RotateCcw, Plus,
  Copy, ArrowUp, ArrowDown, ScanText, CheckSquare
} from "lucide-react";
import { runImageOcrInBrowser, runPdfOcrInBrowser } from "@/lib/mock-test/browser-ocr";

type DraftOption = {
  option_key: string;
  option_text: string;
  is_correct: boolean;
  sort_order: number;
};

type DraftQuestion = {
  temp_id: string;
  selected: boolean;
  question_type: string;
  question_text: string;
  paragraph_text?: string | null;
  explanation?: string | null;
  exam?: string | null;
  subject?: string | null;
  topic?: string | null;
  difficulty?: string | null;
  marks: number;
  negative_marks: number;
  source?: string | null;
  source_pdf?: string | null;
  source_page?: number | null;
  verification_status: "verified" | "needs_verification";
  answer_text?: string | null;
  answer_numeric?: number | null;
  answer_tolerance?: number;
  options: DraftOption[];
};

const TYPES = [
  ["mcq_single", "MCQ – Single Answer"],
  ["mcq_multiple", "MCQ – Multiple Answer"],
  ["true_false", "True / False"],
  ["statement_based", "Statement Based"],
  ["assertion_reason", "Assertion / Reason"],
  ["match_following", "Match the Following"],
  ["fill_blank", "Fill in the Blank"],
  ["numeric_answer", "Numeric Answer"],
  ["paragraph_based", "Paragraph Based"],
  ["mixed", "Mixed Question Types"],
];

function isImageFile(file: File | null): boolean {
  if (!file) return false;
  const lower = file.name.toLowerCase();
  return (
    file.type.startsWith("image/") ||
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".webp")
  );
}

function makeBlankQuestion(defaults: {
  exam?: string;
  subject?: string;
  topic?: string;
  marks: number;
  negativeMarks: number;
  optionCount: number;
  questionType: string;
  difficulty: string;
}): DraftQuestion {
  const id = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const count = Math.max(2, Math.min(6, defaults.optionCount || 4));
  const qType = defaults.questionType === "mixed" ? "mcq_single" : defaults.questionType;
  const noOptions = qType === "fill_blank" || qType === "numeric_answer";
  const options: DraftOption[] = noOptions
    ? []
    : qType === "true_false"
      ? [
          { option_key: "A", option_text: "True", is_correct: true, sort_order: 1 },
          { option_key: "B", option_text: "False", is_correct: false, sort_order: 2 },
        ]
      : Array.from({ length: count }, (_, i) => ({
          option_key: String.fromCharCode(65 + i),
          option_text: "",
          is_correct: i === 0,
          sort_order: i + 1,
        }));

  return {
    temp_id: id,
    selected: true,
    question_type: qType,
    question_text: "",
    paragraph_text: qType === "paragraph_based" ? "" : null,
    explanation: "",
    exam: defaults.exam || null,
    subject: defaults.subject || null,
    topic: defaults.topic || null,
    difficulty: defaults.difficulty === "mixed" ? "medium" : defaults.difficulty,
    marks: defaults.marks,
    negative_marks: defaults.negativeMarks,
    source: "Manual builder entry",
    source_pdf: null,
    source_page: null,
    verification_status: "verified",
    answer_text: null,
    answer_numeric: null,
    answer_tolerance: 0,
    options,
  };
}

export default function SmartImportPanel({
  testId,
  defaults,
  onImported,
}: {
  testId: string;
  defaults: { exam?: string; subject?: string; language?: string; marks?: number; negativeMarks?: number };
  onImported: () => void;
}) {
  const [mode, setMode] = useState<"existing" | "generate">("existing");
  const [sourceMode, setSourceMode] = useState<"file" | "paste">("file");
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [startPage, setStartPage] = useState("");
  const [endPage, setEndPage] = useState("");
  const [count, setCount] = useState(10);
  const [questionType, setQuestionType] = useState("mcq_single");
  const [difficulty, setDifficulty] = useState("mixed");
  const [optionCount, setOptionCount] = useState(4);
  const [marks, setMarks] = useState(Number(defaults.marks || 1));
  const [negativeMarks, setNegativeMarks] = useState(Number(defaults.negativeMarks || 0));
  const [subject, setSubject] = useState(defaults.subject || "");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [ocrStatus, setOcrStatus] = useState("");
  const [ocrBadge, setOcrBadge] = useState<{ label: string; scanned: boolean } | null>(null);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<DraftQuestion[]>([]);
  const [sourceName, setSourceName] = useState("");
  const [servedBy, setServedBy] = useState<string | null>(null);
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [bulkMarks, setBulkMarks] = useState(String(defaults.marks || 1));
  const [bulkNegMarks, setBulkNegMarks] = useState(String(defaults.negativeMarks || 0));
  const [bulkDifficulty, setBulkDifficulty] = useState("medium");
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedCount = useMemo(() => preview.filter((q) => q.selected).length, [preview]);
  const needsReview = useMemo(
    () => preview.filter((q) => q.selected && q.verification_status !== "verified").length,
    [preview]
  );

  const resetPreview = () => {
    setPreview([]);
    setMessage("");
    setServedBy(null);
    setSourceName("");
    setOcrStatus("");
    setOcrBadge(null);
  };

  const buildFormData = (overrideText?: string) => {
    const fd = new FormData();
    fd.append("mode", mode);
    fd.append("count", String(count));
    fd.append("questionType", questionType);
    fd.append("difficulty", difficulty);
    fd.append("optionCount", String(optionCount));
    fd.append("marks", String(marks));
    fd.append("negativeMarks", String(negativeMarks));
    fd.append("language", defaults.language || "English");
    fd.append("exam", defaults.exam || "");
    fd.append("subject", subject);
    fd.append("topic", topic);
    if (customInstructions.trim()) fd.append("customInstructions", customInstructions.trim());
    if (startPage.trim()) fd.append("startPage", startPage.trim());
    if (endPage.trim()) fd.append("endPage", endPage.trim());
    if (sourceMode === "file" && file) fd.append("file", file);
    if (overrideText !== undefined) {
      fd.append("pastedText", overrideText);
    } else if (sourceMode === "paste") {
      fd.append("pastedText", pastedText);
    }
    return fd;
  };

  const analyse = async () => {
    if (sourceMode === "file" && !file) {
      return setMessage("Choose a PDF, DOCX, TXT, MD, CSV, or Image (PNG/JPG) file.");
    }
    if (sourceMode === "paste" && !pastedText.trim()) {
      return setMessage("Paste the questions or source material first.");
    }

    setBusy(true);
    setMessage("");
    setPreview([]);
    setServedBy(null);
    setOcrStatus("");
    setOcrBadge(null);

    try {
      let overrideText: string | undefined;

      // If an image file was uploaded, run Browser OCR directly first
      if (sourceMode === "file" && isImageFile(file)) {
        const text = await runImageOcrInBrowser(file!, (p) => setOcrStatus(p.stage));
        if (!text || text.length < 15) {
          throw new Error("OCR could not read enough text from this image. Try a clearer scan.");
        }
        overrideText = text;
        setOcrBadge({ label: `Image OCR completed (${text.length.toLocaleString()} chars)`, scanned: true });
      }

      const r = await fetch(`/api/admin/mock-tests/${testId}/smart-import/preview`, {
        method: "POST",
        body: buildFormData(overrideText),
      });
      let d = await r.json();

      // If PDF had no text/OCR layer and no server multimodal OCR was available, run Browser OCR
      if (d?.needsBrowserOcr && sourceMode === "file" && file) {
        const ocrRes = await runPdfOcrInBrowser(
          file,
          {
            startPage: Number(startPage) || undefined,
            endPage: Number(endPage) || undefined,
            maxPages: 20,
          },
          (p) => setOcrStatus(p.stage)
        );
        if (!ocrRes.text || ocrRes.text.length < 20) {
          throw new Error("Browser OCR could not extract readable text from this scanned PDF.");
        }
        setOcrBadge({
          label: `Scanned PDF · Browser OCR read ${ocrRes.pagesOcred}/${ocrRes.totalPages} pages`,
          scanned: true,
        });

        const retryRes = await fetch(`/api/admin/mock-tests/${testId}/smart-import/preview`, {
          method: "POST",
          body: buildFormData(ocrRes.text),
        });
        d = await retryRes.json();
        if (!retryRes.ok) throw new Error(d.error || "Unable to analyse OCR text");
      } else if (!r.ok) {
        throw new Error(d.error || "Unable to analyse source");
      } else if (d.sourceKind === "pdf" || d.sourceKind === "pdf-multimodal-ocr") {
        if (d.sourceKind === "pdf-multimodal-ocr") {
          setOcrBadge({
            label: `Scanned PDF · AI Multimodal OCR (${d.pageCount || "?"} pages)`,
            scanned: true,
          });
        } else if (d.ocrLayerDetected) {
          setOcrBadge({
            label: `OCR / Text Layer Detected · ${d.textPages ?? d.pageCount}/${d.pageCount} pages`,
            scanned: false,
          });
        }
      }

      const incoming: DraftQuestion[] = d.questions ?? [];
      setPreview(incoming);
      setSourceName(d.sourceName || file?.name || "Pasted text");
      setServedBy(d.servedBy || null);
      setOcrStatus("");
      const parserText = d.usedAiParser ? " AI was used to interpret existing question formatting." : "";
      const charInfo = d.characterCount ? ` (${Number(d.characterCount).toLocaleString()} chars read)` : "";
      setMessage(`${incoming.length} draft question(s) ready for review${charInfo}.${parserText}`);
    } catch (e: any) {
      setOcrStatus("");
      setMessage(e?.message || "Smart import failed.");
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    const selected = preview.filter((q) => q.selected);
    if (!selected.length) return setMessage("Select at least one question.");

    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/admin/mock-tests/${testId}/smart-import/commit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode, sourceName: sourceName || "Builder", questions: selected }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Unable to import questions");

      setMessage(`${d.imported} question(s) added to the test. ${d.needsVerification} still need teacher verification.`);
      setPreview([]);
      onImported();
    } catch (e: any) {
      setMessage(e?.message || "Unable to import questions");
    } finally {
      setBusy(false);
    }
  };

  const addBlankQuestion = () => {
    const blank = makeBlankQuestion({
      exam: defaults.exam,
      subject,
      topic,
      marks,
      negativeMarks,
      optionCount,
      questionType,
      difficulty,
    });
    setPreview((rows) => [...rows, blank]);
    setOpenRows((v) => ({ ...v, [blank.temp_id]: true }));
    if (!sourceName) setSourceName("Manual & Builder Questions");
  };

  const duplicateQuestion = (index: number) => {
    setPreview((rows) => {
      const target = rows[index];
      if (!target) return rows;
      const copy: DraftQuestion = {
        ...target,
        temp_id: `copy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        options: target.options.map((o) => ({ ...o })),
      };
      const next = [...rows];
      next.splice(index + 1, 0, copy);
      setOpenRows((v) => ({ ...v, [copy.temp_id]: true }));
      return next;
    });
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    setPreview((rows) => {
      const target = index + delta;
      if (target < 0 || target >= rows.length) return rows;
      const next = [...rows];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const patchQuestion = (id: string, patch: Partial<DraftQuestion>) => {
    setPreview((rows) => rows.map((q) => (q.temp_id === id ? { ...q, ...patch } : q)));
  };

  const patchOption = (qid: string, index: number, patch: Partial<DraftOption>) => {
    setPreview((rows) =>
      rows.map((q) =>
        q.temp_id === qid
          ? {
              ...q,
              options: q.options.map((o, i) => (i === index ? { ...o, ...patch } : o)),
            }
          : q
      )
    );
  };

  const addOption = (qid: string) => {
    setPreview((rows) =>
      rows.map((q) => {
        if (q.temp_id !== qid || q.options.length >= 6) return q;
        const idx = q.options.length;
        return {
          ...q,
          options: [
            ...q.options,
            {
              option_key: String.fromCharCode(65 + idx),
              option_text: "",
              is_correct: false,
              sort_order: idx + 1,
            },
          ],
        };
      })
    );
  };

  const removeOption = (qid: string, index: number) => {
    setPreview((rows) =>
      rows.map((q) => {
        if (q.temp_id !== qid || q.options.length <= 2) return q;
        const remaining = q.options
          .filter((_, i) => i !== index)
          .map((o, i) => ({
            ...o,
            option_key: String.fromCharCode(65 + i),
            sort_order: i + 1,
          }));
        return { ...q, options: remaining };
      })
    );
  };

  const setCorrect = (qid: string, index: number) => {
    setPreview((rows) =>
      rows.map((q) => {
        if (q.temp_id !== qid) return q;
        const multiple = q.question_type === "mcq_multiple";
        return {
          ...q,
          options: q.options.map((o, i) => ({
            ...o,
            is_correct: i === index ? !o.is_correct : multiple ? o.is_correct : false,
          })),
        };
      })
    );
  };

  const toggleAllSelected = (selected: boolean) => {
    setPreview((rows) => rows.map((q) => ({ ...q, selected })));
  };

  const verifyAllSelected = () => {
    setPreview((rows) =>
      rows.map((q) => (q.selected ? { ...q, verification_status: "verified" } : q))
    );
  };

  const expandCollapseAll = (open: boolean) => {
    const next: Record<string, boolean> = {};
    for (const q of preview) next[q.temp_id] = open;
    setOpenRows(next);
  };

  const applyBulkSettings = () => {
    const m = Number(bulkMarks);
    const n = Number(bulkNegMarks);
    setPreview((rows) =>
      rows.map((q) =>
        q.selected
          ? {
              ...q,
              marks: Number.isFinite(m) ? m : q.marks,
              negative_marks: Number.isFinite(n) ? n : q.negative_marks,
              difficulty: bulkDifficulty,
            }
          : q
      )
    );
  };

  return (
    <section className="ia-panel ia-smart-import">
      <div className="ia-smart-title">
        <div>
          <h3>Smart Import, OCR &amp; AI Question Builder</h3>
          <p>
            Reads full PDFs (with automatic OCR layer detection &amp; scanned-page OCR), images, DOCX, or text — or add &amp; edit questions manually anytime.
          </p>
        </div>
        <Sparkles size={20} />
      </div>

      <div className="ia-smart-mode">
        <button className={mode === "existing" ? "active" : ""} onClick={() => { setMode("existing"); resetPreview(); }}>
          <FileText size={15} />
          <b>Existing Questions</b>
          <span>PDF, Scanned PDF/Image, Word, TXT or CSV</span>
        </button>
        <button className={mode === "generate" ? "active" : ""} onClick={() => { setMode("generate"); resetPreview(); }}>
          <Sparkles size={15} />
          <b>Generate from Content</b>
          <span>Full book, chapter, notes, or scanned pages</span>
        </button>
      </div>

      <div className="ia-smart-source-tabs">
        <button className={sourceMode === "file" ? "active" : ""} onClick={() => setSourceMode("file")}>
          <Upload size={13} /> Upload File / Image
        </button>
        <button className={sourceMode === "paste" ? "active" : ""} onClick={() => setSourceMode("paste")}>
          <ClipboardPaste size={13} /> Paste Text
        </button>
      </div>

      {sourceMode === "file" ? (
        <div className="ia-dropzone" onClick={() => fileRef.current?.click()}>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              resetPreview();
            }}
          />
          <Upload size={20} />
          <b>{file ? file.name : "Choose PDF (Text or Scanned), Image, DOCX, TXT, MD or CSV"}</b>
          <span>
            {file
              ? `${(file.size / 1024).toFixed(1)} KB · Automatic OCR detection enabled`
              : "Maximum 25 MB · Scanned PDFs & images are automatically OCR'd"}
          </span>
        </div>
      ) : (
        <textarea
          className="ia-smart-paste"
          value={pastedText}
          onChange={(e) => {
            setPastedText(e.target.value);
            resetPreview();
          }}
          placeholder={
            mode === "existing"
              ? "Paste your prepared questions here…"
              : "Paste the study material, chapter, notes or article here…"
          }
        />
      )}

      {ocrBadge && (
        <div className={`ia-ocr-badge ${ocrBadge.scanned ? "scanned" : ""}`}>
          <ScanText size={13} />
          <span>{ocrBadge.label}</span>
        </div>
      )}

      <div className="ia-smart-instructions">
        <label>Custom Instructions for Builder / AI (optional)</label>
        <textarea
          value={customInstructions}
          onChange={(e) => setCustomInstructions(e.target.value)}
          placeholder="e.g. Focus on Constitutional Amendments in Chapter 4, include UPSC Prelims statement-based questions, keep explanations concise with article references…"
        />
      </div>

      <div className="ia-smart-settings">
        {mode === "generate" && (
          <div className="ia-field">
            <label>Generate Questions (1–100)</label>
            <input
              className="ia-input"
              type="number"
              min="1"
              max="100"
              value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
            />
          </div>
        )}
        <div className="ia-field">
          <label>Question Type</label>
          <select className="ia-select" value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
            {TYPES.filter(([v]) => mode === "generate" || v !== "mixed").map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="ia-field">
          <label>Difficulty</label>
          <select className="ia-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="mixed">Mixed</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        {mode === "generate" && (
          <div className="ia-field">
            <label>Options</label>
            <select className="ia-select" value={optionCount} onChange={(e) => setOptionCount(Number(e.target.value))}>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="6">6</option>
            </select>
          </div>
        )}
        <div className="ia-field">
          <label>Marks</label>
          <input className="ia-input" type="number" step=".01" value={marks} onChange={(e) => setMarks(Number(e.target.value) || 0)} />
        </div>
        <div className="ia-field">
          <label>Negative Marks</label>
          <input className="ia-input" type="number" step=".01" value={negativeMarks} onChange={(e) => setNegativeMarks(Number(e.target.value) || 0)} />
        </div>
        <div className="ia-field">
          <label>Subject</label>
          <input className="ia-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </div>
        <div className="ia-field">
          <label>Topic</label>
          <input className="ia-input" value={topic} onChange={(e) => setTopic(e.target.value)} />
        </div>
        <div className="ia-field">
          <label>From Page (PDF)</label>
          <input className="ia-input" type="number" min="1" placeholder="All" value={startPage} onChange={(e) => setStartPage(e.target.value)} />
        </div>
        <div className="ia-field">
          <label>To Page (PDF)</label>
          <input className="ia-input" type="number" min="1" placeholder="All" value={endPage} onChange={(e) => setEndPage(e.target.value)} />
        </div>
      </div>

      <div className="ia-smart-actions">
        <button className="ia-gold-btn" disabled={busy} onClick={analyse}>
          {busy ? <Loader2 className="ia-spin" size={14} /> : <Sparkles size={14} />}{" "}
          {ocrStatus || (mode === "existing" ? "Analyse & OCR Existing Questions" : "Generate Draft Questions")}
        </button>
        <button className="ia-outline" type="button" disabled={busy} onClick={addBlankQuestion}>
          <Plus size={13} /> Add Blank Question
        </button>
        {preview.length > 0 && (
          <button className="ia-outline" disabled={busy} onClick={resetPreview}>
            <RotateCcw size={13} /> Clear Preview
          </button>
        )}
      </div>

      {message && (
        <div className="ia-import-message">
          {message}
          {servedBy && <small>AI provider: {servedBy}</small>}
        </div>
      )}

      {preview.length > 0 && (
        <div className="ia-smart-preview">
          <div className="ia-smart-preview-head">
            <div>
              <h4>Review &amp; Edit Before Import</h4>
              <p>
                {selectedCount} of {preview.length} selected · {needsReview} need verification
              </p>
            </div>
            <button className="ia-gold-btn" disabled={busy || selectedCount === 0} onClick={commit}>
              Import {selectedCount} Question{selectedCount === 1 ? "" : "s"}
            </button>
          </div>

          <div className="ia-bulk-bar">
            <button type="button" className="ia-bulk-btn" onClick={() => toggleAllSelected(true)}>
              Select All
            </button>
            <button type="button" className="ia-bulk-btn" onClick={() => toggleAllSelected(false)}>
              Select None
            </button>
            <button type="button" className="ia-bulk-btn" onClick={verifyAllSelected}>
              <CheckSquare size={12} /> Verify Selected
            </button>
            <button type="button" className="ia-bulk-btn" onClick={() => expandCollapseAll(true)}>
              Expand All
            </button>
            <button type="button" className="ia-bulk-btn" onClick={() => expandCollapseAll(false)}>
              Collapse All
            </button>

            <div className="ia-bulk-inline">
              <input
                type="number"
                step=".01"
                title="Bulk Marks"
                placeholder="Marks"
                value={bulkMarks}
                onChange={(e) => setBulkMarks(e.target.value)}
              />
              <input
                type="number"
                step=".01"
                title="Bulk Negative Marks"
                placeholder="-Marks"
                value={bulkNegMarks}
                onChange={(e) => setBulkNegMarks(e.target.value)}
              />
              <select value={bulkDifficulty} onChange={(e) => setBulkDifficulty(e.target.value)} title="Bulk Difficulty">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <button type="button" className="ia-bulk-btn" onClick={applyBulkSettings}>
                Apply to Selected
              </button>
            </div>
          </div>

          {preview.map((q, index) => {
            const open = !!openRows[q.temp_id];
            return (
              <article className={`ia-draft-card ${q.verification_status !== "verified" ? "needs-review" : ""}`} key={q.temp_id}>
                <div className="ia-draft-head">
                  <input
                    type="checkbox"
                    checked={q.selected}
                    onChange={(e) => patchQuestion(q.temp_id, { selected: e.target.checked })}
                  />
                  <b>Q{index + 1}</b>
                  <span className="ia-draft-question">{q.question_text || "Untitled question (click to edit)"}</span>
                  <span className={q.verification_status === "verified" ? "verified" : "needs"}>
                    {q.verification_status === "verified" ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}{" "}
                    {q.verification_status.replace("_", " ")}
                  </span>
                  <button
                    type="button"
                    className="ia-draft-toggle"
                    title="Move Up"
                    disabled={index === 0}
                    onClick={() => moveQuestion(index, -1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="ia-draft-toggle"
                    title="Move Down"
                    disabled={index === preview.length - 1}
                    onClick={() => moveQuestion(index, 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="ia-draft-toggle"
                    title="Duplicate Question"
                    onClick={() => duplicateQuestion(index)}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="ia-draft-toggle"
                    title={open ? "Collapse" : "Edit Question"}
                    onClick={() => setOpenRows((v) => ({ ...v, [q.temp_id]: !open }))}
                  >
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  <button
                    type="button"
                    className="ia-draft-toggle"
                    title="Delete Question"
                    onClick={() => setPreview((rows) => rows.filter((x) => x.temp_id !== q.temp_id))}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {open && (
                  <div className="ia-draft-editor">
                    {(q.question_type === "paragraph_based" || q.paragraph_text) && (
                      <div className="ia-field full">
                        <label>Reading Passage / Paragraph Context</label>
                        <textarea
                          className="ia-textarea"
                          value={q.paragraph_text || ""}
                          onChange={(e) => patchQuestion(q.temp_id, { paragraph_text: e.target.value })}
                        />
                      </div>
                    )}

                    <div className="ia-field full">
                      <label>Question Text</label>
                      <textarea
                        className="ia-textarea"
                        value={q.question_text}
                        onChange={(e) => patchQuestion(q.temp_id, { question_text: e.target.value })}
                      />
                    </div>

                    <div className="ia-form-grid">
                      <div className="ia-field">
                        <label>Type</label>
                        <select
                          className="ia-select"
                          value={q.question_type}
                          onChange={(e) => patchQuestion(q.temp_id, { question_type: e.target.value })}
                        >
                          {TYPES.filter(([v]) => v !== "mixed").map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="ia-field">
                        <label>Difficulty</label>
                        <select
                          className="ia-select"
                          value={q.difficulty || "medium"}
                          onChange={(e) => patchQuestion(q.temp_id, { difficulty: e.target.value })}
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                      </div>
                      <div className="ia-field">
                        <label>Marks</label>
                        <input
                          className="ia-input"
                          type="number"
                          step=".01"
                          value={q.marks}
                          onChange={(e) => patchQuestion(q.temp_id, { marks: Number(e.target.value) || 0 })}
                        />
                      </div>
                      <div className="ia-field">
                        <label>Negative Marks</label>
                        <input
                          className="ia-input"
                          type="number"
                          step=".01"
                          value={q.negative_marks}
                          onChange={(e) => patchQuestion(q.temp_id, { negative_marks: Number(e.target.value) || 0 })}
                        />
                      </div>
                      <div className="ia-field">
                        <label>Subject</label>
                        <input
                          className="ia-input"
                          value={q.subject || ""}
                          onChange={(e) => patchQuestion(q.temp_id, { subject: e.target.value })}
                        />
                      </div>
                      <div className="ia-field">
                        <label>Topic</label>
                        <input
                          className="ia-input"
                          value={q.topic || ""}
                          onChange={(e) => patchQuestion(q.temp_id, { topic: e.target.value })}
                        />
                      </div>
                      <div className="ia-field">
                        <label>Verification</label>
                        <select
                          className="ia-select"
                          value={q.verification_status}
                          onChange={(e) =>
                            patchQuestion(q.temp_id, {
                              verification_status: e.target.value as "verified" | "needs_verification",
                            })
                          }
                        >
                          <option value="needs_verification">Needs Verification</option>
                          <option value="verified">Verified</option>
                        </select>
                      </div>
                    </div>

                    {q.options.length > 0 && (
                      <div>
                        <div className="ia-draft-options">
                          {q.options.map((o, i) => (
                            <div key={i}>
                              <input
                                type={q.question_type === "mcq_multiple" ? "checkbox" : "radio"}
                                name={`correct-${q.temp_id}`}
                                checked={o.is_correct}
                                onChange={() => setCorrect(q.temp_id, i)}
                              />
                              <span>{o.option_key}</span>
                              <input
                                value={o.option_text}
                                placeholder={`Option ${o.option_key}`}
                                onChange={(e) => patchOption(q.temp_id, i, { option_text: e.target.value })}
                              />
                              <button
                                type="button"
                                className="ia-draft-toggle"
                                title="Remove Option"
                                disabled={q.options.length <= 2}
                                onClick={() => removeOption(q.temp_id, i)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                        {q.options.length < 6 && (
                          <button type="button" className="ia-bulk-btn" onClick={() => addOption(q.temp_id)}>
                            <Plus size={12} /> Add Option
                          </button>
                        )}
                      </div>
                    )}

                    {q.question_type === "fill_blank" && (
                      <div className="ia-field">
                        <label>Correct Answer</label>
                        <input
                          className="ia-input"
                          value={q.answer_text || ""}
                          onChange={(e) => patchQuestion(q.temp_id, { answer_text: e.target.value })}
                        />
                      </div>
                    )}
                    {q.question_type === "numeric_answer" && (
                      <div className="ia-form-grid">
                        <div className="ia-field">
                          <label>Correct Numeric Answer</label>
                          <input
                            className="ia-input"
                            type="number"
                            step="any"
                            value={q.answer_numeric ?? ""}
                            onChange={(e) =>
                              patchQuestion(q.temp_id, {
                                answer_numeric: e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                          />
                        </div>
                        <div className="ia-field">
                          <label>Tolerance ±</label>
                          <input
                            className="ia-input"
                            type="number"
                            step="any"
                            value={q.answer_tolerance ?? 0}
                            onChange={(e) =>
                              patchQuestion(q.temp_id, { answer_tolerance: Number(e.target.value) || 0 })
                            }
                          />
                        </div>
                      </div>
                    )}

                    <div className="ia-field full">
                      <label>Explanation / Solution</label>
                      <textarea
                        className="ia-textarea"
                        value={q.explanation || ""}
                        onChange={(e) => patchQuestion(q.temp_id, { explanation: e.target.value })}
                      />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
