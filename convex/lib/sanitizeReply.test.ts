import { describe, expect, it } from "vitest";
import { normalizeChatReply } from "./sanitizeReply";

describe("normalizeChatReply", () => {
  it("strips HTML table and br tags into normal readable text", () => {
    const raw =
      "<p>Here are your steps:</p><table><tr><th>Step</th><th>Action</th></tr><tr><td>1</td><td>Send legal notice<br>Keep receipt</td></tr></table>";
    const cleaned = normalizeChatReply(raw);
    expect(cleaned).not.toContain("<");
    expect(cleaned).not.toContain(">");
    expect(cleaned).toContain("Send legal notice");
    expect(cleaned).toContain("Keep receipt");
  });

  it("converts markdown pipe tables into clean normal bullet lines without separators", () => {
    const raw = [
      "| Stage | Timeline | Action |",
      "|---|---|---|",
      "| Legal Notice | 15 days | Demand refund in writing |",
      "| Civil Suit | Order XXXVII | File summary recovery suit |",
    ].join("\n");
    const cleaned = normalizeChatReply(raw);
    expect(cleaned).not.toContain("|---|");
    expect(cleaned).toContain("Legal Notice");
    expect(cleaned).toContain("Timeline: 15 days");
    expect(cleaned).toContain("Action: Demand refund in writing");
  });
});
