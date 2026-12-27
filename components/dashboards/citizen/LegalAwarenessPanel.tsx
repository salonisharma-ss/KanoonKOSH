"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import {
  BookOpen,
  Scale,
  ShieldCheck,
  HelpCircle,
  PhoneCall,
  MapPin,
  Newspaper,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Search,
  CheckCircle2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";

const BASIC_RIGHTS = [
  {
    titleEn: "Police & Arrest Rights (BNSS 2023)",
    titleHi: "पुलिस और गिरफ्तारी के अधिकार (BNSS 2023)",
    pointsEn: [
      "Right to know the exact grounds of arrest and communicate with family or counsel immediately.",
      "Right to Zero FIR at any police station regardless of jurisdiction (BNSS Sec 173).",
      "Must be produced before a Judicial Magistrate within 24 hours of arrest.",
      "Free legal aid eligibility via District Legal Services Authority (DLSA / NALSA 15100).",
    ],
    pointsHi: [
      "गिरफ्तारी का कारण जानने और तुरंत परिवार या वकील को सूचित करने का अधिकार।",
      "किसी भी थाने में बिना क्षेत्राधिकार की बाध्यता के Zero FIR दर्ज कराने का अधिकार (BNSS Sec 173)।",
      "गिरफ्तारी के 24 घंटे के भीतर मजिस्ट्रेट के सामने पेश किया जाना अनिवार्य है।",
      "DLSA / NALSA 15100 के माध्यम से निःशुल्क कानूनी सहायता का अधिकार।",
    ],
  },
  {
    titleEn: "Consumer Protection Rights (CPA 2019)",
    titleHi: "उपभोक्ता संरक्षण अधिकार (CPA 2019)",
    pointsEn: [
      "Right to seek refund, replacement, and compensation for defective goods or deficient services.",
      "Right to file online consumer complaints from home or workplace via e-Daakhil.",
      "Jurisdiction up to ₹50 Lakh lies with District Consumer Disputes Redressal Commission.",
    ],
    pointsHi: [
      "खराब सामान या सेवा में कमी पर रिफंड, बदलाव और मुआवजा मांगने का अधिकार।",
      "e-Daakhil पोर्टल से अपने शहर से ऑनलाइन उपभोक्ता शिकायत दर्ज करने की सुविधा।",
      "₹50 लाख तक के दावे जिला उपभोक्ता आयोग में सुने जाते हैं।",
    ],
  },
  {
    titleEn: "Tenant & Security Deposit Protections",
    titleHi: "किरायेदार और सिक्योरिटी डिपॉजिट अधिकार",
    pointsEn: [
      "Landlords cannot forcibly evict a tenant without due legal process and valid statutory notice.",
      "Always execute a written rent agreement clearly stating notice period and deposit refund terms.",
      "Disputes on unpaid deposit or unlawful eviction go to Civil Court or the State Rent Authority.",
    ],
    pointsHi: [
      "मकान मालिक बिना कानूनी प्रक्रिया और वैध नोटिस के जबरन घर खाली नहीं करा सकता।",
      "हमेशा लिखित रेंट एग्रीमेंट बनाएं जिसमें नोटिस अवधि और डिपॉजिट वापसी की शर्तें साफ हों।",
      "डिपॉजिट या बेदखली विवाद सिविल कोर्ट या राज्य रेंट अथॉरिटी में सुने जाते हैं।",
    ],
  },
  {
    titleEn: "Cyber Fraud & Digital Privacy (IT Act & DPDP)",
    titleHi: "साइबर फ्रॉड और डिजिटल सुरक्षा (IT Act & DPDP)",
    pointsEn: [
      "Report financial cyber fraud immediately on 1930 or cybercrime.gov.in within the Golden Hour to freeze funds.",
      "Under the DPDP Act 2023, citizens have the right to consent control, correction, and data erasure.",
    ],
    pointsHi: [
      "वित्तीय साइबर धोखाधड़ी होने पर तुरंत 1930 या cybercrime.gov.in पर रिपोर्ट करें ताकि पैसा होल्ड हो सके।",
      "DPDP Act 2023 के तहत नागरिकों को अपने निजी डेटा की सहमति और डेटा हटाने (Erasure) का अधिकार है।",
    ],
  },
];

