import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { EMBEDDING_DIM } from "./lib/constants";

export { EMBEDDING_DIM };

export default defineSchema({
  ...authTables,

  firms: defineTable({
    name: v.string(),
    ownerUserId: v.id("users"),
    plan: v.union(v.literal("basic"), v.literal("professional"), v.literal("enterprise")),
  }).index("by_owner", ["ownerUserId"]),

  memberships: defineTable({
    userId: v.id("users"),
    firmId: v.id("firms"),
    role: v.union(v.literal("firm_admin"), v.literal("lawyer"), v.literal("citizen")),
    displayName: v.optional(v.string()),
    email: v.optional(v.string()),
    specialty: v.optional(v.string()),
    active: v.optional(v.boolean()),
    invitedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_firm", ["firmId"])
    .index("by_user_firm", ["userId", "firmId"]),

  userProfiles: defineTable({
    userId: v.id("users"),
    accountType: v.union(v.literal("citizen"), v.literal("advocate")),
    displayName: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    address: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    preferredLanguage: v.optional(v.string()),
    legalTopic: v.optional(v.string()),
    emailVerified: v.optional(v.boolean()),
    mobileVerified: v.optional(v.boolean()),
    notificationPrefs: v.optional(
      v.object({
        emailAlerts: v.boolean(),
        appointmentAlerts: v.boolean(),
        caseUpdates: v.boolean(),
      }),
    ),
    consentSettings: v.optional(
      v.object({
        aiProcessing: v.boolean(),
        lawyerDiscovery: v.boolean(),
        analytics: v.boolean(),
        updatedAt: v.number(),
      }),
    ),
    deletionRequestedAt: v.optional(v.number()),
    onboardingComplete: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  clients: defineTable({
    firmId: v.id("firms"),
    name: v.string(),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdBy: v.id("users"),
  }).index("by_firm", ["firmId"]),

  matters: defineTable({
    firmId: v.id("firms"),
    clientId: v.id("clients"),
    title: v.string(),
    category: v.string(),
    subcategory: v.string(),
    summaryText: v.string(),
    nextHearingDate: v.optional(v.string()),
    courtName: v.optional(v.string()),
    caseNumber: v.optional(v.string()),
    assignedToUserId: v.optional(v.id("users")),
    assignedToName: v.optional(v.string()),
    closureReport: v.optional(v.string()),
    closedAt: v.optional(v.number()),
    closedBy: v.optional(v.id("users")),
    status: v.union(v.literal("intake"), v.literal("research"), v.literal("drafting"), v.literal("active"), v.literal("closed")),
    createdBy: v.id("users"),
  })
    .index("by_firm", ["firmId"])
    .index("by_firm_status", ["firmId", "status"])
    .index("by_client", ["clientId"]),

  documents: defineTable({
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    type: v.string(),
    storageId: v.optional(v.id("_storage")),
    ocrText: v.optional(v.string()),
    piiRedacted: v.boolean(),
    uploadedBy: v.id("users"),
  }).index("by_matter", ["matterId"]),

  corpusDocuments: defineTable({
    source: v.string(),
    sourceDocId: v.string(),
    court: v.optional(v.string()),
    caseName: v.string(),
    neutralCitation: v.optional(v.string()),
    citations: v.array(v.string()),
    decisionDate: v.optional(v.string()),
    bench: v.optional(v.string()),
    docType: v.string(),
    sourceUrl: v.optional(v.string()),
    contentHash: v.string(),
    cleanText: v.string(),
  })
    .index("by_source_docid", ["source", "sourceDocId"])
    .index("by_content_hash", ["contentHash"])
    .index("by_case_name", ["caseName"])
    .searchIndex("search_case_name", { searchField: "caseName" }),

  corpusCitations: defineTable({
    key: v.string(),
    documentId: v.id("corpusDocuments"),
  })
    .index("by_key", ["key"])
    .index("by_document", ["documentId"]),

  corpusChunks: defineTable({
    documentId: v.id("corpusDocuments"),
    ordinal: v.number(),
    paraLabel: v.optional(v.string()),
    text: v.string(),
    textHash: v.string(),
    caseName: v.string(),
    sourceUrl: v.optional(v.string()),
    embedding: v.array(v.float64()),
  })
    .index("by_document", ["documentId"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: EMBEDDING_DIM,
      filterFields: ["caseName"],
    }),

  ingestRuns: defineTable({
    source: v.string(),
    status: v.union(v.literal("running"), v.literal("completed"), v.literal("failed")),
    cursor: v.optional(v.string()),
    stats: v.any(),
  }).index("by_source", ["source"]),

  researchBriefs: defineTable({
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    modelUsed: v.string(),
    sensitivity: v.union(v.literal("privileged"), v.literal("general")),
    status: v.string(),
    queryText: v.string(),
    body: v.string(),
    fabricationRate: v.number(),
    droppedCount: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  citations: defineTable({
    firmId: v.id("firms"),
    briefId: v.id("researchBriefs"),
    caseName: v.string(),
    citationString: v.string(),
    sourceUrl: v.optional(v.string()),
    corpusDocumentId: v.optional(v.id("corpusDocuments")),
    verificationStatus: v.union(v.literal("verified"), v.literal("unverified"), v.literal("dropped")),
    relevancePassage: v.string(),
    matchMethod: v.string(),
  })
    .index("by_firm", ["firmId"])
    .index("by_brief", ["briefId"]),

  drafts: defineTable({
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    briefId: v.optional(v.id("researchBriefs")),
    title: v.optional(v.string()),
    docType: v.string(),
    content: v.string(),
    status: v.string(),
    createdBy: v.optional(v.id("users")),
    updatedAt: v.optional(v.number()),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  lawyerProfiles: defineTable({
    userId: v.id("users"),
    displayName: v.string(),
    professionalTitle: v.optional(v.string()),
    bciEnrolmentNo: v.optional(v.string()),
    stateBarCouncil: v.optional(v.string()),
    yearsOfExperience: v.optional(v.number()),
    bio: v.optional(v.string()),
    qualifications: v.optional(v.array(v.string())),
    courtAdmissions: v.optional(v.array(v.string())),
    casesHandledCount: v.optional(v.number()),
    notableCaseHistory: v.optional(v.array(v.string())),
    availability: v.optional(v.string()),
    weeklySchedule: v.optional(
      v.array(
        v.object({
          day: v.string(),
          enabled: v.boolean(),
          startTime: v.string(),
          endTime: v.string(),
          slotMinutes: v.number(),
        }),
      ),
    ),
    blockedDates: v.optional(v.array(v.string())),
    govIdExpiry: v.optional(v.string()),
    barCertExpiry: v.optional(v.string()),
    photoUrl: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    govIdType: v.optional(v.string()),
    govIdLast4: v.optional(v.string()),
    govIdStorageId: v.optional(v.id("_storage")),
    barCertificateStorageId: v.optional(v.id("_storage")),
    phone: v.optional(v.string()),
    officeAddress: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    languages: v.array(v.string()),
    city: v.optional(v.string()),
    feeRange: v.optional(v.string()),
    listed: v.boolean(),
    verified: v.boolean(),
    verificationStatus: v.optional(
      v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
    ),
    verificationRemarks: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_city", ["city"])
    .index("by_listed_verified", ["listed", "verified"]),

  lawyerReviews: defineTable({
    lawyerProfileId: v.id("lawyerProfiles"),
    lawyerUserId: v.id("users"),
    citizenUserId: v.id("users"),
    citizenName: v.string(),
    rating: v.number(),
    comment: v.string(),
    createdAt: v.number(),
  })
    .index("by_lawyer", ["lawyerProfileId"])
    .index("by_citizen_lawyer", ["citizenUserId", "lawyerProfileId"]),

  bookings: defineTable({
    citizenUserId: v.id("users"),
    lawyerUserId: v.id("users"),
    slot: v.string(),
    intakePayload: v.any(),
    requestType: v.optional(v.union(v.literal("consultation"), v.literal("hiring"))),
    subject: v.optional(v.string()),
    message: v.optional(v.string()),
    lawyerNotes: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    respondedAt: v.optional(v.number()),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
    status: v.union(v.literal("requested"), v.literal("accepted"), v.literal("declined"), v.literal("completed")),
  })
    .index("by_lawyer", ["lawyerUserId"])
    .index("by_citizen", ["citizenUserId"]),

  bookingMessages: defineTable({
    bookingId: v.id("bookings"),
    senderUserId: v.id("users"),
    senderRole: v.union(v.literal("citizen"), v.literal("advocate")),
    senderName: v.string(),
    body: v.string(),
    attachmentStorageId: v.optional(v.id("_storage")),
    attachmentName: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_booking", ["bookingId"]),

  savedLawyers: defineTable({
    citizenUserId: v.id("users"),
    lawyerProfileId: v.id("lawyerProfiles"),
    lawyerUserId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_citizen", ["citizenUserId"])
    .index("by_citizen_lawyer", ["citizenUserId", "lawyerProfileId"]),

  passwordResetTokens: defineTable({
    userId: v.id("users"),
    email: v.string(),
    tokenHash: v.string(),
    otpCodeHash: v.optional(v.string()),
    channel: v.union(v.literal("token"), v.literal("email_otp"), v.literal("sms_otp")),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_token_hash", ["tokenHash"]),

  citizenCases: defineTable({
    citizenUserId: v.id("users"),
    title: v.string(),
    category: v.string(),
    description: v.string(),
    status: v.union(v.literal("open"), v.literal("in_review"), v.literal("counsel_assigned"), v.literal("closed")),
    lawyerUserId: v.optional(v.id("users")),
    assignedLawyerName: v.optional(v.string()),
    courtName: v.optional(v.string()),
    caseNumber: v.optional(v.string()),
    nextHearingDate: v.optional(v.string()),
    lastActivitySummary: v.optional(v.string()),
    aiIntelligence: v.optional(
      v.object({
        about: v.string(),
        happenedSoFar: v.string(),
        availableDocs: v.array(v.string()),
        importantDates: v.array(v.string()),
        nextHearing: v.string(),
        legalProvisions: v.array(v.string()),
        questionsForAdvocate: v.array(v.string()),
        generatedAt: v.number(),
      }),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_citizen", ["citizenUserId"]),

  citizenCaseEvents: defineTable({
    caseId: v.id("citizenCases"),
    citizenUserId: v.id("users"),
    actorRole: v.union(v.literal("citizen"), v.literal("advocate"), v.literal("system")),
    actorName: v.string(),
    eventType: v.string(),
    title: v.string(),
    detail: v.string(),
    createdAt: v.number(),
  })
    .index("by_case", ["caseId"])
    .index("by_citizen", ["citizenUserId"]),

  citizenCaseHearings: defineTable({
    caseId: v.id("citizenCases"),
    citizenUserId: v.id("users"),
    hearingDate: v.string(),
    courtName: v.string(),
    caseNumber: v.optional(v.string()),
    stage: v.optional(v.string()),
    purpose: v.string(),
    notes: v.optional(v.string()),
    status: v.union(v.literal("upcoming"), v.literal("completed"), v.literal("adjourned")),
    reminderEnabled: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_case", ["caseId"])
    .index("by_citizen", ["citizenUserId"]),

  citizenVaultDocs: defineTable({
    citizenUserId: v.id("users"),
    caseId: v.optional(v.id("citizenCases")),
    folder: v.union(
      v.literal("notices"),
      v.literal("agreements"),
      v.literal("judgments"),
      v.literal("pleadings"),
      v.literal("identity"),
      v.literal("other"),
    ),
    title: v.string(),
    fileName: v.string(),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    extractedPreview: v.optional(v.string()),
    importantDates: v.array(v.string()),
    legalProvisions: v.array(v.string()),
    versionNumber: v.number(),
    parentDocId: v.optional(v.id("citizenVaultDocs")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_citizen", ["citizenUserId"])
    .index("by_case", ["caseId"]),

  supportTickets: defineTable({
    userId: v.id("users"),
    userRole: v.union(v.literal("citizen"), v.literal("advocate")),
    subject: v.string(),
    category: v.string(),
    priority: v.union(v.literal("low"), v.literal("normal"), v.literal("high")),
    description: v.string(),
    status: v.union(v.literal("open"), v.literal("in_progress"), v.literal("resolved")),
    adminReply: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  privacyRequests: defineTable({
    userId: v.id("users"),
    requestType: v.union(
      v.literal("consent_update"),
      v.literal("data_export"),
      v.literal("account_deletion"),
    ),
    status: v.string(),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  matterTasks: defineTable({
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    description: v.optional(v.string()),
    assignedToUserId: v.optional(v.id("users")),
    assignedToName: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent")),
    status: v.union(v.literal("todo"), v.literal("in_progress"), v.literal("completed")),
    createdBy: v.id("users"),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"])
    .index("by_assignee", ["assignedToUserId"]),

  matterHearings: defineTable({
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    hearingDate: v.string(),
    courtName: v.string(),
    caseNumber: v.optional(v.string()),
    purpose: v.string(),
    nextAction: v.optional(v.string()),
    outcome: v.optional(v.string()),
    status: v.union(v.literal("upcoming"), v.literal("completed"), v.literal("adjourned")),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  matterNotes: defineTable({
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    authorUserId: v.id("users"),
    authorName: v.string(),
    content: v.string(),
    isPinned: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  matterMessages: defineTable({
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    senderUserId: v.id("users"),
    senderRole: v.union(v.literal("advocate"), v.literal("citizen"), v.literal("firm_admin")),
    senderName: v.string(),
    body: v.string(),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  matterInvoices: defineTable({
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    clientId: v.optional(v.id("clients")),
    invoiceNumber: v.string(),
    title: v.string(),
    amountInr: v.number(),
    taxInr: v.number(),
    dueDate: v.string(),
    status: v.union(v.literal("draft"), v.literal("sent"), v.literal("paid"), v.literal("overdue")),
    paidAt: v.optional(v.number()),
    notes: v.optional(v.string()),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  matterTimeEntries: defineTable({
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    userId: v.id("users"),
    userName: v.string(),
    workType: v.union(
      v.literal("research"),
      v.literal("drafting"),
      v.literal("hearing"),
      v.literal("consultation"),
      v.literal("filing"),
    ),
    minutes: v.number(),
    hourlyRateInr: v.optional(v.number()),
    billable: v.boolean(),
    description: v.string(),
    entryDate: v.string(),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  draftVersions: defineTable({
    draftId: v.id("drafts"),
    firmId: v.id("firms"),
    versionNumber: v.number(),
    title: v.string(),
    content: v.string(),
    status: v.string(),
    savedBy: v.id("users"),
    savedByName: v.string(),
    changeNote: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_draft", ["draftId"])
    .index("by_firm", ["firmId"]),

  clauseLibrary: defineTable({
    firmId: v.optional(v.id("firms")),
    title: v.string(),
    category: v.string(),
    body: v.string(),
    createdBy: v.optional(v.id("users")),
    createdAt: v.number(),
  }).index("by_firm", ["firmId"]),

  clientOnboardings: defineTable({
    firmId: v.id("firms"),
    clientId: v.id("clients"),
    matterId: v.optional(v.id("matters")),
    fullName: v.string(),
    contact: v.string(),
    matterType: v.string(),
    factsSummary: v.string(),
    checklistCompleted: v.array(v.string()),
    status: v.union(v.literal("pending"), v.literal("completed")),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_client", ["clientId"]),

  firmDocuments: defineTable({
    firmId: v.id("firms"),
    title: v.string(),
    category: v.string(),
    fileName: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    notes: v.optional(v.string()),
    uploadedBy: v.id("users"),
    uploadedByName: v.string(),
    createdAt: v.number(),
  }).index("by_firm", ["firmId"]),

  documentAnalyses: defineTable({
    userId: v.id("users"),
    role: v.union(v.literal("citizen"), v.literal("advocate")),
    title: v.string(),
    fileName: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    pageCount: v.optional(v.number()),
    extractedText: v.string(),
    summary: v.string(),
    importantPoints: v.array(v.string()),
    keyClauses: v.array(v.string()),
    legalProvisions: v.optional(v.array(v.string())),
    factsAndArguments: v.optional(v.array(v.string())),
    deadlinesAndObligations: v.string(),
    riskLevel: v.string(),
    advocateAnnotation: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  notifications: defineTable({
    userId: v.id("users"),
    title: v.string(),
    message: v.string(),
    type: v.union(v.literal("booking"), v.literal("case"), v.literal("verification"), v.literal("system")),
    priority: v.optional(v.union(v.literal("low"), v.literal("normal"), v.literal("high"))),
    link: v.optional(v.string()),
    read: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  contactMessages: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    userType: v.union(v.literal("citizen"), v.literal("lawyer"), v.literal("organization")),
    subject: v.string(),
    message: v.string(),
    status: v.optional(v.union(v.literal("new"), v.literal("reviewed"), v.literal("resolved"))),
    adminNotes: v.optional(v.string()),
    createdAt: v.number(),
  }),

  auditLogs: defineTable({
    firmId: v.optional(v.id("firms")),
    actorId: v.optional(v.id("users")),
    action: v.string(),
    resource: v.string(),
    metadata: v.any(),
  }).index("by_firm", ["firmId"]),

  legalUpdates: defineTable({
    title: v.string(),
    summary: v.string(),
    url: v.optional(v.string()),
    source: v.string(),
    kind: v.union(v.literal("judgment"), v.literal("legislation"), v.literal("news")),
    jurisdiction: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    publishedAt: v.number(),
    contentHash: v.string(),
  })
    .index("by_published", ["publishedAt"])
    .index("by_kind", ["kind"])
    .index("by_hash", ["contentHash"])
    .searchIndex("search_updates", { searchField: "title", filterFields: ["kind", "jurisdiction"] }),

  legislation: defineTable({
    actName: v.string(),
    jurisdiction: v.string(),
    section: v.optional(v.string()),
    status: v.string(),
    effectiveDate: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
    contentHash: v.string(),
  })
    .index("by_hash", ["contentHash"])
    .index("by_act", ["actName"]),

  chatSessions: defineTable({
    userId: v.optional(v.id("users")),
    messages: v.array(v.object({ role: v.string(), content: v.string() })),
    category: v.optional(v.string()),
    subcategory: v.optional(v.string()),
    location: v.optional(v.string()),
    summary: v.optional(v.string()),
    consentToShare: v.boolean(),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_category", ["category"]),

  syncState: defineTable({
    source: v.string(),
    lastRunAt: v.number(),
    lastCursor: v.optional(v.string()),
    itemsIngested: v.number(),
    status: v.string(),
  }).index("by_source", ["source"]),
});
