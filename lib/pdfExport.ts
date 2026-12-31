/**
 * Generates a print-ready formatted PDF report/draft via the browser's native Print-to-PDF engine.
 * Supports full Unicode (English + Devanagari Hindi) cleanly with NyayaSetu legal letterhead.
 */

export interface PdfSection {
  heading: string;
  body?: string;
  items?: string[];
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatParagraphs(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const clean = escapeHtml(line.replace(/\*\*/g, ""));
      return `<p>${clean}</p>`;
    })
    .join("");
}

export function exportFormattedPdf({
  title,
  subtitle,
  badge,
  sections,
  langCode = "en",
  dir = "ltr",
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  sections: PdfSection[];
  langCode?: string;
  dir?: "ltr" | "rtl";
}) {
  if (typeof window === "undefined") return;

  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) {
    window.print();
    return;
  }

  const sectionsHtml = sections
    .filter((s) => (s.body && s.body.trim()) || (s.items && s.items.length > 0))
    .map((s) => {
      const bodyHtml = s.body ? formatParagraphs(s.body) : "";
      const listHtml =
        s.items && s.items.length > 0
          ? `<ul>${s.items.map((item) => `<li>${escapeHtml(item.replace(/\*\*/g, ""))}</li>`).join("")}</ul>`
          : "";
      return `
        <section class="sec">
          <h2>${escapeHtml(s.heading)}</h2>
          ${bodyHtml}
          ${listHtml}
        </section>
      `;
    })
    .join("");

  const html = `<!doctype html>
<html lang="${escapeHtml(langCode)}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — KanoonKOSH</title>
  <style>
    @page { margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Gujarati", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Gurmukhi", "Noto Sans Oriya", "Noto Nastaliq Urdu", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      line-height: 1.55;
      margin: 0;
      padding: 24px;
      background: #ffffff;
    }
    .header {
      border-bottom: 2px solid #081a33;
      padding-bottom: 14px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .brand { font-size: 18px; font-weight: 900; color: #081a33; letter-spacing: -0.02em; }
    .brand span { color: #2563eb; }
    .badge {
      display: inline-block;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
    }
    h1 { font-size: 20px; margin: 10px 0 4px; color: #081a33; }
    .sub { font-size: 12px; color: #475569; margin: 0; }
    .sec {
      margin-bottom: 16px;
      padding: 12px 14px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      page-break-inside: avoid;
    }
    .sec h2 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #1e3a8a;
      margin: 0 0 8px;
    }
    p { margin: 0 0 6px; font-size: 13px; }
    ul { margin: 0; padding-left: 18px; }
    li { margin-bottom: 4px; font-size: 13px; }
    .footer {
      margin-top: 24px;
      border-top: 1px solid #cbd5e1;
      padding-top: 10px;
      font-size: 11px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Kanoon<span>KOSH</span> · Indian Legal Intelligence</div>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ""}
    </div>
    ${badge ? `<div class="badge">${escapeHtml(badge)}</div>` : ""}
  </div>
  ${sectionsHtml}
  <div class="footer">
    Generated on ${escapeHtml(new Date().toLocaleString("en-IN"))} via KanoonKOSH. Informational &amp; research assistance only — review with a qualified Bar Council advocate before formal court filing.
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
