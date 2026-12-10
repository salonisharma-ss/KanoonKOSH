import { describe, expect, it } from "vitest";
import {
  compareAdvocateNames,
  computeVerificationDecision,
  extractDocumentIntelligenceSignals,
} from "./barCheck";

describe("AI Advocate Verification & Bar Council Decision Engine", () => {
  it("classifies exact match + active official Bar Council record as Verified (high confidence)", () => {
    const nameCheck = compareAdvocateNames("Adv. Arvind Singh Rathore", "Arvind Singh Rathore");
    expect(nameCheck.classification).toBe("exact");
    expect(nameCheck.score).toBe(100);

    const res = computeVerificationDecision({
      missingFields: [],
      duplicateSignals: [],
      tamperingSignals: [],
      expiredDocuments: [],
      nameComparison: nameCheck,
      officialRecord: {
        sourceAvailable: true,
        enrolmentExists: true,
        officialName: "Arvind Singh Rathore",
        officialStatus: "active",
        councilMatches: true,
        yearMatches: true,
        aibeCopConfirmed: true,
      },
    });

    expect(res.decision).toBe("verified");
    expect(res.confidenceScore).toBeGreaterThanOrEqual(90);
    expect(res.discrepancies).toHaveLength(0);
  });

  it("flags minor name spelling/initial variation for manual review", () => {
    const nameCheck = compareAdvocateNames("R. K. Sharma", "Rajesh Kumar Sharma");
    expect(nameCheck.classification).toBe("minor_variation");

    const res = computeVerificationDecision({
      missingFields: [],
      duplicateSignals: [],
      tamperingSignals: [],
      expiredDocuments: [],
      nameComparison: nameCheck,
      officialRecord: {
        sourceAvailable: true,
        enrolmentExists: true,
        officialName: "Rajesh Kumar Sharma",
        officialStatus: "active",
        councilMatches: true,
        yearMatches: true,
      },
    });

    expect(res.decision).toBe("needs_review");
    expect(res.discrepancies.length).toBeGreaterThan(0);
  });

  it("detects suspended/removed official status or duplicate certificates as Verification Failed", () => {
    const nameCheck = compareAdvocateNames("Meera Nair", "Meera Nair");
    const suspendedRes = computeVerificationDecision({
      missingFields: [],
      duplicateSignals: [],
      tamperingSignals: [],
      expiredDocuments: [],
      nameComparison: nameCheck,
      officialRecord: {
        sourceAvailable: true,
        enrolmentExists: true,
        officialName: "Meera Nair",
        officialStatus: "suspended",
        councilMatches: true,
        yearMatches: true,
      },
    });
    expect(suspendedRes.decision).toBe("verification_failed");

    const duplicateRes = computeVerificationDecision({
      missingFields: [],
      duplicateSignals: ["Duplicate certificate uploaded"],
      tamperingSignals: [],
      expiredDocuments: [],
      nameComparison: nameCheck,
    });
    expect(duplicateRes.decision).toBe("verification_failed");
  });

  it("returns Unable to Verify when official machine-readable source is unavailable", () => {
    const nameCheck = compareAdvocateNames("Rohan Deshmukh", "Rohan Deshmukh");
    const res = computeVerificationDecision({
      missingFields: [],
      duplicateSignals: [],
      tamperingSignals: [],
      expiredDocuments: [],
      nameComparison: nameCheck,
      officialRecord: {
        sourceAvailable: false,
        enrolmentExists: false,
        councilMatches: false,
        yearMatches: false,
      },
    });
    expect(res.decision).toBe("unable_to_verify");
  });

  it("extracts enrolment number, certificate number, and suspicious alteration signals from document text", () => {
    const signals = extractDocumentIntelligenceSignals({
      barCertText:
        "BAR COUNCIL OF RAJASTHAN Enrolment No: R/2045/2018 Certificate No: BCR-88910 dated 14-07-2018",
      applicantName: "Arvind Singh Rathore",
      enrolmentNo: "R/2045/2018",
      stateBarCouncil: "Bar Council of Rajasthan",
    });
    expect(signals.extractedEnrolmentNo).toBe("R/2045/2018");
    expect(signals.extractedCertificateNo).toBe("BCR-88910");
    expect(signals.tamperingSignals).toHaveLength(0);

    const tampered = extractDocumentIntelligenceSignals({
      barCertText: "Sample Certificate R/9999/2010 edited by Photoshop",
      applicantName: "Test Advocate",
      enrolmentNo: "R/1111/2020",
    });
    expect(tampered.tamperingSignals.length).toBeGreaterThanOrEqual(2);
  });
});
