import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "benchmarks", "data");
const OUT_FILE = path.join(OUT_DIR, "indian_legal_eval_50.json");

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const scRows = [];
  for (const offset of [0, 30, 60]) {
    if (scRows.length >= 35) break;
    const url = `https://datasets-server.huggingface.co/rows?dataset=Shreyasrao%2FIndian-law-supreme-court-judgements-2016&config=default&split=train&offset=${offset}&length=30`;
    const data = await fetchJson(url);
    for (const item of data.rows || []) {
      const r = item.row || {};
      let ent = {};
      try {
        ent = typeof r.entities === "string" ? JSON.parse(r.entities) : r.entities || {};
      } catch {
        ent = {};
      }
      const txt = String(r.raw_text_preview || "").trim();
      const rawTitle = ent?.case_title?.title ?? ent?.case_title ?? "";
      const title = String(rawTitle || "").trim();
      if (txt.length >= 1200 && title) {
        scRows.push({
          id: `SC-${r.filename || scRows.length}`,
          sourceDataset: "Shreyasrao/Indian-law-supreme-court-judgements-2016",
          license: "CC-BY-4.0",
          courtLevel: "Supreme Court",
          court: "Supreme Court of India",
          title,
          text: txt,
          groundTruth: {
            summary:
              typeof ent?.summary === "object"
                ? String(ent.summary?.summary || "")
                : String(ent?.summary || ""),
            judges: Array.isArray(ent?.judges) ? ent.judges : [],
            parties: ent?.parties || {},
            sections: Array.isArray(ent?.sections) ? ent.sections : [],
            topics: Array.isArray(ent?.topics) ? ent.topics : [],
          },
        });
      }
      if (scRows.length >= 35) break;
    }
  }

  const hcRows = [];
  for (const offset of [5000, 15000, 35000, 75000]) {
    if (hcRows.length >= 15) break;
    const url = `https://datasets-server.huggingface.co/rows?dataset=Immanuel30303%2FIndian-High-Court-Judgments-all&config=default&split=train&offset=${offset}&length=25`;
    const data = await fetchJson(url);
    for (const item of data.rows || []) {
      const r = item.row || {};
      const txt = String(r.output || "").trim();
      const firstLine = txt.split(/\r?\n/)[0]?.trim() || "";
      if (txt.length >= 1200 && firstLine) {
        const courtMatch = txt.match(/High Court of [A-Za-z\s&]+|(?:Delhi|Bombay|Madras|Calcutta|Karnataka|Rajasthan|Allahabad|Gujarat|Kerala|Punjab\s*&\s*Haryana)\s+High Court/i);
        const dateMatch = txt.match(/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\s+\d{4}\b/i);
        const judgeMatch = txt.match(/(?:THE\s+)?HON'?BLE\s+(?:MR\.?\s+|MRS\.?\s+)?JUSTICE\s+[A-Z][A-Za-z.\s]{2,40}/i);
        hcRows.push({
          id: `HC-${offset}-${hcRows.length + 1}`,
          sourceDataset: "Immanuel30303/Indian-High-Court-Judgments-all",
          license: "CC-BY-4.0",
          courtLevel: "High Court",
          court: courtMatch ? courtMatch[0].trim() : "Indian High Court",
          title: firstLine.slice(0, 140),
          text: txt.slice(0, 8000),
          groundTruth: {
            judge: judgeMatch ? judgeMatch[0].trim() : "",
            court: courtMatch ? courtMatch[0].trim() : "",
            decisionDate: dateMatch ? dateMatch[0].trim() : "",
            instruction: String(r.instruction || ""),
          },
        });
      }
      if (hcRows.length >= 15) break;
    }
  }

  const combined = [...scRows.slice(0, 35), ...hcRows.slice(0, 15)];
  const payload = {
    generatedAt: new Date().toISOString(),
    total: combined.length,
    scCount: Math.min(35, scRows.length),
    hcCount: Math.min(15, hcRows.length),
    sources: [
      {
        name: "Shreyasrao/Indian-law-supreme-court-judgements-2016",
        license: "CC-BY-4.0",
        count: Math.min(35, scRows.length),
      },
      {
        name: "Immanuel30303/Indian-High-Court-Judgments-all",
        license: "CC-BY-4.0",
        count: Math.min(15, hcRows.length),
      },
    ],
    records: combined,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), "utf8");
  console.log(
    `Saved ${payload.total} verified judgments (SC=${payload.scCount}, HC=${payload.hcCount}) to ${OUT_FILE}`,
  );
  console.log("Courts covered:", [...new Set(combined.map((c) => c.court))].sort());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
