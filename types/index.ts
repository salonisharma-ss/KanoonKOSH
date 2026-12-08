/**
 * NyayaSetu — Core TypeScript Type Definitions
 * Shared types for frontend interfaces, models, and domain entities.
 */

export type UserRole = "citizen" | "advocate" | "firm" | "admin";

export interface UserProfile {
  id?: string;
  fullName: string;
  email: string;
  role: UserRole;
  phone?: string;
  city?: string;
  avatarUrl?: string;
  // Citizen specific
  primaryInterest?: string;
  // Advocate specific
  bciEnrolmentNo?: string;
  stateBarCouncil?: string;
  enrolmentYear?: number;
  practiceAreas?: string[];
  chamberAddress?: string;
  verified?: boolean;
}

export interface LegalMatter {
  id: string;
  title: string;
  clientName: string;
  matterType: string;
  court: string;
  caseNumber?: string;
  status: "Active" | "Pending Intake" | "Hearing Scheduled" | "Disposed";
  statutes: string[];
  nextHearingDate?: string;
  createdAt: string;
  summary: string;
}

export interface LegalPrecedent {
  id: string;
  caseTitle: string;
  citation: string;
  court: string;
  decisionDate: string;
  bench: string[];
  statutes: string[];
  ratioSummary: string;
  sourceUrl?: string;
  groundedRatio: string;
}

export interface LegalNoticeAnalysis {
  sender: string;
  recipient: string;
  noticeDate?: string;
  responseDeadlineDays?: number;
  statutoryGrounds: string[];
  demands: string[];
  potentialRisks: string[];
  recommendedSteps: string[];
  plainSummary: string;
}

export interface AdvocateDirectoryItem {
  id: string;
  name: string;
  enrolmentNo: string;
  city: string;
  primaryCourt: string;
  practiceAreas: string[];
  experienceYears: number;
  rating?: number;
  isVerified: boolean;
  contactEmail?: string;
  phone?: string;
}

export interface CitizenLegalQuery {
  id: string;
  query: string;
  category: string;
  language: "en" | "hi";
  createdAt: string;
  responseSummary?: string;
  statutoryCitations?: string[];
}