const INDIAN_ACTS = [
  {
    act: "Bharatiya Nyaya Sanhita (BNS), 2023 & BNSS, 2023",
    scope: "Criminal Substantive Law & Procedure (replaced IPC / CrPC)",
    highlights: "Zero FIR, e-FIR workflows, victim-centric timelines, community service penalties, bail safeguards.",
    url: "https://www.indiacode.nic.in",
  },
  {
    act: "Consumer Protection Act, 2019",
    scope: "E-commerce, Goods & Service Deficiency",
    highlights: "Central Consumer Protection Authority (CCPA), mediation cells, e-Daakhil digital filing.",
    url: "https://www.indiacode.nic.in",
  },
  {
    act: "Right to Information (RTI) Act, 2005",
    scope: "Public Authority Transparency",
    highlights: "Obtain certified government records within 30 days (48 hours if life & liberty involved).",
    url: "https://rtionline.gov.in",
  },
  {
    act: "Negotiable Instruments Act, 1881 (Section 138)",
    scope: "Cheque Dishonour & Recovery",
    highlights: "Mandatory written demand notice within 30 days of bank Return Memo; 15-day cure window.",
    url: "https://www.indiacode.nic.in",
  },
  {
    act: "Real Estate (Regulation and Development) Act (RERA), 2016",
    scope: "Builder Delay & Homebuyer Rights",
    highlights: "Interest for delayed possession, refund guarantees, and State RERA Tribunal fast-track.",
    url: "https://www.indiacode.nic.in",
  },
  {
    act: "Digital Personal Data Protection (DPDP) Act, 2023",
    scope: "Personal Data Governance",
    highlights: "Notice & explicit consent, data correction/erasure rights, Data Protection Board grievance redressal.",
    url: "https://www.meity.gov.in",
  },
];

const PROCEDURE_GUIDES = [
  {
    title: "1. Replying to or Sending a Legal Notice",
    steps: [
      "Note the exact date on the envelope and notice — Indian practice commonly gives 7, 15, or 30 days to reply.",
      "Collect all invoices, agreements, WhatsApp/email threads, and payment proofs first.",
      "Send a formal point-by-point reply via Registered Post AD + email keeping tracking receipts.",
    ],
  },
  {
    title: "2. Filing a Consumer Complaint on e-Daakhil",
    steps: [
      "First escalate in writing to customer support or the National Consumer Helpline (1915).",
      "Prepare an index, affidavit, memo of parties, chronological dates, and payment receipts.",
      "Register on edaakhil.nic.in, choose the District Commission where you reside/work, and upload PDFs.",
    ],
  },
  {
    title: "3. Filing an FIR or Zero FIR (BNSS Sec 173)",
    steps: [
      "Submit a written complaint signed in duplicate at the nearest Police Station and obtain a stamped receiving copy.",
      "For cognizable offences occurring elsewhere, insist on a Zero FIR for transfer to the jurisdictional station.",
      "If police refuse registration, send the complaint by Registered Post to the SP (BNSS Sec 173(4)) or approach a Magistrate.",
    ],
  },
  {
    title: "4. Alternative Dispute Resolution & Lok Adalat",
    steps: [
      "Pre-litigation Lok Adalats under NALSA settle traffic challans, bank disputes, utility bills, and civil claims at zero court fee.",
      "A Lok Adalat award is final, binding, and has the status of a civil court decree.",
    ],
  },
];

