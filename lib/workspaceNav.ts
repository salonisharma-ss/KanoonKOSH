import {
  LayoutDashboard,
  Briefcase,
  Calendar,
  FolderOpen,
  MessageSquare,
  FileSearch,
  Search,
  Bookmark,
  Clock,
  FileText,
  Bell,
  HelpCircle,
  Settings,
  PenTool,
  Users,
  ShieldCheck,
  Inbox,
  Newspaper,
  Activity,
  Globe,
  BookOpen,
  CreditCard,
} from "lucide-react";
import type { WorkspaceNavItem } from "@/components/WorkspaceShell";

export function getCitizenWorkspaceNav(
  t: any,
  unreadNotifications = 0,
): WorkspaceNavItem[] {
  const g = t?.nav?.groups;
  return [
    { id: "overview", group: g?.overview || "Overview", label: t?.dashboards?.userTabs?.overview || "Overview", icon: LayoutDashboard, href: "/user-dashboard?tab=overview" },
    { id: "assistant", group: g?.aiTools || "AI Legal Help", label: t?.dashboards?.userTabs?.assistant || "Legal AI Assistant", icon: MessageSquare, href: "/user-dashboard?tab=assistant" },
    { id: "summarizer", group: g?.aiTools || "AI Legal Help", label: t?.dashboards?.userTabs?.summarizer || "Document Summarizer", icon: FileSearch, href: "/user-dashboard?tab=summarizer" },
    { id: "awareness", group: g?.aiTools || "AI Legal Help", label: t?.dashboards?.userTabs?.awareness || "Legal Awareness Centre", icon: BookOpen, href: "/user-dashboard?tab=awareness" },
    { id: "cases", group: g?.casesRecords || "Cases & Records", label: t?.dashboards?.userTabs?.cases || "My Cases & Intelligence", icon: Briefcase, href: "/user-dashboard?tab=cases" },
    { id: "hearings", group: g?.casesRecords || "Cases & Records", label: t?.dashboards?.userTabs?.hearings || "Hearing Calendar", icon: Calendar, href: "/user-dashboard?tab=hearings" },
    { id: "vault", group: g?.casesRecords || "Cases & Records", label: t?.dashboards?.userTabs?.vault || "Document Vault", icon: FolderOpen, href: "/user-dashboard?tab=vault" },
    { id: "documents", group: g?.casesRecords || "Cases & Records", label: t?.dashboards?.userTabs?.documents || "Saved Summaries", icon: FileText, href: "/user-dashboard?tab=documents" },
    { id: "lawyers", group: g?.advocates || "Advocates & Bookings", label: t?.dashboards?.userTabs?.lawyers || "Find Verified Lawyers", icon: Search, href: "/user-dashboard?tab=lawyers" },
    { id: "saved", group: g?.advocates || "Advocates & Bookings", label: t?.dashboards?.userTabs?.saved || "Saved Lawyers", icon: Bookmark, href: "/user-dashboard?tab=saved" },
    { id: "appointments", group: g?.advocates || "Advocates & Bookings", label: t?.dashboards?.userTabs?.appointments || "Consultation History", icon: Clock, href: "/user-dashboard?tab=appointments" },
    { id: "notifications", group: g?.account || "Account & Support", label: t?.dashboards?.userTabs?.notifications || "Notifications", icon: Bell, href: "/user-dashboard?tab=notifications", badge: unreadNotifications },
    { id: "support", group: g?.account || "Account & Support", label: t?.dashboards?.userTabs?.support || "Support & Privacy", icon: HelpCircle, href: "/user-dashboard?tab=support" },
    { id: "settings", group: g?.account || "Account & Support", label: t?.dashboards?.userTabs?.settings || "Profile & Settings", icon: Settings, href: "/user-dashboard?tab=settings" },
  ];
}

