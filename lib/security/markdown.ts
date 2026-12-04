export type MarkdownToken =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "italic"; value: string }
  | { kind: "code"; value: string };

const INLINE_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;

/**
 * Splits a single line of Markdown-like AI/chat text into safe JSX-renderable
 * tokens without ever interpreting raw HTML tags (prevents stored/reflected XSS).
 */
export function tokenizeSafeInlineMarkdown(line: string): MarkdownToken[] {
  const input = String(line ?? "");
  if (!input) return [];

  const tokens: MarkdownToken[] = [];
  let cursor = 0;

  for (const match of input.matchAll(INLINE_PATTERN)) {
    const idx = match.index ?? 0;
    if (idx > cursor) {
      tokens.push({ kind: "text", value: input.slice(cursor, idx) });
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**") && raw.length > 4) {
      tokens.push({ kind: "bold", value: raw.slice(2, -2) });
    } else if (raw.startsWith("`") && raw.endsWith("`") && raw.length > 2) {
      tokens.push({ kind: "code", value: raw.slice(1, -1) });
    } else if (raw.startsWith("*") && raw.endsWith("*") && raw.length > 2) {
      tokens.push({ kind: "italic", value: raw.slice(1, -1) });
    } else {
      tokens.push({ kind: "text", value: raw });
    }
    cursor = idx + raw.length;
  }

  if (cursor < input.length) {
    tokens.push({ kind: "text", value: input.slice(cursor) });
  }

  return tokens;
}
