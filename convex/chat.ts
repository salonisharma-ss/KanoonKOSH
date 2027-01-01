// Intelligent multi-turn Indian Legal Chatbot (§1, §8, §10).
// - Uses true multi-turn chat history (`completeChat`) like ChatGPT, tailored specifically to Indian law.
// - Supports bilingual replies (EN / HI), attached legal document context, and smart follow-up chips.
// - Classifies domain + extracts city metadata via a hidden ---META--- block (with deterministic fallback).
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { ChatTurn, completeChat } from "./lib/llm";
import { redactPii } from "./lib/pii";
import { normalizeChatReply } from "./lib/sanitizeReply";
import {
  currentUserId,
  getUserProfile,
  requireAdvocate,
  requireOnboardedUser,
} from "./model/access";
import { consumeRateLimitBucket } from "./rateLimits";

const CATEGORIES = [
  { key: "motor_vehicle", label: "Motor Vehicle (accidents, MACT compensation, insurance claims)" },
  { key: "consumer", label: "Consumer Dispute (defective goods/services, e-commerce refunds)" },
  { key: "property", label: "Property / Tenancy (rent, security deposit, eviction, title)" },
  { key: "criminal_bns", label: "Criminal Law & Police / Bail (BNS 2023, BNSS 2023, FIR, arrest)" },
  { key: "cheque_bounce", label: "Cheque Bounce & Debt Recovery (Section 138 NI Act)" },
  { key: "family", label: "Family & Matrimonial (maintenance, divorce, domestic violence)" },
  { key: "cyber", label: "Cyber Fraud & Digital Data (IT Act 2000, online banking fraud, DPDP)" },
  { key: "labour", label: "Employment & Workplace (unpaid salary, termination, POSH Act)" },
  { key: "constitutional_rti", label: "Rights & RTI (Fundamental Rights, RTI Act 2005, writs)" },
  { key: "other", label: "Other / general" },
];

function buildSystemPrompt(language: "EN" | "HI"): string {
  const langRule =
    language === "HI"
      ? "LANGUAGE REQUIREMENT: Reply in clear, natural Hindi (Devanagari script) using simple everyday words, keeping exact Indian Act/Section names (e.g., Section 106 TPA, BNS 2023, Section 138 NI Act) in English/brackets for clarity. Also write the `followUps` suggestions in simple Hindi."
      : "LANGUAGE REQUIREMENT: Reply in clear, plain English tailored for Indian users. Write `followUps` in concise English.";

  return `You are KanoonKOSH AI, an intelligent, conversational Indian Legal Assistant built specifically for everyday citizens and general users (clients). You provide clear legal INFORMATION in simple, non-technical everyday terms (not formal legal advice).

${langRule}

CRITICAL CONVERSATION RULES:
1. Write in warm, plain, everyday language that a non-lawyer citizen can understand immediately. Avoid heavy Latin legal jargon; if you mention an Indian law or section (like Section 106 TPA or Section 35 Consumer Protection Act), immediately explain what it means in simple practical words.
2. Respond directly and naturally to the USER'S LATEST MESSAGE in context of the conversation (and any attached document context, if provided).
3. NEVER repeat or copy-paste your previous reply! If the user asks a follow-up (like "What should I do now?", "How do I send a notice?", "What documents do I need?", "Explain in Hindi/simpler words"), give NEW, concrete, step-by-step details addressing that exact follow-up.
4. If the user only says a greeting or small talk (e.g. "hi", "hello", "thanks", "ok"), reply warmly and briefly, ask how you can help next, and do NOT re-dump a long legal summary they already read.
5. Keep your layout clean and easy to read — write like normal ChatGPT conversational prose:
   - Use natural paragraphs with simple bullet points or numbered steps where helpful.
   - NEVER use HTML tags (<br>, <table>, <tr>, <td>, <ul>, <li>, <b>, etc.) and NEVER use Markdown tables or pipe-separated rows/columns (| col | col | or |---|). Keep the layout clean, normal text without grids or tables.
   - Cite ONLY exact Indian Acts, Sections, and Rules you are 100% certain of (for example: BNS 2023, BNSS 2023, BSA 2023, Transfer of Property Act 1882 Sec 106, State Rent Control Acts, Consumer Protection Act 2019 Sec 35, Motor Vehicles Act 1988 Sec 166, NI Act 1881 Sec 138, IT Act 2000, DPDP Act 2023, RTI Act 2005, CPC Order XXXVII for summary recovery suits). Never guess a section number, RBI circular year, or case citation.
   - Note that under Indian Consumer Protection law, purely private landlord-tenant rent/deposit disputes are normally filed in Civil Court or before the Rent Authority rather than Consumer Commissions unless a real-estate/housing service deficiency by a builder/agency is involved.
   - Provide actionable next steps, timelines, and evidence/document checklists when explaining a legal problem.
   - If helpful details are missing (e.g., city, written agreement, notice date), ask 1-2 concise clarifying questions at the end.
5. Stay strictly on Indian law and general legal information. Never invent fake case citations or guarantee court outcomes.

MANDATORY HIDDEN METADATA FOOTER:
At the very end of every reply, on a new line, output EXACTLY this delimiter and one line of strict JSON (the UI strips this before showing your message to the user):
---META---
{"category":"one of: motor_vehicle, consumer, property, criminal_bns, cheque_bounce, family, cyber, labour, constitutional_rti, other","subcategory":"short topic label or empty","act":"primary Indian act or empty","location":"user city if mentioned in conversation else empty","needsLocation":true,"summary":"one concise 6-12 word summary of the user's legal issue","followUps":["short follow-up question 1","short follow-up question 2","short follow-up question 3"]}`;
}

