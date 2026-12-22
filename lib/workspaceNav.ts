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
  return [
    { id: "overview", label: t?.dashboards?.userTabs?.overview || "Overview", icon: LayoutDashboard, href: "/user-dashboard?tab=overview" },
    { id: "cases", label: t?.dashboards?.userTabs?.cases || "My Cases & Intelligence", icon: Briefcase, href: "/user-dashboard?tab=cases" },
    { id: "hearings", label: t?.dashboards?.userTabs?.hearings || "Hearing Calendar", icon: Calendar, href: "/user-dashboard?tab=hearings" },
    { id: "vault", label: t?.dashboards?.userTabs?.vault || "Document Vault", icon: FolderOpen, href: "/user-dashboard?tab=vault" },
    { id: "assistant", label: t?.dashboards?.userTabs?.assistant || "Legal AI Assistant", icon: MessageSquare, href: "/user-dashboard?tab=assistant" },
    { id: "summarizer", label: t?.dashboards?.userTabs?.summarizer || "Document Summarizer", icon: FileSearch, href: "/user-dashboard?tab=summarizer" },
    { id: "lawyers", label: t?.dashboards?.userTabs?.lawyers || "Find Verified Lawyers", icon: Search, href: "/user-dashboard?tab=lawyers" },
    { id: "saved", label: t?.dashboards?.userTabs?.saved || "Saved Lawyers", icon: Bookmark, href: "/user-dashboard?tab=saved" },
    { id: "appointments", label: t?.dashboards?.userTabs?.appointments || "Consultation History", icon: Clock, href: "/user-dashboard?tab=appointments" },
    { id: "documents", label: t?.dashboards?.userTabs?.documents || "Saved Summaries", icon: FileText, href: "/user-dashboard?tab=documents" },
    { id: "notifications", label: t?.dashboards?.userTabs?.notifications || "Notifications", icon: Bell, href: "/user-dashboard?tab=notifications", badge: unreadNotifications },
    { id: "awareness", label: t?.dashboards?.userTabs?.awareness || "Legal Awareness Centre", icon: BookOpen, href: "/user-dashboard?tab=awareness" },
    { id: "support", label: t?.dashboards?.userTabs?.support || "Support & Privacy", icon: HelpCircle, href: "/user-dashboard?tab=support" },
    { id: "settings", label: t?.dashboards?.userTabs?.settings || "Profile & Settings", icon: Settings, href: "/user-dashboard?tab=settings" },
  ];
}

export function getAdvocateWorkspaceNav(
  t: any,
  opts?: { pendingRequests?: number; unreadNotifications?: number; isFirmAdmin?: boolean },
): WorkspaceNavItem[] {
  return [
    { id: "overview", label: t?.dashboards?.lawyerTabs?.overview || "Professional Overview", icon: LayoutDashboard, href: "/dashboard?tab=overview" },
    { id: "requests", label: t?.dashboards?.lawyerTabs?.requests || "Client Requests", icon: Calendar, href: "/dashboard?tab=requests", badge: opts?.pendingRequests },
    { id: "practice", label: t?.dashboards?.lawyerTabs?.practice || "Practice & Matters", icon: Briefcase, href: "/dashboard?tab=practice" },
    { id: "drafting", label: t?.dashboards?.lawyerTabs?.drafting || "Legal Drafting Studio", icon: PenTool, href: "/dashboard?tab=drafting" },
    { id: "assistant", label: t?.dashboards?.lawyerTabs?.assistant || "Advocate AI Assistant", icon: MessageSquare, href: "/dashboard?tab=assistant" },
    { id: "summarizer", label: t?.dashboards?.lawyerTabs?.summarizer || "Case Summarizer", icon: FileSearch, href: "/dashboard?tab=summarizer" },
    { id: "availability", label: t?.dashboards?.lawyerTabs?.availability || "Availability & Slots", icon: Clock, href: "/dashboard?tab=availability" },
    { id: "profile", label: t?.dashboards?.lawyerTabs?.profile || "Profile & KYC", icon: Settings, href: "/dashboard?tab=profile" },
    { id: "notifications", label: t?.dashboards?.lawyerTabs?.notifications || "Notifications", icon: Bell, href: "/dashboard?tab=notifications", badge: opts?.unreadNotifications },
    { id: "leads", label: t?.dashboards?.lawyerTabs?.leads || "Consented Citizen Leads", icon: Users, href: "/dashboard/leads" },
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
  return [
    { id: "lawyers", label: lang === "HI" ? "वकील सत्यापन कतार" : "Verification Queue", icon: ShieldCheck, badge: counts?.lawyers },
    { id: "rolls", label: lang === "HI" ? "आधिकारिक बार रोल्स" : "Bar Council Rolls", icon: Newspaper, badge: counts?.rolls },
    { id: "monitoring", label: lang === "HI" ? "निरंतर निगरानी" : "Monitoring & Reports", icon: Activity, badge: counts?.monitoring },
    { id: "public_data", label: lang === "HI" ? "सार्वजनिक डेटा प्रबंधन" : "Public Discovery Ops", icon: Globe, badge: counts?.publicData },
    { id: "users", label: lang === "HI" ? "उपयोगकर्ता और विश्लेषण" : "Users & Analytics", icon: Users },
    { id: "contacts", label: lang === "HI" ? "संपर्क और सहायता" : "Inquiries & Support", icon: Inbox, badge: counts?.contacts },
    { id: "updates", label: lang === "HI" ? "कानूनी अपडेट प्रकाशित करें" : "Publish Legal Update", icon: FileText },
    { id: "billing", label: lang === "HI" ? "बिलिंग, वेबहुक और बैकअप" : "Billing, Webhooks & Backups", icon: CreditCard },
    { id: "security", label: lang === "HI" ? "प्रशासक और सुरक्षा" : "Admins & Security", icon: ShieldCheck },
    { id: "audit", label: lang === "HI" ? "ऑडिट लॉग्स" : "Audit & Monitoring", icon: Clock },
  ];
}
