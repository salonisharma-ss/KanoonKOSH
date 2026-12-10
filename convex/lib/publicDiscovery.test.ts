import { describe, expect, it } from "vitest";
import {
  classifyReliability,
  detectDuplicatePublicListing,
  isRecordOutdated,
  normalizePersonName,
  normalizePublicAdvocateRecord,
  OUTDATED_RECORD_THRESHOLD_MS,
  parseApprovedSourcePayload,
} from "./publicDiscovery";

describe("publicDiscovery helpers", () => {
  it("normalizes honorifics and punctuation for person matching", () => {
    expect(normalizePersonName("Adv. Rajesh Kumar Sharma")).toBe("rajesh kumar sharma");
    expect(normalizePersonName("Smt. Meera Nair-Patel")).toBe("meera nair patel");
  });

  it("normalizes record fields and generates deterministic content hash", () => {
    const a = normalizePublicAdvocateRecord(
      {
        fullName: "Adv. Priya Deshmukh",
        state: "Maharashtra",
        city: "Pune",
        enrolmentNo: " mah/1234/2015 ",
        courts: ["Bombay High Court", "Bombay High Court ", "Pune District Court"],
        practiceAreas: ["Civil Law", "Property"],
      },
      1_700_000_000_000,
    );
    const b = normalizePublicAdvocateRecord(
      {
        fullName: "Priya Deshmukh",
        state: "maharashtra",
        city: "pune",
        enrolmentNo: "MAH/1234/2015",
        courts: ["Bombay High Court", "Pune District Court"],
        practiceAreas: ["Civil Law", "Property"],
      },
      1_700_000_000_000,
    );
    expect(a.enrolmentNo).toBe("MAH/1234/2015");
    expect(a.courts).toEqual(["Bombay High Court", "Pune District Court"]);
    expect(a.contentHash).toBe(b.contentHash);
  });

  it("detects duplicates by enrolment number or normalized name + city + state", () => {
    const existing = [
      {
        _id: "rec_1",
        normalizedName: "rajesh sharma",
        state: "Rajasthan",
        city: "Jaipur",
        enrolmentNo: "R/101/2014",
        status: "active",
      },
    ];
    const dupByEnrol = detectDuplicatePublicListing(
      {
        normalizedName: "r k sharma",
        state: "Rajasthan",
        city: "Jodhpur",
        enrolmentNo: "r/101/2014",
      },
      existing,
    );
    expect(dupByEnrol?._id).toBe("rec_1");

    const dupByIdentity = detectDuplicatePublicListing(
      {
        normalizedName: "rajesh sharma",
        state: "rajasthan",
        city: "jaipur",
        enrolmentNo: undefined,
      },
      existing,
    );
    expect(dupByIdentity?._id).toBe("rec_1");

    const noDupIfRemoved = detectDuplicatePublicListing(
      {
        normalizedName: "rajesh sharma",
        state: "Rajasthan",
        city: "Jaipur",
        enrolmentNo: "R/101/2014",
      },
      [{ ...existing[0], status: "removed" }],
    );
    expect(noDupIfRemoved).toBeNull();
  });

  it("flags outdated records and classifies reliability", () => {
    const now = 1_800_000_000_000;
    expect(isRecordOutdated(now - OUTDATED_RECORD_THRESHOLD_MS - 1, now)).toBe(true);
    expect(isRecordOutdated(now - 10_000, now)).toBe(false);
    expect(classifyReliability(88)).toBe("high");
    expect(classifyReliability(65)).toBe("medium");
    expect(classifyReliability(30)).toBe("low");
  });

  it("parses JSON and pipe-delimited approved source payloads safely", () => {
    const jsonRes = parseApprovedSourcePayload(
      JSON.stringify({
        records: [
          {
            fullName: "Adv. Kavita Rao",
            state: "Karnataka",
            city: "Bengaluru",
            enrolmentNo: "KAR/881/2016",
            courts: ["Karnataka High Court"],
          },
          { fullName: "", state: "Karnataka", city: "Bengaluru" },
        ],
      }),
      { state: "Karnataka" },
    );
    expect(jsonRes.records).toHaveLength(1);
    expect(jsonRes.errors).toHaveLength(1);

    const pipeRes = parseApprovedSourcePayload(
      "Adv. Vikram Bedi | Delhi | New Delhi | D/552/2012 | Delhi High Court;Patiala House | Criminal;Bail | Chamber 42, Tis Hazari | +91-11-23900000 | https://delhibar.example/42",
      { state: "Delhi" },
    );
    expect(pipeRes.records[0].courts).toEqual(["Delhi High Court", "Patiala House"]);
    expect(pipeRes.records[0].originalListingUrl).toBe("https://delhibar.example/42");
  });
});