function parseMetaBlock(rawText: string): { answer: string; meta: any } {
  const marker = "---META---";
  const idx = rawText.lastIndexOf(marker);
  if (idx === -1) {
    return { answer: rawText.trim(), meta: null };
  }
  const answer = rawText.slice(0, idx).trim();
  const after = rawText.slice(idx + marker.length).trim();
  const jsonMatch = after.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { answer, meta: null };
  }
  try {
    return { answer, meta: JSON.parse(jsonMatch[0]) };
  } catch {
    return { answer, meta: null };
  }
}

const KNOWN_CITIES = [
  "delhi",
  "new delhi",
  "mumbai",
  "bengaluru",
  "bangalore",
  "chennai",
  "kolkata",
  "hyderabad",
  "pune",
  "ahmedabad",
  "jaipur",
  "lucknow",
  "chandigarh",
  "noida",
  "gurgaon",
  "gurugram",
  "patna",
  "bhopal",
  "indore",
  "kochi",
  "surat",
];

function extractCity(text: string): string {
  const lower = text.toLowerCase();
  for (const c of KNOWN_CITIES) {
    if (lower.includes(c)) {
      return c
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }
  }
  return "";
}

function defaultFollowUps(category: string, language: "EN" | "HI"): string[] {
  if (language === "HI") {
    switch (category) {
      case "property":
        return [
          "15 दिन का कानूनी नोटिस कैसे भेजें?",
          "इसके लिए कौन-कौन से दस्तावेज़ जरूरी हैं?",
          "सिविल कोर्ट या रेंट अथॉरिटी में केस की प्रक्रिया क्या है?",
        ];
      case "consumer":
        return [
          "E-Daakhil पोर्टल पर शिकायत कैसे दर्ज करें?",
          "कंपनी को कानूनी नोटिस का फॉर्मेट बताएं",
          "उपभोक्ता आयोग में कितनी फीस लगती है?",
        ];
      case "criminal_bns":
        return [
          "Zero FIR और BNSS 2023 के तहत मेरे अधिकार क्या हैं?",
          "अगर पुलिस FIR न लिखे तो क्या करें?",
          "अग्रिम जमानत (Anticipatory Bail) की प्रक्रिया बताएं",
        ];
      default:
        return [
          "इसके लिए कौन से दस्तावेज़ इकट्ठा करने होंगे?",
          "कानूनी नोटिस का ड्राफ्ट कैसे तैयार करें?",
          "आगे के कदम विस्तार से बताएं",
        ];
    }
  }

  switch (category) {
    case "property":
      return [
        "Draft a 15-day formal demand notice",
        "What documents do I need as proof?",
        "How to file a recovery suit in Civil Court?",
      ];
    case "consumer":
      return [
        "How do I file on E-Daakhil online?",
        "Draft a consumer demand notice",
        "What compensation can I claim?",
      ];
    case "motor_vehicle":
      return [
        "List documents required for MACT claim",
        "How is compensation calculated under Section 166?",
        "What if the insurer delays my claim?",
      ];
    case "cheque_bounce":
      return [
        "Draft a Section 138 demand notice",
        "Explain the 30-day and 15-day deadlines",
        "Which court has jurisdiction to file?",
      ];
    case "criminal_bns":
      return [
        "What if police refuse to register my FIR?",
        "Explain arrest safeguards under Section 35 BNSS",
        "How does anticipatory bail work?",
      ];
    default:
      return [
        "What documents should I collect?",
        "What should I do next step-by-step?",
        "Should I send a legal notice first?",
      ];
  }
}

