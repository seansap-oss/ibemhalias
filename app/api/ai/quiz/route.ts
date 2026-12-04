import { NextRequest, NextResponse } from "next/server";
import { extractPdfTextAsync } from "@/lib/ai/pdf";
import { fetchYoutubeTranscript } from "@/lib/ai/youtube";
import { runWithFallback, extractJson } from "@/lib/ai/router";
import { SYSTEM_PROMPTS, buildUserPrompt } from "@/lib/ai/agents";
import { offlineQuiz } from "@/lib/ai/offline-fallback";
import { enforceApiRateLimit, requireLmsUser } from "@/lib/security/api-guard";

export const maxDuration = 60;

async function generateQuizFromScannedPdf(
  buffer: ArrayBuffer,
  count: number,
  topic: string
) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  // Gemini inlineData supports up to ~20MB; guard against huge files.
  if (buffer.byteLength > 15 * 1024 * 1024) return null;

  const base64 = Buffer.from(buffer).toString("base64");
  const prompt = buildUserPrompt("generate_quiz", {
    count,
    sourceType: "pdf",
    topic,
    sourceText:
      "Read the attached PDF document directly (including scanned pages or existing MCQs) and generate the requested JSON quiz.",
  });

  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPTS.generate_quiz }] },
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType: "application/pdf", data: base64 } },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  return extractJson(text);
}

export async function POST(request: NextRequest) {
  const limited = enforceApiRateLimit(request, "ai-quiz", 15, 60_000);
  if (limited) return limited;

  const actor = await requireLmsUser(["owner", "director", "admin", "instructor"]);
  if (!actor) {
    return NextResponse.json({ error: "Staff authentication required" }, { status: 401 });
  }

  const started = Date.now();

  try {
    const contentType = request.headers.get("content-type") || "";
    let sourceText = "";
    let topic = "General Studies";
    let count = 8;
    let sourceType = "text";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file") as File | null;
      count = Math.min(50, Math.max(1, Number(form.get("count") ?? 8)));
      topic = String(form.get("topic") ?? "General Studies").slice(0, 120);

      if (!file) {
        return NextResponse.json({ error: "No PDF file provided" }, { status: 400 });
      }
      if (file.size > 20 * 1024 * 1024) {
        return NextResponse.json({ error: "PDF must be under 20 MB" }, { status: 400 });
      }
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json(
          { error: "Only PDF files are supported on this endpoint" },
          { status: 400 }
        );
      }

      const buffer = await file.arrayBuffer();
      const parsed = await extractPdfTextAsync(buffer);
      sourceText = parsed.text;
      sourceType = "pdf";
      if (topic === "General Studies") topic = file.name.replace(/\.pdf$/i, "");

      if (!sourceText || sourceText.split(/\s+/).length < 20) {
        const multimodalQuiz = await generateQuizFromScannedPdf(buffer, count, topic).catch(
          () => null
        );
        if (multimodalQuiz) {
          return NextResponse.json({
            success: true,
            sourceType: "pdf",
            topic,
            quiz: multimodalQuiz,
            servedBy: "gemini-2.5-flash (multimodal-pdf)",
            degraded: false,
            latencyMs: Date.now() - started,
          });
        }

        return NextResponse.json(
          {
            success: false,
            error: "Could not extract readable text from this PDF",
            detail:
              "The PDF appears to be scanned or image-based and multimodal OCR was unavailable. Try pasting the text/MCQs directly in the Text / MCQ tab.",
            pages: parsed.pages,
            extractionMethod: parsed.method,
          },
          { status: 422 }
        );
      }
    } else {
      const body = await request.json();
      count = Number(body.count ?? 8);
      topic = String(body.topic ?? "General Studies");

      if (body.youtubeUrl) {
        const yt = await fetchYoutubeTranscript(String(body.youtubeUrl));
        if (!yt.transcript) {
          return NextResponse.json(
            { success: false, error: "No captions available for this video" },
            { status: 422 }
          );
        }
        sourceText = yt.transcript;
        sourceType = "youtube";
        if (topic === "General Studies") topic = yt.title;
      } else {
        sourceText = String(body.sourceText ?? body.text ?? "");
        sourceType = "text";
      }
    }

    if (!sourceText.trim()) {
      return NextResponse.json({ error: "No source text to work with" }, { status: 400 });
    }

    const run = await runWithFallback(
      SYSTEM_PROMPTS.generate_quiz,
      buildUserPrompt("generate_quiz", { count, sourceType, topic, sourceText }),
      { jsonMode: true }
    );

    const quiz = run.degraded
      ? offlineQuiz(sourceText, count, topic)
      : extractJson(run.text) ?? offlineQuiz(sourceText, count, topic);

    return NextResponse.json({
      success: true,
      sourceType,
      topic,
      wordCount: sourceText.split(/\s+/).length,
      quiz,
      servedBy: run.degraded ? "Ibemhal Deterministic Engine" : run.servedBy,
      servedByTier: run.degraded ? 6 : run.servedByTier,
      degraded: run.degraded,
      trace: run.trace,
      elapsedMs: Date.now() - started,
    });
  } catch (error) {
    console.error("[ai/quiz] error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Quiz generation failed",
        detail: error instanceof Error ? error.message : "unknown",
      },
      { status: 500 }
    );
  }
}
