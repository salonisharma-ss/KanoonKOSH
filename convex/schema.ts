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
    seatLimit: v.optional(v.number()),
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
    roleCategory: v.optional(
      v.union(
        v.literal("citizen"),
        v.literal("advocate"),
        v.literal("law_firm"),
        v.literal("law_student"),
      ),
    ),
    displayName: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    address: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    preferredLanguage: v.optional(v.string()),
    legalTopic: v.optional(v.string()),
    firmDetails: v.optional(
      v.object({
        firmName: v.string(),
        registrationNumber: v.optional(v.string()),
        authorizedRepName: v.string(),
        authorizedRepTitle: v.optional(v.string()),
        firmSize: v.optional(v.string()),
        officialWebsite: v.optional(v.string()),
      }),
    ),
    studentDetails: v.optional(
      v.object({
        institutionName: v.string(),
        degreeProgram: v.string(),
        enrolmentOrRollNo: v.optional(v.string()),
        graduationYear: v.optional(v.string()),
        researchArea: v.optional(v.string()),
      }),
    ),
    emailVerified: v.optional(v.boolean()),
    emailVerifiedAt: v.optional(v.number()),
    mobileVerified: v.optional(v.boolean()),
    mobileVerifiedAt: v.optional(v.number()),
    mfaEnabled: v.optional(v.boolean()),
    mfaChannel: v.optional(v.union(v.literal("email"), v.literal("phone"))),
    lastLoginAt: v.optional(v.number()),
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
    address: v.optional(v.string()),
    organization: v.optional(v.string()),
    clientType: v.optional(v.union(v.literal("individual"), v.literal("corporate"))),
    notes: v.optional(v.string()),
    updatedAt: v.optional(v.number()),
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
    opposingParty: v.optional(v.string()),
    opposingCounsel: v.optional(v.string()),
    filingDate: v.optional(v.string()),
    importantDates: v.optional(v.array(v.string())),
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
    clientId: v.optional(v.id("clients")),
    title: v.optional(v.string()),
    fileName: v.optional(v.string()),
    type: v.string(),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    ocrText: v.optional(v.string()),
    piiRedacted: v.boolean(),
    versionNumber: v.optional(v.number()),
    parentDocId: v.optional(v.id("documents")),
    sharingPermission: v.optional(v.union(v.literal("firm_only"), v.literal("shared_client"))),
    annotations: v.optional(v.string()),
    archived: v.optional(v.boolean()),
    createdAt: v.optional(v.number()),
    uploadedBy: v.id("users"),
  })
    .index("by_matter", ["matterId"])
    .index("by_firm", ["firmId"])
    .index("by_client", ["clientId"]),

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
    enrolmentYear: v.optional(v.number()),
    dateOfBirth: v.optional(v.string()),
    practiceLocation: v.optional(v.string()),
    yearsOfExperience: v.optional(v.number()),
    bio: v.optional(v.string()),
    qualifications: v.optional(v.array(v.string())),
    courtAdmissions: v.optional(v.array(v.string())),
    casesHandledCount: v.optional(v.number()),
    notableCaseHistory: v.optional(v.array(v.string())),
    availability: v.optional(v.string()),
    availabilityStatus: v.optional(
      v.union(v.literal("available"), v.literal("limited"), v.literal("unavailable")),
    ),
    state: v.optional(v.string()),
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
    copExpiryDate: v.optional(v.string()),
    barIdExpiryDate: v.optional(v.string()),
    aibeCertificateNumber: v.optional(v.string()),
    aibeYear: v.optional(v.number()),
    aibeQualifyingStatus: v.optional(
      v.union(v.literal("passed"), v.literal("exempted_pre_2010"), v.literal("pending")),
    ),
    photoUrl: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    govIdType: v.optional(v.string()),
    govIdLast4: v.optional(v.string()),
    govIdStorageId: v.optional(v.id("_storage")),
    barCertificateStorageId: v.optional(v.id("_storage")),
    barIdCardStorageId: v.optional(v.id("_storage")),
    copStorageId: v.optional(v.id("_storage")),
    govIdFileHash: v.optional(v.string()),
    barCertFileHash: v.optional(v.string()),
    barIdCardFileHash: v.optional(v.string()),
    copFileHash: v.optional(v.string()),
    govIdExtractedText: v.optional(v.string()),
    barCertExtractedText: v.optional(v.string()),
    barIdCardExtractedText: v.optional(v.string()),
    copExtractedText: v.optional(v.string()),
    phone: v.optional(v.string()),
    officeAddress: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    languages: v.array(v.string()),
    city: v.optional(v.string()),
    feeRange: v.optional(v.string()),
    listed: v.boolean(),
    verified: v.boolean(),
    verificationStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("under_review"),
        v.literal("approved"),
        v.literal("rejected"),
        v.literal("revoked"),
        v.literal("more_info_required"),
      ),
    ),
    aiVerificationStatus: v.optional(
      v.union(
        v.literal("verified"),
        v.literal("needs_review"),
        v.literal("verification_failed"),
        v.literal("unable_to_verify"),
        v.literal("pending"),
      ),
    ),
    aiConfidenceScore: v.optional(v.number()),
    lastVerifiedAt: v.optional(v.number()),
    nextReverificationAt: v.optional(v.number()),
    reverificationRequestedAt: v.optional(v.number()),
    reverificationReason: v.optional(v.string()),
    impersonationFlagged: v.optional(v.boolean()),
    impersonationReportsCount: v.optional(v.number()),
    suspensionOrRemovalReason: v.optional(v.string()),
    verificationRemarks: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_city", ["city"])
    .index("by_bci", ["bciEnrolmentNo"])
    .index("by_listed_verified", ["listed", "verified"]),

  barCouncilRolls: defineTable({
    stateBarCouncil: v.string(),
    enrolmentNo: v.string(),
    advocateName: v.string(),
    enrolmentYear: v.number(),
    enrolmentDate: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("suspended"),
      v.literal("removed"),
      v.literal("inactive"),
    ),
    aibePassed: v.optional(v.boolean()),
    copNumber: v.optional(v.string()),
    copValidTill: v.optional(v.string()),
    sourceType: v.union(
      v.literal("official_api"),
      v.literal("imported_roll"),
      v.literal("manual_portal"),
    ),
    sourceName: v.string(),
    sourceUrl: v.optional(v.string()),
    lastSyncedAt: v.number(),
  })
    .index("by_enrolment", ["enrolmentNo"])
    .index("by_state_enrolment", ["stateBarCouncil", "enrolmentNo"]),

  advocateVerifications: defineTable({
    lawyerProfileId: v.id("lawyerProfiles"),
    userId: v.id("users"),
    runType: v.union(
      v.literal("initial"),
      v.literal("reverification"),
      v.literal("scheduled"),
      v.literal("appeal"),
    ),
    decision: v.union(
      v.literal("verified"),
      v.literal("needs_review"),
      v.literal("verification_failed"),
      v.literal("unable_to_verify"),
    ),
    confidenceScore: v.number(),
    extractedFields: v.object({
      enrolmentNo: v.optional(v.string()),
      advocateName: v.optional(v.string()),
      barCouncilName: v.optional(v.string()),
      certificateNo: v.optional(v.string()),
      enrolmentDate: v.optional(v.string()),
      issueDate: v.optional(v.string()),
      dob: v.optional(v.string()),
      documentTypesDetected: v.array(v.string()),
      missingFields: v.array(v.string()),
    }),
    authenticityIndicators: v.object({
      nameMatchScore: v.number(),
      nameVariationNote: v.string(),
      photoComparisonNote: v.string(),
      tamperingSignals: v.array(v.string()),
      suspiciousFlags: v.array(v.string()),
      expiredDocuments: v.array(v.string()),
    }),
    officialRecordMatch: v.object({
      sourceName: v.string(),
      sourceUrl: v.optional(v.string()),
      sourceAvailable: v.boolean(),
      enrolmentExists: v.optional(v.boolean()),
      officialName: v.optional(v.string()),
      nameMatches: v.optional(v.boolean()),
      councilMatches: v.optional(v.boolean()),
      yearMatches: v.optional(v.boolean()),
      officialStatus: v.optional(v.string()),
      aibeCopConfirmed: v.optional(v.boolean()),
    }),
    discrepancies: v.array(v.string()),
    duplicateSignals: v.array(v.string()),
    aiSummary: v.string(),
    createdAt: v.number(),
    reviewedByAdminAt: v.optional(v.number()),
    adminOutcome: v.optional(v.string()),
    adminNotes: v.optional(v.string()),
  })
    .index("by_lawyer", ["lawyerProfileId"])
    .index("by_decision", ["decision"]),

  advocateVerificationEvents: defineTable({
    lawyerProfileId: v.id("lawyerProfiles"),
    userId: v.id("users"),
    eventType: v.union(
      v.literal("ai_run"),
      v.literal("under_review"),
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("revoked"),
      v.literal("reinstated"),
      v.literal("more_info_required"),
      v.literal("reverification_requested"),
      v.literal("expiry_alert"),
      v.literal("impersonation_report"),
      v.literal("status_change"),
    ),
    title: v.string(),
    detail: v.string(),
    actor: v.string(),
    createdAt: v.number(),
  }).index("by_lawyer", ["lawyerProfileId"]),

  impersonationReports: defineTable({
    lawyerProfileId: v.id("lawyerProfiles"),
    lawyerUserId: v.id("users"),
    reporterUserId: v.optional(v.id("users")),
    reporterName: v.optional(v.string()),
    reason: v.string(),
    details: v.string(),
    status: v.union(
      v.literal("open"),
      v.literal("investigating"),
      v.literal("resolved"),
      v.literal("dismissed"),
    ),
    adminNotes: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_lawyer", ["lawyerProfileId"])
    .index("by_status", ["status"]),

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
    attempts: v.optional(v.number()),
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
    progressPercent: v.optional(v.number()),
    importantDeadlines: v.optional(
      v.array(
        v.object({
          id: v.string(),
          title: v.string(),
          dueDate: v.string(),
          completed: v.boolean(),
        }),
      ),
    ),
    archived: v.optional(v.boolean()),
    closureSummary: v.optional(v.string()),
    closedAt: v.optional(v.number()),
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

  citizenCaseNotes: defineTable({
    caseId: v.id("citizenCases"),
    citizenUserId: v.id("users"),
    authorUserId: v.id("users"),
    authorRole: v.union(v.literal("citizen"), v.literal("advocate")),
    authorName: v.string(),
    visibility: v.union(v.literal("private"), v.literal("shared_counsel")),
    body: v.string(),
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
    reminderNotifiedAt: v.optional(v.number()),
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
    resolvedAt: v.optional(v.number()),
    resolvedBy: v.optional(v.string()),
    executionSummary: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_created", ["createdAt"]),

  matterTasks: defineTable({
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    description: v.optional(v.string()),
    assignedToUserId: v.optional(v.id("users")),
    assignedToName: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    reminderAt: v.optional(v.string()),
    workflowStage: v.optional(
      v.union(
        v.literal("research"),
        v.literal("drafting"),
        v.literal("filing"),
        v.literal("hearing"),
        v.literal("client_followup"),
      ),
    ),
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
    reminderNotifiedAt: v.optional(v.number()),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_matter", ["matterId"]),

  matterCalendarEvents: defineTable({
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    eventType: v.union(
      v.literal("meeting"),
      v.literal("court_date"),
      v.literal("deadline"),
      v.literal("reminder"),
    ),
    eventDate: v.string(),
    startTime: v.optional(v.string()),
    location: v.optional(v.string()),
    notes: v.optional(v.string()),
    reminderEnabled: v.boolean(),
    createdBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_date", ["firmId", "eventDate"]),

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
    matterId: v.optional(v.id("matters")),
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
    caseId: v.optional(v.id("citizenCases")),
    title: v.string(),
    fileName: v.optional(v.string()),
    documentType: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    pageCount: v.optional(v.number()),
    extractedText: v.string(),
    summary: v.string(),
    importantPoints: v.array(v.string()),
    keyClauses: v.array(v.string()),
    legalProvisions: v.optional(v.array(v.string())),
    extractedDates: v.optional(v.array(v.string())),
    extractedParties: v.optional(v.array(v.string())),
    factsAndArguments: v.optional(v.array(v.string())),
    deadlinesAndObligations: v.string(),
    riskLevel: v.string(),
    shortSummary: v.optional(v.string()),
    detailedSummary: v.optional(v.string()),
    sectionWiseSummary: v.optional(
      v.array(
        v.object({
          section: v.string(),
          summary: v.string(),
          paraRef: v.optional(v.string()),
        }),
      ),
    ),
    nerEntities: v.optional(v.any()),
    judgmentProfile: v.optional(v.any()),
    contractIntelligence: v.optional(v.any()),
    timelineEvents: v.optional(
      v.array(
        v.object({
          date: v.string(),
          stage: v.string(),
          event: v.string(),
          paraRef: v.string(),
        }),
      ),
    ),
    missingDateWarnings: v.optional(v.array(v.string())),
    explanationLanguage: v.optional(v.string()),
    requestedLanguageName: v.optional(v.string()),
    sourceLanguage: v.optional(v.string()),
    translationStatus: v.optional(
      v.union(
        v.literal("verified_native"),
        v.literal("ai_machine_translation"),
        v.literal("english_fallback_unavailable"),
      ),
    ),
    translationDisclaimer: v.optional(v.string()),
    englishReferenceSummary: v.optional(v.string()),
    explanationLevel: v.optional(
      v.union(
        v.literal("very_simple"),
        v.literal("simple"),
        v.literal("detailed"),
        v.literal("professional"),
      ),
    ),
    purpose: v.optional(v.string()),
    rightsAndProtections: v.optional(v.array(v.string())),
    obligationsAndResponsibilities: v.optional(v.array(v.string())),
    financialAmounts: v.optional(v.array(v.string())),
    risksAndConditions: v.optional(v.array(v.string())),
    requiredActions: v.optional(v.array(v.string())),
    legalGlossary: v.optional(
      v.array(
        v.object({
          term: v.string(),
          explanation: v.string(),
        }),
      ),
    ),
    sideBySideSummary: v.optional(
      v.object({
        en: v.string(),
        hi: v.string(),
      }),
    ),
    unclearOrMissingNotes: v.optional(v.array(v.string())),
    documentCategory: v.optional(
      v.union(
        v.literal("legal_notice"),
        v.literal("court_judgment"),
        v.literal("court_order"),
        v.literal("agreement_contract"),
        v.literal("petition"),
        v.literal("act_regulation"),
        v.literal("other_legal"),
      ),
    ),
    detectedDocumentCategory: v.optional(
      v.union(
        v.literal("legal_notice"),
        v.literal("court_judgment"),
        v.literal("court_order"),
        v.literal("agreement_contract"),
        v.literal("petition"),
        v.literal("act_regulation"),
        v.literal("other_legal"),
      ),
    ),
    classificationSource: v.optional(v.union(v.literal("auto"), v.literal("user_override"))),
    classificationConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    classificationSignals: v.optional(v.array(v.string())),
    classificationHistory: v.optional(
      v.array(
        v.object({
          fromCategory: v.string(),
          toCategory: v.string(),
          source: v.union(v.literal("auto"), v.literal("user_override")),
          changedAt: v.number(),
        }),
      ),
    ),
    extractedFacts: v.optional(
      v.object({
        parties: v.array(v.string()),
        datesAndDeadlines: v.array(v.string()),
        monetaryAmounts: v.array(v.string()),
        caseAndReferenceNumbers: v.array(v.string()),
        courtsAndForums: v.array(v.string()),
        judgesOrAuthorities: v.array(v.string()),
        statutesAndSections: v.array(v.string()),
        citations: v.array(v.string()),
        locations: v.array(v.string()),
        verbatimClauseRefs: v.array(
          v.object({
            label: v.string(),
            paraRef: v.string(),
            excerpt: v.string(),
          }),
        ),
      }),
    ),
    typeSpecificSummary: v.optional(
      v.object({
        category: v.string(),
        headingEn: v.string(),
        headingHi: v.string(),
        blocks: v.array(
          v.object({
            key: v.string(),
            labelEn: v.string(),
            labelHi: v.string(),
            text: v.optional(v.string()),
            bullets: v.optional(v.array(v.string())),
          }),
        ),
      }),
    ),
    factGaps: v.optional(v.array(v.string())),
    advocateAnnotation: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_case", ["caseId"]),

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
    sourceCategory: v.optional(
      v.union(
        v.literal("supreme_court"),
        v.literal("high_court"),
        v.literal("gazette"),
        v.literal("legislation"),
        v.literal("news"),
      ),
    ),
    kind: v.union(v.literal("judgment"), v.literal("legislation"), v.literal("news")),
    jurisdiction: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    publishedAt: v.number(),
    fetchedAt: v.optional(v.number()),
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
    urgency: v.optional(v.string()),
    provisions: v.optional(v.array(v.string())),
    documentChecklist: v.optional(v.array(v.string())),
    remedies: v.optional(v.array(v.string())),
    officialResources: v.optional(v.array(v.string())),
    location: v.optional(v.string()),
    summary: v.optional(v.string()),
    consentToShare: v.boolean(),
    contactName: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    pinned: v.optional(v.boolean()),
    customTitle: v.optional(v.string()),
    updatedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_category", ["category"]),

  syncState: defineTable({
    source: v.string(),
    lastRunAt: v.number(),
    lastSuccessAt: v.optional(v.number()),
    lastCursor: v.optional(v.string()),
    itemsIngested: v.number(),
    status: v.string(),
    lastError: v.optional(v.string()),
  }).index("by_source", ["source"]),

  // Phase 3: Approved External Public Discovery Sources & Governance
  publicDiscoverySources: defineTable({
    sourceName: v.string(),
    jurisdictionState: v.string(),
    courtScope: v.optional(v.string()),
    sourceUrl: v.string(),
    collectionPolicy: v.string(),
    collectionMethod: v.union(
      v.literal("approved_feed"),
      v.literal("api_endpoint"),
      v.literal("manual_import"),
    ),
    reliabilityTier: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
    reliabilityScore: v.number(),
    refreshIntervalHours: v.number(),
    enabled: v.boolean(),
    lastRunAt: v.optional(v.number()),
    lastContentHash: v.optional(v.string()),
    changeDetected: v.optional(v.boolean()),
    lastError: v.optional(v.string()),
    recordsCount: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_state", ["jurisdictionState"])
    .index("by_enabled", ["enabled"]),

  // Phase 3: Strictly separate read-only publicly discovered advocates (never bookable / never endorsed)
  publicAdvocateDirectory: defineTable({
    fullName: v.string(),
    normalizedName: v.string(),
    state: v.string(),
    city: v.string(),
    courts: v.array(v.string()),
    practiceAreas: v.array(v.string()),
    enrolmentNo: v.optional(v.string()),
    publicAddress: v.optional(v.string()),
    publicPhone: v.optional(v.string()),
    publicEmail: v.optional(v.string()),
    sourceId: v.id("publicDiscoverySources"),
    sourceName: v.string(),
    sourceUrl: v.string(),
    originalListingUrl: v.optional(v.string()),
    reliabilityTier: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
    reliabilityScore: v.number(),
    contentHash: v.string(),
    isDuplicate: v.boolean(),
    duplicateOfId: v.optional(v.id("publicAdvocateDirectory")),
    isOutdated: v.boolean(),
    lastUpdatedAt: v.number(),
    removedAt: v.optional(v.number()),
    removalReason: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("outdated"),
      v.literal("duplicate"),
      v.literal("removed"),
      v.literal("pending_review"),
    ),
  })
    .index("by_state", ["state"])
    .index("by_city", ["city"])
    .index("by_enrolment", ["enrolmentNo"])
    .index("by_source", ["sourceId"])
    .index("by_status", ["status"]),

  publicCorrectionRequests: defineTable({
    listingId: v.optional(v.id("publicAdvocateDirectory")),
    advocateName: v.string(),
    requestType: v.union(v.literal("correction"), v.literal("removal")),
    requesterEmail: v.string(),
    requesterPhone: v.optional(v.string()),
    enrolmentNo: v.optional(v.string()),
    requestedChanges: v.string(),
    reason: v.string(),
    status: v.union(v.literal("open"), v.literal("approved"), v.literal("rejected")),
    adminNotes: v.optional(v.string()),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_listing", ["listingId"]),

  publicCollectionRuns: defineTable({
    sourceId: v.id("publicDiscoverySources"),
    sourceName: v.string(),
    status: v.union(v.literal("completed"), v.literal("no_change"), v.literal("error")),
    itemsExtracted: v.number(),
    duplicatesSkipped: v.number(),
    outdatedFlagged: v.number(),
    errorMessage: v.optional(v.string()),
    ranAt: v.number(),
  })
    .index("by_source", ["sourceId"])
    .index("by_ran", ["ranAt"]),

  otpVerifications: defineTable({
    userId: v.id("users"),
    target: v.string(),
    purpose: v.union(
      v.literal("email_verify"),
      v.literal("phone_verify"),
      v.literal("mfa_challenge"),
      v.literal("admin_mfa"),
    ),
    channel: v.union(v.literal("email"), v.literal("sms")),
    codeHash: v.string(),
    expiresAt: v.number(),
    attempts: v.number(),
    verifiedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_target", ["target"]),

  loginEvents: defineTable({
    userId: v.optional(v.id("users")),
    email: v.optional(v.string()),
    eventType: v.union(
      v.literal("sign_in"),
      v.literal("sign_in_failed"),
      v.literal("sign_out_all"),
      v.literal("sign_out_others"),
      v.literal("email_verified"),
      v.literal("phone_verified"),
      v.literal("mfa_enabled"),
      v.literal("mfa_disabled"),
      v.literal("mfa_verified"),
      v.literal("password_reset"),
      v.literal("password_changed"),
      v.literal("oauth_signup"),
      v.literal("oauth_linked"),
      v.literal("oauth_unlinked"),
      v.literal("admin_unlock"),
      v.literal("admin_access_denied"),
    ),
    status: v.union(v.literal("success"), v.literal("failed"), v.literal("blocked")),
    detail: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_created", ["createdAt"]),

  adminAccounts: defineTable({
    email: v.string(),
    name: v.string(),
    role: v.union(
      v.literal("super_admin"),
      v.literal("verification_officer"),
      v.literal("compliance_auditor"),
    ),
    mfaRequired: v.boolean(),
    active: v.boolean(),
    lastUnlockAt: v.optional(v.number()),
    createdBy: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_email", ["email"]),

  firmInvitations: defineTable({
    firmId: v.id("firms"),
    email: v.string(),
    role: v.union(v.literal("firm_admin"), v.literal("lawyer")),
    specialty: v.optional(v.string()),
    tokenHash: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("revoked"),
      v.literal("expired"),
    ),
    invitedByUserId: v.id("users"),
    invitedByName: v.optional(v.string()),
    expiresAt: v.number(),
    acceptedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_firm", ["firmId"])
    .index("by_email", ["email"])
    .index("by_token_hash", ["tokenHash"]),

  mfaSessionApprovals: defineTable({
    userId: v.id("users"),
    sessionKey: v.string(),
    verifiedAt: v.number(),
    expiresAt: v.number(),
  }).index("by_user_session", ["userId", "sessionKey"]),

  researchMemos: defineTable({
    firmId: v.optional(v.id("firms")),
    userId: v.id("users"),
    title: v.string(),
    mode: v.string(),
    content: v.string(),
    authorities: v.optional(
      v.array(
        v.object({
          caseName: v.string(),
          excerpt: v.optional(v.string()),
          sourceUrl: v.optional(v.string()),
        }),
      ),
    ),
    sharedWithFirm: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_firm", ["firmId"]),

  rateLimits: defineTable({
    key: v.string(),
    count: v.number(),
    windowStart: v.number(),
    blockedUntil: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  // Phase 6: Commercial SaaS Subscription Catalogue, Billing, Metering, OCR Queue & Backups
  planCatalogueConfigs: defineTable({
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    name: v.optional(v.string()),
    monthlyInrPaise: v.number(),
    annualInrPaise: v.number(),
    trialDays: v.number(),
    aiQueriesPerMonth: v.number(),
    docAnalysesPerMonth: v.number(),
    researchOpsPerMonth: v.number(),
    multiDocOpsPerMonth: v.number(),
    ocrPagesPerMonth: v.number(),
    storageMb: v.number(),
    seatLimit: v.number(),
    gstEnabled: v.optional(v.boolean()),
    gstRatePercent: v.optional(v.number()),
    sacCode: v.optional(v.string()),
    sellerLegalName: v.optional(v.string()),
    sellerGstin: v.optional(v.string()),
    sellerAddress: v.optional(v.string()),
    sellerStateCode: v.optional(v.string()),
    ownerApproved: v.optional(v.boolean()),
    updatedBy: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_plan", ["planId"]),

  billingCustomers: defineTable({
    ownerKey: v.string(),
    ownerType: v.union(v.literal("user"), v.literal("firm")),
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    razorpayCustomerId: v.optional(v.string()),
    billingName: v.string(),
    billingEmail: v.string(),
    billingPhone: v.optional(v.string()),
    gstin: v.optional(v.string()),
    billingAddress: v.optional(v.string()),
    stateCode: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_firm", ["firmId"])
    .index("by_user", ["userId"]),

  subscriptions: defineTable({
    ownerKey: v.string(),
    ownerType: v.union(v.literal("user"), v.literal("firm")),
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    interval: v.union(v.literal("monthly"), v.literal("annual")),
    status: v.union(
      v.literal("free"),
      v.literal("trialing"),
      v.literal("created"),
      v.literal("active"),
      v.literal("past_due"),
      v.literal("cancelled"),
      v.literal("expired"),
      v.literal("halted"),
    ),
    razorpaySubscriptionId: v.optional(v.string()),
    razorpayPlanId: v.optional(v.string()),
    currentPeriodStart: v.number(),
    currentPeriodEnd: v.number(),
    trialEndsAt: v.optional(v.number()),
    cancelAtPeriodEnd: v.boolean(),
    cancelledAt: v.optional(v.number()),
    pendingDowngradePlanId: v.optional(
      v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_firm", ["firmId"])
    .index("by_user", ["userId"])
    .index("by_rzp_sub", ["razorpaySubscriptionId"]),

  billingPayments: defineTable({
    ownerKey: v.string(),
    ownerType: v.union(v.literal("user"), v.literal("firm")),
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    subscriptionId: v.optional(v.id("subscriptions")),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    interval: v.union(v.literal("monthly"), v.literal("annual")),
    razorpayOrderId: v.optional(v.string()),
    razorpayPaymentId: v.optional(v.string()),
    razorpaySubscriptionId: v.optional(v.string()),
    razorpaySignatureVerified: v.boolean(),
    taxablePaise: v.number(),
    gstPaise: v.number(),
    totalPaise: v.number(),
    currency: v.string(),
    status: v.union(
      v.literal("created"),
      v.literal("authorized"),
      v.literal("captured"),
      v.literal("failed"),
      v.literal("refunded"),
      v.literal("disputed"),
    ),
    failureReason: v.optional(v.string()),
    refundId: v.optional(v.string()),
    refundedPaise: v.optional(v.number()),
    refundedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_order", ["razorpayOrderId"])
    .index("by_payment", ["razorpayPaymentId"])
    .index("by_created", ["createdAt"]),

  billingInvoices: defineTable({
    invoiceNumber: v.string(),
    ownerKey: v.string(),
    ownerType: v.union(v.literal("user"), v.literal("firm")),
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    paymentId: v.optional(v.id("billingPayments")),
    subscriptionId: v.optional(v.id("subscriptions")),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    planName: v.string(),
    interval: v.union(v.literal("monthly"), v.literal("annual")),
    customerName: v.string(),
    customerEmail: v.string(),
    customerGstin: v.optional(v.string()),
    customerAddress: v.optional(v.string()),
    sellerName: v.string(),
    sellerGstin: v.string(),
    sellerAddress: v.string(),
    sacCode: v.string(),
    taxRatePercent: v.number(),
    taxablePaise: v.number(),
    cgstPaise: v.number(),
    sgstPaise: v.number(),
    igstPaise: v.number(),
    totalPaise: v.number(),
    currency: v.string(),
    status: v.union(v.literal("paid"), v.literal("refunded"), v.literal("void")),
    periodStart: v.number(),
    periodEnd: v.number(),
    issuedAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_payment", ["paymentId"])
    .index("by_created", ["createdAt"]),

  billingEvents: defineTable({
    ownerKey: v.string(),
    userId: v.optional(v.id("users")),
    firmId: v.optional(v.id("firms")),
    eventType: v.string(),
    summary: v.string(),
    metadata: v.optional(v.any()),
    createdAt: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_created", ["createdAt"]),

  billingWebhookLogs: defineTable({
    razorpayEventId: v.string(),
    eventType: v.string(),
    signatureValid: v.boolean(),
    status: v.union(
      v.literal("processed"),
      v.literal("duplicate"),
      v.literal("rejected"),
      v.literal("failed"),
    ),
    payloadSummary: v.string(),
    error: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_event_id", ["razorpayEventId"])
    .index("by_created", ["createdAt"]),

  usageMeters: defineTable({
    ownerKey: v.string(),
    ownerType: v.union(v.literal("user"), v.literal("firm")),
    userId: v.optional(v.id("users")),
    firmId: v.optional(v.id("firms")),
    periodKey: v.string(),
    aiQueriesCount: v.number(),
    docAnalysesCount: v.number(),
    researchOpsCount: v.number(),
    multiDocOpsCount: v.number(),
    ocrPagesCount: v.number(),
    storageBytesUsed: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner_period", ["ownerKey", "periodKey"])
    .index("by_owner", ["ownerKey"]),

  usageEvents: defineTable({
    idempotencyKey: v.string(),
    ownerKey: v.string(),
    metric: v.union(
      v.literal("aiQueries"),
      v.literal("docAnalyses"),
      v.literal("researchOps"),
      v.literal("multiDocOps"),
      v.literal("ocrPages"),
      v.literal("storageBytes"),
    ),
    amount: v.number(),
    periodKey: v.string(),
    createdAt: v.number(),
  }).index("by_idempotency", ["idempotencyKey"]),

  ocrJobs: defineTable({
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    title: v.string(),
    fileName: v.string(),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    totalPages: v.number(),
    processedPages: v.number(),
    ocrLanguage: v.optional(v.string()),
    status: v.union(
      v.literal("uploaded"),
      v.literal("queued"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
      v.literal("retry_available"),
    ),
    previewSnippet: v.optional(v.string()),
    error: v.optional(v.string()),
    attempts: v.number(),
    idempotencyKey: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_firm", ["firmId"])
    .index("by_status", ["status"]),

  backupRuns: defineTable({
    backupId: v.string(),
    target: v.union(v.literal("s3_r2"), v.literal("local_snapshot")),
    status: v.union(v.literal("completed"), v.literal("failed"), v.literal("verified_restore")),
    tablesCount: v.number(),
    recordsCount: v.number(),
    checksumSha256: v.string(),
    objectKey: v.optional(v.string()),
    encrypted: v.boolean(),
    triggeredBy: v.string(),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_created", ["createdAt"]),

  // Phase 7: Verified Provider Linking & OAuth Security Events
  pendingProviderLinks: defineTable({
    userId: v.id("users"),
    provider: v.union(v.literal("google")),
    targetEmail: v.string(),
    expiresAt: v.number(),
    consumedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_provider_email", ["provider", "targetEmail"]),

  oauthSecurityEvents: defineTable({
    provider: v.string(),
    eventType: v.string(),
    reason: v.string(),
    createdAt: v.number(),
  }).index("by_created", ["createdAt"]),
});