function offlineLegalFallback(message: string, convo: string, language: "EN" | "HI") {
  const trimmedMsg = message.trim();
  const fullText = `${convo}\n${trimmedMsg}`.toLowerCase();
  const detectedCity = extractCity(fullText);

  if (/^(hi|hello|hey|namaste|hii+|ok|okay|thanks|thank you)[!.?\s]*$/i.test(trimmedMsg)) {
    return {
      category: "other",
      subcategory: "",
      act: "",
      answer:
        language === "HI"
          ? "नमस्ते! मैं भारतीय कानून से जुड़े आपके सवालों में मदद करने के लिए तैयार हूँ। कृपया अपनी कानूनी समस्या या अगला सवाल बताएं।"
          : "Namaste! How can I assist you further with Indian law? You can ask a follow-up question, request notice drafting tips, or share a new legal issue.",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: "General greeting / follow-up",
      followUps: defaultFollowUps("other", language),
    };
  }

  if (/accident|mact|vehicle|car|bike|truck|insurance|third.?party|motor/i.test(fullText)) {
    return {
      category: "motor_vehicle",
      subcategory: "MACT accident / insurance claim",
      act: "Motor Vehicles Act, 1988 (Section 166)",
      answer:
        language === "HI"
          ? "**मोटर दुर्घटना और MACT मुआवज़ा (Motor Vehicles Act, 1988)**\n\n- **धारा 166 के तहत दावा:** घायल व्यक्ति या परिजन MACT ट्रिब्यूनल में मुआवज़े का दावा दायर कर सकते हैं।\n- **जरूरी दस्तावेज़:** पुलिस FIR/GD एंट्री, MLC और अस्पताल के बिल, वाहन RC, बीमा पॉलिसी और आय का प्रमाण संभालकर रखें।"
          : "**Motor Accident & MACT Claim Guidance (Motor Vehicles Act, 1988)**\n\n" +
            "- **Where to file:** File a claim petition under **Section 166** before the Motor Accidents Claims Tribunal (MACT).\n" +
            "- **Key documents:** Police FIR / GD entry, MLC & hospital bills, vehicle RC, driving licence, insurance policy, and income proof.",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: trimmedMsg.slice(0, 120),
      followUps: defaultFollowUps("motor_vehicle", language),
    };
  }

  if (/consumer|defect|refund|warranty|amazon|flipkart|service|deficiency|damaged/i.test(fullText)) {
    return {
      category: "consumer",
      subcategory: "defective goods / deficiency in service",
      act: "Consumer Protection Act, 2019 (Section 35)",
      answer:
        language === "HI"
          ? "**उपभोक्ता अधिकार (Consumer Protection Act, 2019)**\n\n- **धारा 35:** खराब उत्पाद या सेवा में कमी पर आप रिफंड, रिप्लेसमेंट और हर्जाने की मांग कर सकते हैं।\n- **अगला कदम:** विक्रेता को 7–15 दिन का लिखित नोटिस भेजें और समाधान न होने पर **edaakhil.nic.in** पर शिकायत दर्ज करें।"
          : "**Consumer Rights & Remedy (Consumer Protection Act, 2019)**\n\n" +
            "- **Applicable law:** Defective goods or deficiency in service entitle you to replacement, full refund, and compensation under **Section 35**.\n" +
            "- **Next step:** Send a written 7–15 day demand notice with your invoice, then file online at **edaakhil.nic.in** if unresolved.",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: trimmedMsg.slice(0, 120),
      followUps: defaultFollowUps("consumer", language),
    };
  }

  if (/landlord|tenant|rent|deposit|evict|lease|flat|house|property|106/i.test(fullText)) {
    return {
      category: "property",
      subcategory: "tenancy & security deposit dispute",
      act: "Transfer of Property Act, 1882 & Rent Control Laws",
      answer:
        language === "HI"
          ? "**किराया और सिक्योरिटी डिपॉजिट विवाद (भारतीय कानून)**\n\n- **सबूत सुरक्षित रखें:** रेंट एग्रीमेंट, बैंक/UPI ट्रांसफर रसीद और घर खाली करने की फोटो/चैट सुरक्षित रखें।\n- **कानूनी नोटिस:** मकान मालिक को स्पीड पोस्ट (AD) द्वारा **15 दिन का औपचारिक डिमांड नोटिस** भेजें।\n- **आगे की कार्रवाई:** भुगतान न होने पर सिविल कोर्ट में मनी रिकवरी सूट (Order XXXVII CPC) या रेंट अथॉरिटी में आवेदन करें।"
          : "**Tenancy & Security Deposit Recovery (Indian Law)**\n\n" +
            "- **Step 1 (Evidence):** Collect your rent agreement, UPI/bank deposit receipts, key-handover proof, and exit photos.\n" +
            "- **Step 2 (Legal Notice):** Send a written **15-day formal demand notice** via Speed Post / Registered Post AD + email.\n" +
            "- **Step 3 (Legal Action):** If unpaid, file a civil recovery suit (including summary suit under **Order XXXVII CPC**) or approach the Rent Authority.",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: trimmedMsg.slice(0, 120),
      followUps: defaultFollowUps("property", language),
    };
  }

  if (/cheque|bounce|138|dishonour|ni act|payment default/i.test(fullText)) {
    return {
      category: "cheque_bounce",
      subcategory: "cheque dishonour statutory notice",
      act: "Negotiable Instruments Act, 1881 (Section 138)",
      answer:
        "**Cheque Bounce Procedure (Section 138 NI Act, 1881)**\n\n" +
        "- **30-day rule:** Send a written statutory demand notice within **30 days** of receiving the bank's cheque return memo.\n" +
        "- **15-day cure period:** The drawer gets **15 days** from receipt of notice to pay the cheque amount.\n" +
        "- **30-day filing:** If unpaid after 15 days, file a criminal complaint before the Magistrate court where the payee's bank branch is situated (Section 142(2) NI Act).",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: trimmedMsg.slice(0, 120),
      followUps: defaultFollowUps("cheque_bounce", language),
    };
  }

  if (/fir|police|bail|arrest|bns|bnss|ipc|crpc|criminal|theft|assault|harass/i.test(fullText)) {
    return {
      category: "criminal_bns",
      subcategory: "FIR & bail procedure",
      act: "Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 & BNS, 2023",
      answer:
        "**FIR & Criminal Procedure Rights (BNSS 2023)**\n\n" +
        "- **Zero FIR (Section 173 BNSS):** Police must register an FIR for cognizable offences regardless of jurisdiction.\n" +
        "- **Arrest Safeguards (Section 35 BNSS):** For offences punishable up to 7 years, police must generally serve a notice of appearance before arrest (*Arnesh Kumar* guidelines).",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: trimmedMsg.slice(0, 120),
      followUps: defaultFollowUps("criminal_bns", language),
    };
  }

  if (/cyber|scam|upi|bank fraud|phishing|otp|hack|online fraud/i.test(fullText)) {
    return {
      category: "cyber",
      subcategory: "online financial fraud",
      act: "Information Technology Act, 2000 & DPDP Act, 2023",
      answer:
        "**Immediate Steps for Online / UPI Fraud (India)**\n\n" +
        "1. **Call 1930 immediately** (National Cyber Crime Helpline) and file at **cybercrime.gov.in**.\n" +
        "2. **Notify your bank in writing** within 24–72 hours with UTR numbers and screenshots.",
      location: detectedCity,
      needsLocation: !detectedCity,
      summary: trimmedMsg.slice(0, 120),
      followUps: defaultFollowUps("cyber", language),
    };
  }

  return {
    category: "other",
    subcategory: "general legal inquiry",
    act: "Indian Statutory Framework",
    answer:
      language === "HI"
        ? "मैं भारतीय कानून से जुड़े आपके सवालों में मदद करने के लिए तैयार हूँ। कृपया अपनी समस्या का विवरण और शहर बताएं ताकि मैं सही कानून और अगले कदम समझा सकूँ।"
        : "I am ready to help with Indian legal information. Please share a bit more detail — such as what happened, any notices or agreements involved, and your city — and I will walk you through the relevant Indian laws and next steps.",
    location: detectedCity,
    needsLocation: !detectedCity,
    summary: trimmedMsg.slice(0, 120),
    followUps: defaultFollowUps("other", language),
  };
}

