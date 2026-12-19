// Strips HTML tags and converts Markdown row/column tables into normal readable text/bullets.

function formatTableBlock(tableLines: string[]): string[] {
  const rows: string[][] = [];
  for (const rawLine of tableLines) {
    const trimmed = rawLine.trim();
    // Skip markdown alignment / separator rows like |---|---| or |:---:|---:|
    if (/^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(trimmed)) {
      continue;
    }
    const cells = trimmed
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    if (cells.length > 0) {
      rows.push(cells);
    }
  }

  if (rows.length === 0) return [];
  if (rows.length === 1) return [rows[0].join(" — ")];

  const headers = rows[0];
  const dataRows = rows.slice(1);

  return dataRows.map((cells) => {
    if (cells.length === 1) return `- ${cells[0]}`;
    if (headers.length === cells.length && headers.length > 1) {
      const first = cells[0];
      const rest = cells
        .slice(1)
        .map((val, idx) => `${headers[idx + 1]}: ${val}`)
        .join(" · ");
      return `- **${first.replace(/\*\*/g, "")}** — ${rest}`;
    }
    return `- ${cells.join(" — ")}`;
  });
}

export function normalizeChatReply(raw: string): string {
  if (!raw) return "";

  const text = raw
    .replace(/\r\n/g, "\n")
    // Convert HTML line breaks and closing block tags to clean newlines
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(tr|p|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/t[dh]>\s*<t[dh][^>]*>/gi, " — ")
    .replace(/<\/?(strong|b)[^>]*>/gi, "**")
    .replace(/<\/?(table|thead|tbody|tfoot|tr|th|td|ul|ol|p|div|span|em|i|hr)[^>]*>/gi, "")
    // Remove any remaining stray HTML tags cleanly
    .replace(/<\/?[a-zA-Z][^>]*>/g, "");

  const lines = text.split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    const looksLikeTableRow =
      trimmed.startsWith("|") && (trimmed.match(/\|/g)?.length ?? 0) >= 2;

    if (looksLikeTableRow) {
      const tableBlock: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (t.startsWith("|") && (t.match(/\|/g)?.length ?? 0) >= 2) {
          tableBlock.push(t);
          i++;
        } else {
          break;
        }
      }
      out.push(...formatTableBlock(tableBlock));
      continue;
    }

    out.push(lines[i]);
    i++;
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
