export const DOCUMENT_CATEGORIES = [
  "legal_notice",
  "court_judgment",
  "court_order",
  "agreement_contract",
  "petition",
  "act_regulation",
  "other_legal",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export type ClassificationConfidence = "high" | "medium" | "low";
export type ClassificationSource = "auto" | "user_override";

export interface DocumentCategoryOption {
  id: DocumentCategory;
  labelEn: string;
  labelHi: string;
  shortDescEn: string;
  shortDescHi: string;
}

export const DOCUMENT_CATEGORY_OPTIONS: DocumentCategoryOption[] = [
  {
    id: "legal_notice",
    labelEn: "Legal Notice",
    labelHi: "कानूनी नोटिस",
    shortDescEn: "Demand, eviction, Section 138 NI Act, or Section 80 CPC notice",
    shortDescHi: "मांग नोटिस, बेदखली, धारा 138 या धारा 80 CPC नोटिस",
  },
  {
    id: "court_judgment",
    labelEn: "Court Judgment",
    labelHi: "न्यायालय का निर्णय (Judgment)",
    shortDescEn: "Final reasoned verdict with legal issues, ratio & precedents",
    shortDescHi: "अंतिम तर्कसंगत फैसला, कानूनी मुद्दे, कारण और पूर्व निर्णय",
  },
  {
    id: "court_order",
    labelEn: "Court Order",
    labelHi: "न्यायालय का आदेश (Order)",
    shortDescEn: "Interim/procedural order, bail, stay, directions & next date",
    shortDescHi: "अंतरिम आदेश, ज़मानत, स्थगन, निर्देश और अगली सुनवाई तिथि",
  },
  {
    id: "agreement_contract",
    labelEn: "Agreement & Contract",
    labelHi: "अनुबंध एवं समझौता",
    shortDescEn: "Lease, employment, NDA, vendor, loan or settlement deed",
    shortDescHi: "किराया, रोज़गार, NDA, सेवा, ऋण या समझौता विलेख",
  },
  {
    id: "petition",
    labelEn: "Petition & Pleading",
    labelHi: "याचिका एवं वाद-पत्र",
    shortDescEn: "Writ petition, SLP, plaint, complaint, bail plea or written statement",
    shortDescHi: "रिट याचिका, SLP, दावा, शिकायत, ज़मानत अर्ज़ी या लिखित जवाब",
  },
  {
    id: "act_regulation",
    labelEn: "Act & Regulation",
    labelHi: "अधिनियम एवं विनियम",
    shortDescEn: "Statute, rules, Gazette notification, circular or compliance law",
    shortDescHi: "कानून, नियम, राजपत्र अधिसूचना, परिपत्र या वैधानिक प्रावधान",
  },
  {
    id: "other_legal",
    labelEn: "Other Legal Document",
    labelHi: "अन्य कानूनी दस्तावेज़",
    shortDescEn: "Affidavit, POA, will, legal opinion, FIR, or general document",
    shortDescHi: "शपथ-पत्र, मुख्तारनामा, वसीयत, कानूनी राय, FIR या सामान्य दस्तावेज़",
  },
];

export function isValidDocumentCategory(value?: string | null): value is DocumentCategory {
  return Boolean(value && (DOCUMENT_CATEGORIES as readonly string[]).includes(value));
}

export function getDocumentCategoryMeta(
  category?: string | null,
): DocumentCategoryOption {
  const match = DOCUMENT_CATEGORY_OPTIONS.find((item) => item.id === category);
  return match ?? DOCUMENT_CATEGORY_OPTIONS[DOCUMENT_CATEGORY_OPTIONS.length - 1];
}

export interface VerbatimClauseRef {
  label: string;
  paraRef: string;
  excerpt: string;
}

export interface ExtractedFacts {
  parties: string[];
  datesAndDeadlines: string[];
  monetaryAmounts: string[];
  caseAndReferenceNumbers: string[];
  courtsAndForums: string[];
  judgesOrAuthorities: string[];
  statutesAndSections: string[];
  citations: string[];
  locations: string[];
  verbatimClauseRefs: VerbatimClauseRef[];
}

export interface TypeSpecificBlock {
  key: string;
  labelEn: string;
  labelHi: string;
  text?: string;
  bullets?: string[];
}

export interface TypeSpecificSummary {
  category: DocumentCategory;
  headingEn: string;
  headingHi: string;
  blocks: TypeSpecificBlock[];
}

export interface ClassificationHistoryItem {
  fromCategory: string;
  toCategory: string;
  source: ClassificationSource;
  changedAt: number;
}

export interface TypeSpecificBlockTemplate {
  key: string;
  labelEn: string;
  labelHi: string;
  mode: "text" | "bullets";
}

export const TYPE_SPECIFIC_TEMPLATES: Record<
  DocumentCategory,
  {
    headingEn: string;
    headingHi: string;
    blocks: TypeSpecificBlockTemplate[];
  }
> = {
  legal_notice: {
    headingEn: "Legal Notice Breakdown",
    headingHi: "कानूनी नोटिस का संरचित विवरण",
    blocks: [
      { key: "senderRecipient", labelEn: "Sender & Recipient Roles", labelHi: "भेजने वाला और प्राप्तकर्ता", mode: "bullets" },
      { key: "allegedGrievance", labelEn: "Alleged Breach / Grievance", labelHi: "कथित उल्लंघन / शिकायत", mode: "text" },
      { key: "demandAndRelief", labelEn: "Demanded Action / Payment", labelHi: "मांगी गई राशि / कार्रवाई", mode: "text" },
      { key: "replyWindow", labelEn: "Stated Reply / Compliance Window", labelHi: "जवाब / अनुपालन की समय-सीमा", mode: "text" },
      { key: "consequencesWarned", labelEn: "Consequences Warned", labelHi: "चेतावनी और संभावित परिणाम", mode: "bullets" },
    ],
  },
  court_judgment: {
    headingEn: "Court Judgment Breakdown",
    headingHi: "न्यायालय निर्णय (Judgment) का संरचित विवरण",
    blocks: [
      { key: "courtAndBench", labelEn: "Court, Bench & Cause Posture", labelHi: "न्यायालय, पीठ और पृष्ठभूमि", mode: "text" },
      { key: "issuesFramed", labelEn: "Core Legal Issues Framed", labelHi: "मुख्य कानूनी प्रश्न", mode: "bullets" },
      { key: "partySubmissions", labelEn: "Key Party Submissions", labelHi: "पक्षकारों के मुख्य तर्क", mode: "bullets" },
      { key: "judicialReasoning", labelEn: "Judicial Reasoning (Ratio)", labelHi: "न्यायिक तर्क और विश्लेषण", mode: "text" },
      { key: "finalDisposition", labelEn: "Final Decision & Relief Granted", labelHi: "अंतिम निर्णय और राहत", mode: "text" },
    ],
  },
  court_order: {
    headingEn: "Court Order Breakdown",
    headingHi: "न्यायालय आदेश (Order) का संरचित विवरण",
    blocks: [
      { key: "orderNature", labelEn: "Nature of Order (Interim / Bail / Stay)", labelHi: "आदेश की प्रकृति (अंतरिम / ज़मानत / स्थगन)", mode: "text" },
      { key: "operativeDirections", labelEn: "Operative Court Directions", labelHi: "न्यायालय के मुख्य निर्देश", mode: "bullets" },
      { key: "conditionsSureties", labelEn: "Conditions, Restrictions or Sureties", labelHi: "शर्तें, पाबंदियाँ या ज़मानती शर्तें", mode: "bullets" },
      { key: "nextDateAndCompliance", labelEn: "Next Hearing Date & Compliance Window", labelHi: "अगली सुनवाई तिथि व अनुपालन समय", mode: "text" },
    ],
  },
  agreement_contract: {
    headingEn: "Agreement & Contract Breakdown",
    headingHi: "अनुबंध एवं समझौते का संरचित विवरण",
    blocks: [
      { key: "agreementScope", labelEn: "Agreement Type, Tenure & Scope", labelHi: "अनुबंध का प्रकार, अवधि और दायरा", mode: "text" },
      { key: "paymentConsideration", labelEn: "Payment, Deposit & Fee Terms", labelHi: "भुगतान, जमा और शुल्क शर्तें", mode: "bullets" },
      { key: "keyObligations", labelEn: "Primary Duties & Performance Terms", labelHi: "मुख्य दायित्व और कार्य शर्तें", mode: "bullets" },
      { key: "terminationDispute", labelEn: "Termination, Penalties & Dispute Seat", labelHi: "समाप्ति, जुर्माना और विवाद क्षेत्राधिकार", mode: "bullets" },
      { key: "missingOrUnusual", labelEn: "Missing Safeguards / One-Sided Clauses", labelHi: "अनुपलब्ध सुरक्षा या एकतरफा शर्तें", mode: "bullets" },
    ],
  },
  petition: {
    headingEn: "Petition & Pleading Breakdown",
    headingHi: "याचिका एवं वाद-पत्र का संरचित विवरण",
    blocks: [
      { key: "forumAndFiling", labelEn: "Forum & Petition Type", labelHi: "न्यायालय और याचिका का प्रकार", mode: "text" },
      { key: "materialFacts", labelEn: "Material Facts & Chronology", labelHi: "मुख्य तथ्य और घटनाक्रम", mode: "bullets" },
      { key: "legalGrounds", labelEn: "Legal Grounds & Statutory Basis", labelHi: "कानूनी आधार और धाराएं", mode: "bullets" },
      { key: "prayersSought", labelEn: "Main & Interim Relief / Prayers Sought", labelHi: "मांगी गई मुख्य और अंतरिम राहत", mode: "bullets" },
    ],
  },
  act_regulation: {
    headingEn: "Act & Regulation Breakdown",
    headingHi: "अधिनियम एवं नियम का संरचित विवरण",
    blocks: [
      { key: "enactmentOverview", labelEn: "Enactment Title, Commencement & Applicability", labelHi: "अधिनियम, लागू होने की स्थिति और दायरा", mode: "text" },
      { key: "keyProvisions", labelEn: "Core Sections, Definitions & Chapters", labelHi: "प्रमुख धाराएं, परिभाषाएं और अध्याय", mode: "bullets" },
      { key: "dutiesCompliances", labelEn: "Statutory Duties, Rights & Procedures", labelHi: "वैधानिक कर्तव्य, अधिकार और प्रक्रियाएं", mode: "bullets" },
      { key: "penaltiesExceptions", labelEn: "Offences, Penalties & Exceptions", labelHi: "दंड, जुर्माना और अपवाद", mode: "bullets" },
    ],
  },
  other_legal: {
    headingEn: "Legal Document Breakdown",
    headingHi: "कानूनी दस्तावेज़ का संरचित विवरण",
    blocks: [
      { key: "instrumentNature", labelEn: "Document Nature & Purpose", labelHi: "दस्तावेज़ की प्रकृति और उद्देश्य", mode: "text" },
      { key: "keyDeclarations", labelEn: "Key Statements, Clauses & Declarations", labelHi: "मुख्य घोषणाएं, बिंदु और शर्तें", mode: "bullets" },
      { key: "validityAndExecution", labelEn: "Execution, Attestation & Follow-Up Checks", labelHi: "हस्ताक्षर, सत्यापन और आवश्यक जांच", mode: "bullets" },
    ],
  },
};