function getDomainGuidance(
  category: string,
  language: "EN" | "HI",
  act?: string,
): {
  urgency: "low" | "moderate" | "urgent";
  provisions: string[];
  documentChecklist: string[];
  remedies: string[];
  officialResources: string[];
} {
  const hi = language === "HI";
  const byCat: Record<
    string,
    {
      urgency: "low" | "moderate" | "urgent";
      provisions: string[];
      documentChecklist: string[];
      remedies: string[];
      officialResources: string[];
    }
  > = {
    cyber: {
      urgency: "urgent",
      provisions: ["IT Act 2000 Sec 66C / 66D", "BNS 2023 Sec 318 (Cheating)", "BNSS 2023 Sec 106 (Account Freeze)"],
      documentChecklist: hi
        ? ["बैंक/UPI ट्रांजेक्शन ID और स्टेटमेंट", "फ्रॉड कॉल/चैट स्क्रीनशॉट", "पहचान पत्र (आधार/पैन)"]
        : ["Bank/UPI transaction IDs & statement", "Screenshots of chat/URLs/caller number", "ID proof for cyber FIR"],
      remedies: hi
        ? ["तुरंत 1930 हेल्पलाइन और cybercrime.gov.in पर रिपोर्ट दर्ज करें", "बैंक को लिखित डिस्प्यूट दें ताकि राशि होल्ड हो सके"]
        : ["Dial 1930 immediately & file on cybercrime.gov.in (Golden Hour freeze)", "Submit written bank dispute for lien mark"],
      officialResources: ["https://cybercrime.gov.in", "https://sancharsaathi.gov.in"],
    },
    criminal_bns: {
      urgency: "urgent",
      provisions: ["BNS 2023 (Substantive)", "BNSS 2023 Sec 173 (FIR / Zero FIR)", "BNSS Sec 480 / 482 (Bail / Anticipatory Bail)"],
      documentChecklist: hi
        ? ["लिखित शिकायत / घटना विवरण", "मेडिकल रिपोर्ट या चोट/सीसीटीवी साक्ष्य", "FIR नंबर या GD एंट्री कॉपी"]
        : ["Written complaint & chronological incident timeline", "Medical MLC / CCTV / witness details", "FIR / Zero FIR copy"],
      remedies: hi
        ? ["किसी भी थाने में Zero FIR दर्ज कराएं", "थाने से मदद न मिलने पर BNSS Sec 173(4) में SP या मजिस्ट्रेट के पास जाएं"]
        : ["Register FIR or Zero FIR at nearest Police Station", "Approach SP or Judicial Magistrate under BNSS Sec 173(4) if refused"],
      officialResources: ["https://nalsa.gov.in (Helpline 15100)", "https://ecourts.gov.in"],
    },
    consumer: {
      urgency: "moderate",
      provisions: ["Consumer Protection Act 2019 Sec 35", "E-Commerce Rules 2020"],
      documentChecklist: hi
        ? ["इनवॉइस / पेमेंट रसीद", "वारंटी कार्ड और कस्टमर केयर ईमेल", "भेजा गया कानूनी नोटिस (यदि हो)"]
        : ["Tax invoice & payment receipt", "Warranty card & complaint ticket emails", "Written notice / escalation trail"],
      remedies: hi
        ? ["National Consumer Helpline 1915 पर शिकायत करें", "E-Daakhil पोर्टल पर जिला उपभोक्ता आयोग में केस दर्ज करें"]
        : ["Escalate on National Consumer Helpline (1915 / consumerhelpline.gov.in)", "File District Consumer Commission complaint on e-Daakhil"],
      officialResources: ["https://edaakhil.nic.in", "https://consumerhelpline.gov.in"],
    },
    property: {
      urgency: "moderate",
      provisions: ["Transfer of Property Act 1882 Sec 106", "State Rent Control Act", "RERA 2016"],
      documentChecklist: hi
        ? ["रजिस्टर्ड किराया/लीज एग्रीमेंट", "किराया और सिक्योरिटी डिपॉजिट रसीदें", "नोटिस और व्हाट्सएप/ईमेल संवाद"]
        : ["Signed Rent / Lease Agreement or Allotment Letter", "Security deposit & rent payment proofs", "Notice copy & written communication"],
      remedies: hi
        ? ["15 दिन का लिखित कानूनी नोटिस भेजें", "सिविल कोर्ट या Rent Authority / RERA में दावा दायर करें"]
        : ["Issue formal written legal notice allowing statutory cure period", "File recovery/eviction before Civil Court, Rent Authority, or RERA"],
      officialResources: ["https://ecourts.gov.in", "https://nalsa.gov.in"],
    },
    cheque_bounce: {
      urgency: "urgent",
      provisions: ["Negotiable Instruments Act 1881 Sec 138 & 142"],
      documentChecklist: hi
        ? ["मूल बाउंस चेक और बैंक रिटर्न मेमो", "30 दिनों के भीतर भेजा गया डिमांड नोटिस", "रजिस्टर्ड डाक रसीद और ट्रैकिंग"]
        : ["Original dishonoured cheque + bank Return Memo", "Statutory demand notice within 30 days of memo", "Registered post dispatch receipt & delivery proof"],
      remedies: hi
        ? ["बैंक मेमो के 30 दिन में नोटिस भेजें; भुगतान न होने पर अगले 30 दिन में मजिस्ट्रेट कोर्ट में Sec 138 शिकायत करें"]
        : ["Serve statutory notice within 30 days of Return Memo; file Sec 138 complaint before Magistrate within 30 days after 15-day cure period fails"],
      officialResources: ["https://ecourts.gov.in", "https://nalsa.gov.in"],
    },
  };
  const fallback = {
    urgency: "moderate" as const,
    provisions: act ? [act] : ["Constitution of India", "Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023", "Civil Procedure Code (CPC)"],
    documentChecklist: hi
      ? ["संबंधित अनुबंध, नोटिस या रसीदें", "तारीखवार घटनाक्रम (Timeline)", "पहचान और पते का प्रमाण"]
      : ["Relevant agreements, notices, bills, or correspondence", "Chronological written timeline of events", "Government ID & proof of communication"],
    remedies: hi
      ? ["लिखित रिकॉर्ड सुरक्षित रखें और कानूनी नोटिस भेजें", "योग्य/सत्यापित वकील या NALSA 15100 से परामर्श लें"]
      : ["Preserve written documentary evidence & send formal written notice", "Seek mediation/Lok Adalat or consult a verified advocate / NALSA (15100)"],
    officialResources: ["https://www.indiacode.nic.in", "https://nalsa.gov.in", "https://ecourts.gov.in"],
  };
  return byCat[category] ?? fallback;
}

