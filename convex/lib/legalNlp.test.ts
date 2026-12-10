import { describe, expect, it } from "vitest";
import {
  analyzeContractDeterministic,
  extractLegalNer,
  extractTimelineIntelligence,
} from "./legalNlp";

describe("Phase 6 Legal NER, Contract Intelligence & Timeline NLP", () => {
  it("extracts Indian judges, advocates, courts, case numbers, citations, acts, money, and party relationships", () => {
    const sample = `IN THE HIGH COURT OF DELHI AT NEW DELHI
W.P.(C) No. 4821 of 2025
Coram: Hon'ble Justice R. K. Verma

Mr. Rajesh Sharma (Petitioner) vs State of NCT of Delhi & Anr. (Respondent)
Appearing for Petitioner: Adv. Meera Nair
Claiming compensation of INR 15,00,000 under Section 166 of the Motor Vehicles Act, 1988 read with Section 35 of the Consumer Protection Act, 2019.
Relied upon AIR 2019 SC 1234 and (2021) 5 SCC 266 before the District Consumer Commission on 14th November 2025.`;

    const ner = extractLegalNer(sample);
    expect(ner.courts.some((c) => /high court of delhi/i.test(c))).toBe(true);
    expect(ner.judges.some((j) => /justice r\.? k\.? verma/i.test(j))).toBe(true);
    expect(ner.advocates.some((a) => /meera nair/i.test(a))).toBe(true);
    expect(ner.caseNumbers.some((c) => /4821/.test(c))).toBe(true);
    expect(ner.legalCitations.length).toBeGreaterThanOrEqual(2);
    expect(ner.actsAndSections.some((a) => /166/.test(a))).toBe(true);
    expect(ner.monetaryAmounts.some((m) => /15,00,000/.test(m))).toBe(true);
    expect(ner.partyRelationships).toContain("Petitioner vs Respondent");
  });

  it("extracts chronological timeline events linked to source paragraphs and flags missing dates", () => {
    const text = `The tenant executed an informal lease arrangement for Flat 302 in Saket, New Delhi.

On 15-03-2026, the landlord issued a statutory notice under Section 106 TPA demanding arrears.

On 02/02/2026, the rent cheque bounced due to insufficient funds.

On 2026-04-10, Civil Suit No. 112/2026 was filed before the Saket District Court.`;

    const tl = extractTimelineIntelligence(text);
    expect(tl.events.length).toBe(3);
    // Chronological: 02/02/2026 -> 15-03-2026 -> 2026-04-10
    expect(tl.events[0].date).toBe("02/02/2026");
    expect(tl.events[1].date).toBe("15-03-2026");
    expect(tl.events[2].date).toBe("2026-04-10");
    expect(tl.events[0].paraRef).toMatch(/^Para \d+$/);
  });

  it("identifies contract clauses, unusual onerous terms, missing clauses, and risk indicators", () => {
    const contract = `COMMERCIAL LEASE AGREEMENT

1. The Lessee shall pay monthly rent of INR 50,000 within 7 days of each month.

2. Late payment shall attract a penalty interest of 36% per annum, and the Lessor may forfeit the entire security deposit at its sole discretion to terminate without any prior notice.`;

    const analysis = analyzeContractDeterministic(contract);
    expect(analysis.agreementType).toBe("Tenancy / Lease Agreement");
    expect(analysis.paymentTerms.length).toBeGreaterThan(0);
    expect(analysis.penalties.length).toBeGreaterThan(0);
    expect(analysis.unusualClauses.length).toBeGreaterThanOrEqual(1);
    expect(analysis.missingClauses).toContain("Confidentiality / DPDP Data Safeguard Clause");
    expect(analysis.missingClauses).toContain("Dispute Resolution, Arbitration Seat & Jurisdiction Clause");
    expect(analysis.riskLevel).toBe("High");
  });
});