const FAQS = [
  {
    q: "Do I always need a lawyer to file on e-Daakhil or RTI Online?",
    a: "No. Citizens may represent themselves in person before Consumer Commissions and file RTI applications directly online, though consulting a verified advocate is helpful for complex disputes or higher stakes.",
  },
  {
    q: "What happens if I ignore a Section 138 NI Act cheque bounce notice?",
    a: "If payment is not cleared within 15 days of receiving a valid statutory notice sent within 30 days of the bank Return Memo, the payee can initiate criminal-complaint proceedings before a Judicial Magistrate within the next 30 days.",
  },
  {
    q: "Who qualifies for Free Legal Aid in India?",
    a: "Under Section 12 of the Legal Services Authorities Act 1987, women, children, SC/ST citizens, victims of trafficking/disaster, industrial workmen, persons in custody, and individuals below statutory income thresholds receive free legal representation via NALSA/SLSA/DLSA.",
  },
  {
    q: "Can KanoonKOSH AI represent me in court or provide binding legal advice?",
    a: "No. All AI summaries, checklists, and guidance in KanoonKOSH are strictly informational to help you organize your facts and prepare informed questions for a verified advocate.",
  },
];

const OFFICIAL_AIDS = [
  { name: "NALSA Free Legal Aid Helpline", detail: "Call 15100 · Free legal counsel & Lok Adalat support", url: "https://nalsa.gov.in" },
  { name: "eCourts India Services", detail: "Check CNR number, case status, cause lists & orders", url: "https://services.ecourts.gov.in" },
  { name: "National Cyber Crime Reporting Portal", detail: "Call 1930 · Online financial & digital crime complaints", url: "https://cybercrime.gov.in" },
  { name: "National Consumer Helpline (NCH)", detail: "Call 1915 · Pre-litigation consumer grievance escalation", url: "https://consumerhelpline.gov.in" },
  { name: "Tele-Law (DoJ India)", detail: "Pre-litigation legal advice via CSC & mobile app", url: "https://www.tele-law.in" },
  { name: "India Code Digital Repository", detail: "Official updated Central & State Acts of India", url: "https://www.indiacode.nic.in" },
];

const STATE_INFO: Record<
  string,
  { highCourt: string; slsa: string; portals: string; notes: string }
> = {
  Delhi: {
    highCourt: "High Court of Delhi (Sher Shah Road, New Delhi)",
    slsa: "Delhi State Legal Services Authority (DSLSA) — Helpline 1516 / 15100",
    portals: "District Courts (Tis Hazari, Saket, Patiala House, Rohini, Dwarka, Karkardooma) · Delhi Rent Control",
    notes: "Permanent Lok Adalats active for electricity, telecom, insurance, and motor accident claims.",
  },
  Maharashtra: {
    highCourt: "Bombay High Court (Principal Seat Mumbai; Benches at Nagpur, Aurangabad, Goa)",
    slsa: "Maharashtra State Legal Services Authority (MSLSA)",
    portals: "MahaRERA · Maharashtra Rent Control Act Authorities · State Consumer Commission Mumbai",
    notes: "Strong MahaRERA online homebuyer grievance redressal and e-filing before City Civil & District Courts.",
  },
  Rajasthan: {
    highCourt: "Rajasthan High Court (Principal Seat Jodhpur; Bench at Jaipur)",
    slsa: "Rajasthan State Legal Services Authority (RSLSA) — Jodhpur & Jaipur",
    portals: "Rajasthan Rent Tribunal (jaipur/jodhpur/district HQs) · RERA Rajasthan",
    notes: "Bar Council of Rajasthan maintains an online enrolled advocate directory; Lok Adalats run quarterly across 33+ districts.",
  },
  Karnataka: {
    highCourt: "High Court of Karnataka (Bengaluru; Benches at Dharwad & Kalaburagi)",
    slsa: "Karnataka State Legal Services Authority (KSLSA)",
    portals: "Karnataka RERA · Bengaluru Urban District Consumer Commissions · eCourts",
    notes: "High adoption of e-Filing and Mediation Centre conciliation in Bengaluru Commercial & Family Courts.",
  },
  "Tamil Nadu": {
    highCourt: "Madras High Court (Chennai; Bench at Madurai)",
    slsa: "Tamil Nadu State Legal Services Authority (TNSLSA)",
    portals: "TNRERA · TN Regulation of Rights and Responsibilities of Landlords and Tenants Act Authorities",
    notes: "Compulsory tenancy agreement registration applies under the TN Tenancy framework.",
  },
  "Uttar Pradesh": {
    highCourt: "High Court of Judicature at Allahabad (Principal Seat Allahabad; Bench at Lucknow)",
    slsa: "Uttar Pradesh State Legal Services Authority (UPSLSA)",
    portals: "UP RERA (Lucknow & NCR Bench) · UP Regulation of Urban Premises Tenancy Act Authorities",
    notes: "Major NCR homebuyer matters before UP RERA Greater Noida/Lucknow benches and District Consumer Commissions.",
  },
};