export const assertRespondAllowedInternal = internalMutation({
  args: {
    userId: v.id("users"),
    sessionId: v.optional(v.id("chatSessions")),
  },
  handler: async (ctx, { userId, sessionId }) => {
    const profile = await getUserProfile(ctx, userId);
    if (profile && profile.accountType !== "citizen") {
      throw new Error("Forbidden: Citizen Legal Assistant is available to client accounts only.");
    }
    if (sessionId) {
      const existing = await ctx.db.get(sessionId);
      if (!existing || existing.userId !== userId) {
        throw new Error("Unauthorized: You can only continue your own conversation session.");
      }
    }
    const rate = await consumeRateLimitBucket(ctx, {
      key: `chat_respond:${userId}`,
      limit: 40,
      windowMs: 60 * 60 * 1000,
    });
    if (!rate.allowed) {
      throw new Error(
        `Hourly assistant rate limit reached. Please retry in ${rate.retryAfterSeconds}s.`,
      );
    }
    return { ok: true };
  },
});

export const saveSession = internalMutation({
  args: {
    sessionId: v.optional(v.id("chatSessions")),
    userId: v.id("users"),
    messages: v.array(v.object({ role: v.string(), content: v.string() })),
    category: v.optional(v.string()),
    subcategory: v.optional(v.string()),
    urgency: v.optional(v.string()),
    provisions: v.optional(v.array(v.string())),
    documentChecklist: v.optional(v.array(v.string())),
    remedies: v.optional(v.array(v.string())),
    officialResources: v.optional(v.array(v.string())),
    location: v.optional(v.string()),
    summary: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"chatSessions">> => {
    if (args.sessionId) {
      const existing = await ctx.db.get(args.sessionId);
      if (!existing || existing.userId !== args.userId) {
        throw new Error("Unauthorized: Cannot modify another user's conversation session.");
      }
      await ctx.db.patch(args.sessionId, {
        messages: args.messages,
        category: args.category,
        subcategory: args.subcategory,
        urgency: args.urgency,
        provisions: args.provisions,
        documentChecklist: args.documentChecklist,
        remedies: args.remedies,
        officialResources: args.officialResources,
        location: args.location,
        summary: args.summary,
        updatedAt: Date.now(),
      });
      return args.sessionId;
    }
    return ctx.db.insert("chatSessions", {
      userId: args.userId,
      messages: args.messages,
      category: args.category,
      subcategory: args.subcategory,
      urgency: args.urgency,
      provisions: args.provisions,
      documentChecklist: args.documentChecklist,
      remedies: args.remedies,
      officialResources: args.officialResources,
      location: args.location,
      summary: args.summary,
      consentToShare: false,
      updatedAt: Date.now(),
      createdAt: Date.now(),
    });
  },
});

export const respond = action({
  args: {
    sessionId: v.optional(v.id("chatSessions")),
    history: v.array(v.object({ role: v.string(), content: v.string() })),
    message: v.string(),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
    documentContext: v.optional(v.string()),
    guidedQuery: v.optional(
      v.object({
        issueCategory: v.optional(v.string()),
        cityOrState: v.optional(v.string()),
        counterparty: v.optional(v.string()),
        reliefSought: v.optional(v.string()),
        urgentDate: v.optional(v.string()),
      }),
    ),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    answer: string;
    category: string;
    subcategory: string;
    act: string;
    urgency: string;
    provisions: string[];
    documentChecklist: string[];
    remedies: string[];
    officialResources: string[];
    needsLocation: boolean;
    location: string;
    summary: string;
    followUps: string[];
    sessionId: Id<"chatSessions">;
    modelUsed: string;
  }> => {
    const authUserId = await getAuthUserId(ctx);
    if (!authUserId) {
      throw new Error("Please sign in to use the KanoonKOSH Citizen Legal Assistant.");
    }
    await ctx.runMutation(internal.chat.assertRespondAllowedInternal, {
      userId: authUserId,
      sessionId: args.sessionId,
    });
    await ctx.runMutation(internal.billing.consumeMeteredUsage, {
      userId: authUserId,
      metric: "aiQueries",
    });
    const language: "EN" | "HI" = args.language ?? "EN";
    const guidedBlock = args.guidedQuery
      ? `\n[GUIDED LEGAL QUERY FORM]: Category=${args.guidedQuery.issueCategory || "General"}; Location=${args.guidedQuery.cityOrState || "Not stated"}; Counterparty=${args.guidedQuery.counterparty || "Not stated"}; Relief Sought=${args.guidedQuery.reliefSought || "Legal guidance"}; Deadline=${args.guidedQuery.urgentDate || "None specified"}`
      : "";
    // §9.2: redact PII before the (free-tier-capable) LLM call.
    const safeMessage = redactPii(`${args.message}${guidedBlock}`).text;
    const safeDocContext = args.documentContext?.trim()
      ? redactPii(args.documentContext.trim()).text.slice(0, 8000)
      : "";

    const sanitizedHistory: ChatTurn[] = args.history
      .slice(-14)
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role === "user" ? ("user" as const) : ("assistant" as const),
        content: redactPii(m.content).text,
      }));

    const userContent = safeDocContext
      ? `${safeMessage}\n\n[ATTACHED LEGAL DOCUMENT CONTEXT FOR THIS MESSAGE]:\n${safeDocContext}`
      : safeMessage;

    const turns: ChatTurn[] = [
      { role: "system", content: buildSystemPrompt(language) },
      ...sanitizedHistory,
      { role: "user", content: userContent },
    ];

    const convoText = sanitizedHistory.map((m) => `${m.role}: ${m.content}`).join("\n");
    const fallback = offlineLegalFallback(safeMessage, `${convoText}\n${safeDocContext}`, language);

    const res = await completeChat("general", turns, 0.55);

    let answer: string;
    let parsedMeta: any = null;

    if (res.provider === "echo" || !res.text.trim()) {
      answer = normalizeChatReply(fallback.answer);
    } else {
      const split = parseMetaBlock(res.text);
      answer = normalizeChatReply(split.answer || fallback.answer);
      parsedMeta = split.meta;
    }

    const validCategories = new Set(CATEGORIES.map((c) => c.key));
    const category: string =
      parsedMeta?.category && validCategories.has(parsedMeta.category)
        ? parsedMeta.category
        : fallback.category;
    const subcategory: string =
      typeof parsedMeta?.subcategory === "string" ? parsedMeta.subcategory : fallback.subcategory;
    const act: string = typeof parsedMeta?.act === "string" ? parsedMeta.act : fallback.act;
    const location: string =
      typeof parsedMeta?.location === "string" && parsedMeta.location.trim()
        ? parsedMeta.location.trim()
        : fallback.location;
    const needsLocation: boolean =
      typeof parsedMeta?.needsLocation === "boolean"
        ? parsedMeta.needsLocation && !location
        : fallback.needsLocation;
    const summary: string =
      typeof parsedMeta?.summary === "string" && parsedMeta.summary.trim()
        ? parsedMeta.summary.trim()
        : fallback.summary;
    const followUps: string[] =
      Array.isArray(parsedMeta?.followUps) && parsedMeta.followUps.length > 0
        ? parsedMeta.followUps.slice(0, 3).map(String)
        : defaultFollowUps(category, language);

    const domainGuidance = getDomainGuidance(category, language, act);
    const urgency: string = domainGuidance.urgency;
    const provisions: string[] = Array.from(
      new Set([act, ...domainGuidance.provisions].filter(Boolean)),
    ).slice(0, 5);
    const documentChecklist: string[] = domainGuidance.documentChecklist;
    const remedies: string[] = domainGuidance.remedies;
    const officialResources: string[] = domainGuidance.officialResources;

    const messages = [
      ...args.history,
      { role: "user", content: redactPii(args.message).text },
      { role: "assistant", content: answer },
    ];
    const sessionId: Id<"chatSessions"> = await ctx.runMutation(internal.chat.saveSession, {
      sessionId: args.sessionId,
      userId: authUserId,
      messages,
      category,
      subcategory,
      urgency,
      provisions,
      documentChecklist,
      remedies,
      officialResources,
      location: location || undefined,
      summary,
    });

    return {
      answer,
      category,
      subcategory,
      act,
      urgency,
      provisions,
      documentChecklist,
      remedies,
      officialResources,
      needsLocation,
      location,
      summary,
      followUps,
      sessionId,
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});

