function inflateRawSafe(bytes: Uint8Array): Uint8Array | null {
  try {
    const zlib = require("zlib") as typeof import("zlib");
    return new Uint8Array(zlib.inflateSync(Buffer.from(bytes)));
  } catch {
    try {
      const zlib = require("zlib") as typeof import("zlib");
      return new Uint8Array(zlib.inflateRawSync(Buffer.from(bytes)));
    } catch {
      return null;
    }
  }
}

function decodePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, " ")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\(\d{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextFromContentStream(content: string): string {
  const out: string[] = [];

  const tjArray = /\[((?:[^\[\]\\]|\\.)*)\]\s*TJ/g;
  let m: RegExpExecArray | null;
  while ((m = tjArray.exec(content)) !== null) {
    const inner = m[1];
    const parts = inner.match(/\(((?:[^()\\]|\\.)*)\)/g) || [];
    const joined = parts.map((p) => decodePdfString(p.slice(1, -1))).join("");
    if (joined.trim()) out.push(joined);
  }

  const tjSimple = /\(((?:[^()\\]|\\.)*)\)\s*Tj/g;
  while ((m = tjSimple.exec(content)) !== null) {
    const t = decodePdfString(m[1]);
    if (t.trim()) out.push(t);
  }

  return out.join(" ");
}

export interface PdfExtractionResult {
  text: string;
  pages: number;
  method: "pdfjs" | "flate" | "raw" | "none";
  textPages: number;
  imageOnlyPages: number;
  ocrLayerDetected: boolean;
  needsOcr: boolean;
}

export async function extractPdfTextAsync(
  buffer: ArrayBuffer,
  options: { startPage?: number; endPage?: number; includePageMarkers?: boolean } = {}
): Promise<PdfExtractionResult> {
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useWorkerFetch: false,
      useSystemFonts: true,
    });
    const doc = await loadingTask.promise;
    const totalPages = doc.numPages || 1;
    const fromPage = Math.max(1, Math.min(totalPages, options.startPage || 1));
    const toPage = Math.max(fromPage, Math.min(totalPages, options.endPage || totalPages));

    const pageTexts: string[] = [];
    let textPages = 0;
    let imageOnlyPages = 0;

    for (let pageNum = fromPage; pageNum <= toPage; pageNum++) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = (content.items as Array<{ str?: string }>)
        .map((item) => item.str || "")
        .filter(Boolean);
      const pageText = strings.join(" ").replace(/\s+/g, " ").trim();

      if (pageText.length >= 25) {
        textPages += 1;
        pageTexts.push(
          options.includePageMarkers ? `--- Page ${pageNum} ---\n${pageText}` : pageText
        );
      } else {
        imageOnlyPages += 1;
        if (pageText.length > 0) {
          pageTexts.push(
            options.includePageMarkers ? `--- Page ${pageNum} ---\n${pageText}` : pageText
          );
        }
      }
    }

    const combined = pageTexts.join("\n\n").trim();
    const checkedPages = toPage - fromPage + 1;
    const wordCount = combined ? combined.split(/\s+/).length : 0;
    const ocrLayerDetected = textPages > 0 && wordCount >= 15;
    const needsOcr =
      combined.length === 0 ||
      wordCount < 20 ||
      (imageOnlyPages > 0 && textPages / Math.max(1, checkedPages) < 0.5);

    if (combined.length > 0) {
      return {
        text: combined.slice(0, 600_000),
        pages: totalPages,
        method: "pdfjs",
        textPages,
        imageOnlyPages,
        ocrLayerDetected,
        needsOcr,
      };
    }

    return {
      text: "",
      pages: totalPages,
      method: "none",
      textPages: 0,
      imageOnlyPages: checkedPages,
      ocrLayerDetected: false,
      needsOcr: true,
    };
  } catch {
    // Fall back to lightweight stream parser below.
  }

  const fallback = extractPdfText(buffer);
  const wordCount = fallback.text ? fallback.text.split(/\s+/).length : 0;
  return {
    ...fallback,
    textPages: wordCount >= 15 ? fallback.pages : 0,
    imageOnlyPages: wordCount >= 15 ? 0 : fallback.pages,
    ocrLayerDetected: wordCount >= 15,
    needsOcr: wordCount < 20,
  };
}

export function extractPdfText(buffer: ArrayBuffer): {
  text: string;
  pages: number;
  method: "flate" | "raw" | "none";
} {
  const bytes = new Uint8Array(buffer);
  const latin = Buffer.from(bytes).toString("latin1");

  const pages = (latin.match(/\/Type\s*\/Page[^s]/g) || []).length || 1;

  const collected: string[] = [];
  let method: "flate" | "raw" | "none" = "none";

  const streamRe = /stream\r?\n?/g;
  let match: RegExpExecArray | null;
  const positions: number[] = [];
  while ((match = streamRe.exec(latin)) !== null) {
    positions.push(match.index + match[0].length);
  }

  for (const start of positions) {
    const end = latin.indexOf("endstream", start);
    if (end === -1) continue;

    const slice = bytes.subarray(start, end);
    const inflated = inflateRawSafe(slice);

    if (inflated) {
      const content = Buffer.from(inflated).toString("latin1");
      const text = extractTextFromContentStream(content);
      if (text.trim()) {
        collected.push(text);
        method = "flate";
      }
    } else {
      const content = latin.slice(start, end);
      const text = extractTextFromContentStream(content);
      if (text.trim()) {
        collected.push(text);
        if (method === "none") method = "raw";
      }
    }
  }

  const text = collected
    .join("\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { text, pages, method };
}