export function getAdvocateWorkspaceNav(
  t: any,
  opts?: { pendingRequests?: number; unreadNotifications?: number; isFirmAdmin?: boolean },
): WorkspaceNavItem[] {
  const g = t?.nav?.groups;
  return [
    { id: "overview", group: g?.chambers || "Chambers", label: t?.dashboards?.lawyerTabs?.overview || "Professional Overview", icon: LayoutDashboard, href: "/dashboard?tab=overview" },
    { id: "requests", group: g?.clientsMatters || "Clients, Matters & Leads", label: t?.dashboards?.lawyerTabs?.requests || "Client Requests", icon: Calendar, href: "/dashboard?tab=requests", badge: opts?.pendingRequests },
    { id: "practice", group: g?.clientsMatters || "Clients, Matters & Leads", label: t?.dashboards?.lawyerTabs?.practice || "Practice & Matters", icon: Briefcase, href: "/dashboard?tab=practice" },
    { id: "leads", group: g?.clientsMatters || "Clients, Matters & Leads", label: t?.dashboards?.lawyerTabs?.leads || "Consented Citizen Leads", icon: Users, href: "/dashboard/leads" },
    { id: "drafting", group: g?.researchDrafting || "Research & Drafting", label: t?.dashboards?.lawyerTabs?.drafting || "Legal Drafting Studio", icon: PenTool, href: "/dashboard?tab=drafting" },
    { id: "assistant", group: g?.researchDrafting || "Research & Drafting", label: t?.dashboards?.lawyerTabs?.assistant || "Advocate AI Assistant", icon: MessageSquare, href: "/dashboard?tab=assistant" },
    { id: "summarizer", group: g?.researchDrafting || "Research & Drafting", label: t?.dashboards?.lawyerTabs?.summarizer || "Case Summarizer", icon: FileSearch, href: "/dashboard?tab=summarizer" },
    { id: "availability", group: g?.scheduleProfile || "Schedule & Verification", label: t?.dashboards?.lawyerTabs?.availability || "Availability & Slots", icon: Clock, href: "/dashboard?tab=availability" },
    { id: "profile", group: g?.scheduleProfile || "Schedule & Verification", label: t?.dashboards?.lawyerTabs?.profile || "Profile & KYC", icon: Settings, href: "/dashboard?tab=profile" },
    { id: "notifications", group: g?.scheduleProfile || "Schedule & Verification", label: t?.dashboards?.lawyerTabs?.notifications || "Notifications", icon: Bell, href: "/dashboard?tab=notifications", badge: opts?.unreadNotifications },
  ];
}

export function getAdminWorkspaceNav(
  lang: "EN" | "HI",
  counts?: {
    lawyers?: number;
    contacts?: number;
    rolls?: number;
    monitoring?: number;
    publicData?: number;
  },
): WorkspaceNavItem[] {
  const hi = lang === "HI";
  const g1 = hi ? "बार सत्यापन और निगरानी" : "Bar Verification & Safety";
  const g2 = hi ? "डायरेक्टरी और गजट" : "Directory & Gazette";
  const g3 = hi ? "प्लेटफ़ॉर्म और राजस्व" : "Platform & Revenue";
  const g4 = hi ? "सुरक्षा और ऑडिट" : "Security & Audit";
  return [
    { id: "lawyers", group: g1, label: hi ? "वकील सत्यापन कतार" : "Verification Queue", icon: ShieldCheck, badge: counts?.lawyers },
    { id: "rolls", group: g1, label: hi ? "आधिकारिक बार रोल्स" : "Bar Council Rolls", icon: Newspaper, badge: counts?.rolls },
    { id: "monitoring", group: g1, label: hi ? "निरंतर निगरानी" : "Monitoring & Reports", icon: Activity, badge: counts?.monitoring },
    { id: "public_data", group: g2, label: hi ? "सार्वजनिक डेटा प्रबंधन" : "Public Discovery Ops", icon: Globe, badge: counts?.publicData },
    { id: "updates", group: g2, label: hi ? "कानूनी अपडेट प्रकाशित करें" : "Publish Legal Update", icon: FileText },
    { id: "users", group: g3, label: hi ? "उपयोगकर्ता और विश्लेषण" : "Users & Analytics", icon: Users },
    { id: "contacts", group: g3, label: hi ? "संपर्क और सहायता" : "Inquiries & Support", icon: Inbox, badge: counts?.contacts },
    { id: "billing", group: g3, label: hi ? "बिलिंग, वेबहुक और बैकअप" : "Billing, Webhooks & Backups", icon: CreditCard },
    { id: "security", group: g4, label: hi ? "प्रशासक और सुरक्षा" : "Admins & Security", icon: ShieldCheck },
    { id: "audit", group: g4, label: hi ? "ऑडिट लॉग्स" : "Audit & Monitoring", icon: Clock },
  ];
}