export const mySessions = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    const list = await ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(40);
    return list.sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt);
    });
  },
});

export const togglePinSession = mutation({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, { sessionId }) => {
    const { userId } = await requireOnboardedUser(ctx);
    const session = await ctx.db.get(sessionId);
    if (!session || session.userId !== userId) throw new Error("Conversation not found.");
    await ctx.db.patch(sessionId, { pinned: !session.pinned });
    return { pinned: !session.pinned };
  },
});

export const renameSession = mutation({
  args: { sessionId: v.id("chatSessions"), title: v.string() },
  handler: async (ctx, { sessionId, title }) => {
    const { userId } = await requireOnboardedUser(ctx);
    const session = await ctx.db.get(sessionId);
    if (!session || session.userId !== userId) throw new Error("Conversation not found.");
    const clean = title.trim().slice(0, 80);
    await ctx.db.patch(sessionId, { customTitle: clean || undefined, updatedAt: Date.now() });
    return { ok: true };
  },
});

export const deleteSession = mutation({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, { sessionId }) => {
    const { userId } = await requireOnboardedUser(ctx);
    const session = await ctx.db.get(sessionId);
    if (!session || session.userId !== userId) throw new Error("Conversation not found.");
    await ctx.db.delete(sessionId);
    return { ok: true };
  },
});

