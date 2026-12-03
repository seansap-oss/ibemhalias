"use client";

export interface BrowserOcrProgress {
  stage: string;
  currentPage: number;
  totalPages: number;
}

export async function runImageOcrInBrowser(
  file: File,
  onProgress?: (p: BrowserOcrProgress) => void
): Promise<string> {
  onProgress?.({ stage: "Loading OCR engine...", currentPage: 1, totalPages: 1 });
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    onProgress?.({ stage: `Reading image ${file.name}...`, currentPage: 1, totalPages: 1 });
    const {
      data: { text },
    } = await worker.recognize(file);
    return (text || "").trim();
  } finally {
    await worker.terminate();
  }
}

export async function runPdfOcrInBrowser(
  file: File,
  options: { startPage?: number; endPage?: number; maxPages?: number } = {},
  onProgress?: (p: BrowserOcrProgress) => void
): Promise<{ text: string; pagesOcred: number; totalPages: number }> {
  onProgress?.({ stage: "Loading PDF renderer & OCR engine...", currentPage: 0, totalPages: 1 });

  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const totalPages = doc.numPages || 1;
  const fromPage = Math.max(1, Math.min(totalPages, options.startPage || 1));
  const maxPages = options.maxPages ?? 20;
  const requestedEnd = options.endPage ? Math.min(totalPages, options.endPage) : totalPages;
  const toPage = Math.max(fromPage, Math.min(requestedEnd, fromPage + maxPages - 1));
  const pagesToProcess = toPage - fromPage + 1;

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  const pageTexts: string[] = [];

  try {
    for (let pageNum = fromPage; pageNum <= toPage; pageNum++) {
      onProgress?.({
        stage: `OCR scanning page ${pageNum} of ${toPage}...`,
        currentPage: pageNum - fromPage + 1,
        totalPages: pagesToProcess,
      });

      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;
      const {
        data: { text },
      } = await worker.recognize(canvas);

      const clean = (text || "").trim();
      if (clean) {
        pageTexts.push(`--- Page ${pageNum} ---\n${clean}`);
      }
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await worker.terminate();
  }

  return {
    text: pageTexts.join("\n\n").trim(),
    pagesOcred: pagesToProcess,
    totalPages,
  };
}