export default function LegalAwarenessPanel() {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const updates = useQuery(api.updates.feed, { limit: 6 });

  const [selectedState, setSelectedState] = useState("Delhi");
  const [actSearch, setActSearch] = useState("");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const filteredActs = INDIAN_ACTS.filter(
    (a) =>
      !actSearch.trim() ||
      `${a.act} ${a.scope} ${a.highlights}`.toLowerCase().includes(actSearch.toLowerCase()),
  );

  const stateDetails = STATE_INFO[selectedState] ?? STATE_INFO.Delhi;

  return (
    <div className="space-y-6">
      {/* Clean Light Header */}
      <div className="kanoon-card p-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#faf9f6] px-3 py-1 text-xs font-semibold text-[#0f2342]">
          <BookOpen size={14} className="text-[#1d4ed8]" />
          <span>{hi ? "नागरिक कानूनी जागरूकता केंद्र" : "Citizen Legal Awareness & Empowerment Centre"}</span>
        </div>
        <h2 className="font-editorial mt-3 text-2xl font-bold text-[#0f2342]">
          {hi
            ? "अपने मौलिक अधिकार, भारतीय कानून और सरकारी सहायता पोर्टल जानें"
            : "Know Your Legal Rights, Indian Acts, Procedures & Official Helplines"}
        </h2>
        <p className="mt-1.5 text-sm text-[#475569] max-w-3xl leading-relaxed">
          {hi
            ? "यह केंद्र सरल हिंदी और अंग्रेजी में बुनियादी कानूनी जानकारी, प्रक्रिया गाइड, राज्य-वार अदालत विवरण और आधिकारिक हेल्पलाइन प्रदान करता है।"
            : "Plain-language guides to Indian legal rights, central legislations, step-by-step filing procedures, state portals, and official helplines."}
        </p>
      </div>

      {/* 1. Basic Legal Rights */}
      <section className="space-y-3">
        <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
          <ShieldCheck size={17} className="text-emerald-600" />
          <span>{hi ? "1. बुनियादी कानूनी अधिकार" : "1. Basic Legal Rights Every Citizen Should Know"}</span>
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {BASIC_RIGHTS.map((card) => (
            <div key={card.titleEn} className="kanoon-card space-y-2.5">
              <h4 className="text-sm font-black text-[#081a33]">
                {hi ? card.titleHi : card.titleEn}
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {(hi ? card.pointsHi : card.pointsEn).map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Indian Acts & Legislation Explorer */}
      <section className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
            <Scale size={17} className="text-blue-600" />
            <span>{hi ? "2. प्रमुख भारतीय अधिनियम और कानून" : "2. Key Indian Acts & Legislation Guide"}</span>
          </h3>
          <div className="relative w-full sm:w-64">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input !pl-8 text-xs py-1.5"
              placeholder={hi ? "कानून खोजें..." : "Search Act or topic..."}
              value={actSearch}
              onChange={(e) => setActSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredActs.map((item) => (
            <div key={item.act} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
              <p className="font-black text-[#081a33]">{item.act}</p>
              <p className="text-[11px] font-semibold text-blue-700">{item.scope}</p>
              <p className="text-slate-600 leading-relaxed">{item.highlights}</p>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-[11px] font-bold text-[#3157d5] hover:underline"
              >
                <span>Official Repository</span>
                <ExternalLink size={11} />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Procedure Guides & 4. Official Legal Aid Resources */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="kanoon-card space-y-3">
          <h3 className="text-base font-black text-[#081a33]">
            {hi ? "3. चरण-दर-चरण कानूनी प्रक्रिया गाइड" : "3. Step-by-Step Legal Procedure Guides"}
          </h3>
          <div className="space-y-3">
            {PROCEDURE_GUIDES.map((g) => (
              <div key={g.title} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1.5">
                <p className="font-black text-[#081a33]">{g.title}</p>
                <ol className="list-decimal pl-4 space-y-1 text-slate-600">
                  {g.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <section className="kanoon-card space-y-3">
          <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
            <PhoneCall size={16} className="text-emerald-600" />
            <span>{hi ? "4. आधिकारिक कानूनी सहायता और हेल्पलाइन" : "4. Official Legal Aid & Government Portals"}</span>
          </h3>
          <div className="space-y-2.5">
            {OFFICIAL_AIDS.map((aid) => (
              <a
                key={aid.name}
                href={aid.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs transition hover:border-blue-300 hover:bg-blue-50/40"
              >
                <div>
                  <p className="font-black text-[#081a33]">{aid.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{aid.detail}</p>
                </div>
                <ExternalLink size={14} className="shrink-0 text-blue-600" />
              </a>
            ))}
          </div>
        </section>
      </div>

      {/* 5. State-Wise Legal Information & 6. FAQs */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="kanoon-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
              <MapPin size={16} className="text-amber-600" />
              <span>{hi ? "5. राज्य-वार कानूनी जानकारी" : "5. State-Wise Legal Information"}</span>
            </h3>
            <select
              className="input text-xs w-44 py-1.5"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
            >
              {Object.keys(STATE_INFO).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400">High Court</span>
              <p className="font-bold text-[#081a33]">{stateDetails.highCourt}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400">State Legal Services Authority</span>
              <p className="font-semibold text-slate-700">{stateDetails.slsa}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400">Key Tribunals &amp; Commissions</span>
              <p className="text-slate-600">{stateDetails.portals}</p>
            </div>
            <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-2">{stateDetails.notes}</p>
          </div>
        </section>

        <section className="kanoon-card space-y-3">
          <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
            <HelpCircle size={16} className="text-blue-600" />
            <span>{hi ? "6. सामान्य कानूनी प्रश्न (FAQs)" : "6. Frequently Asked Legal Questions"}</span>
          </h3>
          <div className="space-y-2">
            {FAQS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="w-full flex items-center justify-between gap-2 p-3 text-left text-xs font-bold text-[#081a33]"
                  >
                    <span>{faq.q}</span>
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {open && <p className="px-3 pb-3 text-xs text-slate-600 leading-relaxed">{faq.a}</p>}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 7. Live Important Legal Updates */}
      <section className="kanoon-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
            <Newspaper size={16} className="text-blue-600" />
            <span>{hi ? "7. नवीनतम कानूनी अपडेट और निर्णय" : "7. Important Legal Updates & Judgments"}</span>
          </h3>
          <a href="/updates" className="text-xs font-bold text-blue-600 hover:underline">
            Open Full Legal Updates Feed →
          </a>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(updates ?? []).map((u: any) => (
            <div key={u._id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
              <span className="badge text-[10px] uppercase">{u.kind}</span>
              <p className="font-bold text-[#081a33] line-clamp-2">{u.title}</p>
              <p className="text-slate-600 line-clamp-2">{u.summary}</p>
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                <span>{u.source}</span>
                <span>{new Date(u.publishedAt).toLocaleDateString("en-IN")}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