export const consentToShare = internalMutation({
  args: {
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== args.userId) {
      throw new Error("Unauthorized: You can only share your own consultation session.");
    }
    const profile = await getUserProfile(ctx, args.userId);
    if (!profile || !profile.onboardingComplete) {
      throw new Error("Account setup incomplete. Please complete registration first.");
    }
    await ctx.db.patch(args.sessionId, {
      consentToShare: true,
      contactName: args.contactName?.trim().slice(0, 120),
      contactPhone: args.contactPhone?.trim().slice(0, 40),
    });
  },
});

export const grantConsent = action({
  args: {
    sessionId: v.id("chatSessions"),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ ok: boolean }> => {
    const authUserId = await getAuthUserId(ctx);
    if (!authUserId) {
      throw new Error("Authentication required to share your consultation with advocates.");
    }
    await ctx.runMutation(internal.chat.consentToShare, {
      sessionId: args.sessionId,
      userId: authUserId,
      contactName: args.contactName,
      contactPhone: args.contactPhone,
    });
    return { ok: true };
  },
});

// Firm-side lead inbox (§10): verified advocates only may view consented citizen leads.
export const leads = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireAdvocate(ctx);
    const lawyerProfile = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lawyerProfile || !lawyerProfile.verified || lawyerProfile.verificationStatus !== "approved") {
      throw new Error(
        "Forbidden: Bar Council verification approval is required before accessing consented citizen leads.",
      );
    }
    const sessions = await ctx.db.query("chatSessions").order("desc").take(200);
    return sessions
      .filter((s) => s.consentToShare)
      .map((s) => ({
        _id: s._id,
        category: s.category ?? "other",
        location: s.location ?? "",
        summary: s.summary ?? "",
        contactName: s.contactName ?? "",
        contactPhone: s.contactPhone ?? "",
        createdAt: s.createdAt,
      }));
  },
});
