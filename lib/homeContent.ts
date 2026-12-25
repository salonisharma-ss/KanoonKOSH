import { AppLanguage } from "./i18n";

export interface LocalizedLawArea {
  name: string;
  statutes: string;
  desc: string;
  query: string;
}

export interface LocalizedPillar {
  title: string;
  desc: string;
  link: string;
  tag: string;
  category: "citizen" | "advocate" | "resources";
  image: string;
}

export interface LocalizedPersona {
  id: string;
  label: string;
  headline: string;
  subtext: string;
  image: string;
  points: string[];
  actionText: string;
  actionLink: string;
}

export interface LocalizedFaq {
  q: string;
  a: string;
}

export interface LocalizedStep {
  num: string;
  title: string;
  desc: string;
}

export const HOME_CONTENT: Record<
  AppLanguage,
  {
    lawAreas: LocalizedLawArea[];
    pillars: LocalizedPillar[];
    personas: LocalizedPersona[];
    steps: LocalizedStep[];
    faqs: LocalizedFaq[];
    authBullets: string[];
  }
> = {
  EN: {
    lawAreas: [
      {
        name: "Criminal Law",
        statutes: "BNS 2023 • BNSS 2023 • BSA 2023 • POCSO",
        desc: "Understand charges, bail provisions, FIR procedures, and trial stages under the newly enacted Bharatiya criminal codes.",
        query: "Bail provisions under BNSS 2023",
      },
      {
        name: "Motor Vehicles & MACT",
        statutes: "Motor Vehicles Act 1988 • MACT Rules",
        desc: "Compensation claims for road accidents, third-party insurance liability, and tribunal calculation principles.",
        query: "Motor accident compensation calculation under Section 166",
      },
      {
        name: "Consumer Protection",
        statutes: "Consumer Protection Act 2019",
        desc: "Defective goods, service deficiencies, unfair trade practices, and District Commission filing steps.",
        query: "Procedure to file consumer complaint for defective appliance",
      },
      {
        name: "Property & Tenancy",
        statutes: "Transfer of Property Act 1882 • Rent Control",
        desc: "Eviction notices, security deposit disputes, lease agreements, and title transfer regulations.",
        query: "Eviction notice requirements under Section 106 TPA",
      },
      {
        name: "Corporate & Commercial",
        statutes: "Companies Act 2013 • NI Act (Sec 138)",
        desc: "Cheque bounce proceedings, statutory demand notices, corporate compliance, and director duties.",
        query: "Statutory notice period for cheque bounce under Section 138 NI Act",
      },
      {
        name: "Constitutional & Rights",
        statutes: "Constitution of India • RTI Act 2005",
        desc: "Fundamental rights enforcement under Article 32/226, writ petitions, and public authority information requests.",
        query: "How to file an RTI application online",
      },
      {
        name: "Family & Matrimonial",
        statutes: "Hindu Marriage Act • PWDVA 2005 • BNSS 144",
        desc: "Maintenance petitions, domestic violence protection orders, custody rights, and mutual divorce procedures.",
        query: "Maintenance claim guidelines under Indian law",
      },
      {
        name: "Cyber & Digital Data",
        statutes: "IT Act 2000 • DPDP Act 2023",
        desc: "Online fraud, financial phishing remedies, cyber cell complaints, and personal data privacy safeguards.",
        query: "Reporting unauthorized online banking transaction to Cyber Cell",
      },
      {
        name: "Arbitration & Dispute Resolution",
        statutes: "Arbitration & Conciliation Act 1996",
        desc: "Section 9 interim relief, Section 11 arbitrator appointments, and enforcement of arbitral awards.",
        query: "Appointment of arbitrator under Section 11",
      },
      {
        name: "Workplace & Labour",
        statutes: "Industrial Disputes • POSH Act 2013",
        desc: "Wrongful termination, unpaid gratuity/salary claims, and Internal Committee workplace grievance protocols.",
        query: "Employer obligations under POSH Act",
      },
    ],
    pillars: [
      {
        title: "AI Legal Assistant",
        desc: "Ask questions across Indian statutes. Receive plain-language explanations with statutory citations.",
        link: "/citizen",
        tag: "Plain Language",
        category: "citizen",
        image: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Precedent Research",
        desc: "Search Supreme Court and High Court judgments with verified citations and case ratios.",
        link: "/updates",
        tag: "Verifiable Citations",
        category: "resources",
        image: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Document Intelligence",
        desc: "Upload or paste legal notices, summons, and agreements. Extract obligations, deadlines, and risks.",
        link: "/summarizer",
        tag: "Instant OCR & Summary",
        category: "citizen",
        image: "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "AI Legal Drafting",
        desc: "Generate court-ready legal notices, MACT claim petitions, demand letters, and written statements.",
        link: "/dashboard?tab=drafting",
        tag: "Assisted Drafting",
        category: "advocate",
        image: "https://images.unsplash.com/photo-1589994965851-a8f479c573a9?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Chambers Suite",
        desc: "Centralized client CRM, matter intake workflows, and statutory evidentiary checklists.",
        link: "/dashboard?tab=practice",
        tag: "Practice Management",
        category: "advocate",
        image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Advocate Directory",
        desc: "Connect citizens with verified advocates across High Courts and cities. BCI-aligned discovery.",
        link: "/marketplace",
        tag: "BCI Directory",
        category: "advocate",
        image: "https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Citizen Rights & Remedies",
        desc: "Understand your rights under consumer law, tenancy acts, and motor accidents in everyday words.",
        link: "/citizen",
        tag: "Know Your Rights",
        category: "citizen",
        image: "https://images.unsplash.com/photo-1575505586569-646b2ca898fc?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Legal Updates & Gazette",
        desc: "Real-time curated feed of Supreme Court rulings, high court ratios, and gazette notifications.",
        link: "/updates",
        tag: "Daily Gazette Feed",
        category: "resources",
        image: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "Privacy & Data Protection",
        desc: "Automatic PII masking (Aadhaar, phone, names). Strict data protection under the DPDP Act 2023.",
        link: "/privacy",
        tag: "DPDP Act Aligned",
        category: "resources",
        image: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=700&q=80",
      },
    ],
    personas: [
      {
        id: "lawyers",
        label: "Lawyers & Advocates",
        headline: "Research faster, draft smarter, and manage chambers with ease.",
        subtext: "Designed specifically for independent advocates and legal chambers handling daily civil, criminal, and motor accident matters.",
        image: "/images/lawyer-workspace.jpg.jpg",
        points: [
          "Grounded Indian Kanoon precedent research with direct citation verification",
          "Assisted drafting studio for legal demand notices and claim petitions",
          "Client CRM with guided intake checklists for evidentiary requirements",
          "Verified Bar Council enrolment directory profile for public discovery",
        ],
        actionText: "Open Lawyer Chambers",
        actionLink: "/dashboard",
      },
      {
        id: "citizens",
        label: "Citizens & Individuals",
        headline: "Plain-language answers for everyday legal issues.",
        subtext: "Navigate rent notices, consumer defect claims, and motor accident compensation without paying for a consultation just to understand a letter.",
        image: "/images/citizen-help.jpg.avif",
        points: [
          "Ask any legal question in plain English or Hindi and get simple step-by-step guidance",
          "Notice & Document Summarizer highlighting your rights, deadlines, and action items",
          "Automatic privacy protection — identifiers are redacted before AI inference",
          "Neutral directory to discover verified advocates near your city",
        ],
        actionText: "Ask Citizen AI Free",
        actionLink: "/citizen",
      },
      {
        id: "firms",
        label: "Law Firms",
        headline: "Standardize research, drafting, and client intake across your practice.",
        subtext: "Empower associates, legal researchers, and partners with unified matter briefs, grounded case citations, and centralized CRM records.",
        image: "/images/india-legal-system.jpg.avif",
        points: [
          "Consistent research briefs grounded in verified Supreme Court & High Court cases",
          "Template-assisted notice and pleading generation across dispute practice groups",
          "Secure chambers workspace with role-based matter tracking and intake checklists",
          "Consented client lead management aligned with BCI non-solicitation guidelines",
        ],
        actionText: "Explore for Law Firms",
        actionLink: "/dashboard",
      },
      {
        id: "students",
        label: "Law Students & Researchers",
        headline: "Master statutes, court ratios, and Indian legal concepts faster.",
        subtext: "Ideal for LLB students, judiciary aspirants, and researchers seeking structured breakdowns of landmark Indian judgments and new legislation.",
        image: "/images/photo-1589578527966-fdac0f44566c.avif",
        points: [
          "Instant breakdown of BNS, BNSS, and BSA provisions compared to old IPC/CrPC",
          "Extract ratio decidendi, procedural history, and bench opinions from judgments",
          "Understand complex contract and constitutional law principles with examples",
          "Daily curated feed of landmark High Court rulings and legislative amendments",
        ],
        actionText: "Explore Legal Research",
        actionLink: "/updates",
      },
    ],
    steps: [
      {
        num: "01",
        title: "Ask or Upload",
        desc: "Describe a legal question in plain words or upload PDF/DOCX agreements and legal notices. Personal identifiers are masked automatically.",
      },
      {
        num: "02",
        title: "Retrieve Statutes & Cases",
        desc: "The retrieval engine matches the query against codified Indian statutes (BNS, MV Act, TPA, CPA) and authentic judgment repositories.",
      },
      {
        num: "03",
        title: "AI Reasons in Context",
        desc: "Verified legal AI formulates answers with statutory provisions, court citations, and simple plain-language guidance.",
      },
      {
        num: "04",
        title: "Verify, Draft & Connect",
        desc: "Review verified sources, export formatted PDF notices or briefs, or connect directly with verified advocates under BCI norms.",
      },
    ],
    faqs: [
      {
        q: "What is KanoonKOSH and how does it work?",
        a: "KanoonKOSH is an AI-powered legal intelligence, judgment summarization, and practice management platform built specifically for Indian law. It assists citizens in understanding legal notices and rights in plain language, while providing advocates with grounded precedent research, matter checklists, and assisted legal drafting.",
      },
      {
        q: "Can citizens ask legal questions for free?",
        a: "Yes. KanoonKOSH offers free access for citizens to ask plain-language questions, analyze notices, and search the verified advocate directory. It provides general statutory information and does not replace the counsel of a licensed advocate.",
      },
      {
        q: "Does KanoonKOSH cover the new criminal laws (BNS, BNSS, BSA)?",
        a: "Yes. The platform indexes the Bharatiya Nyaya Sanhita (BNS 2023), Bharatiya Nagarik Suraksha Sanhita (BNSS 2023), and Bharatiya Sakshya Adhiniyam (BSA 2023), allowing you to research provisions, bail rules, and procedural changes.",
      },
      {
        q: "Are the legal citations and judgments verified?",
        a: "Yes. KanoonKOSH anchors legal research directly in authentic Indian legal corpora (Supreme Court & High Court judgments and Central Acts). The platform verifies each judicial citation against indexed court records.",
      },
      {
        q: "How does the platform comply with Bar Council of India (BCI) rules?",
        a: "As per Rule 36 of the Bar Council of India Rules, advocates are not permitted to advertise or solicit briefs. KanoonKOSH operates strictly as an informational technology platform and neutral directory. We do not rank advocates, charge client commissions, or promote legal practices.",
      },
      {
        q: "Is my personal legal data kept private?",
        a: "Yes. In accordance with the Digital Personal Data Protection (DPDP) Act, 2023, personal identifiers such as phone numbers, Aadhaar numbers, and names are automatically masked or redacted before AI inference. Your consultations and matter notes remain private.",
      },
    ],
    authBullets: [
      "Free plain-language questions across major Indian statutes",
      "Notice and contract clause summarizer with risk indicators",
      "Verified Advocate Directory discovery across Indian High Courts",
      "Chambers workspace for advocates with automated court drafting",
    ],
  },
  HI: {
    lawAreas: [
      {
        name: "आपराधिक कानून (Criminal Law)",
        statutes: "BNS 2023 • BNSS 2023 • BSA 2023 • POCSO",
        desc: "नई भारतीय न्याय संहिता और नागरिक सुरक्षा संहिता के तहत जमानत नियम, FIR प्रक्रिया और ट्रायल चरण समझें।",
        query: "Bail provisions under BNSS 2023",
      },
      {
        name: "मोटर वाहन एवं MACT",
        statutes: "Motor Vehicles Act 1988 • MACT नियम",
        desc: "सड़क दुर्घटना मुआवज़ा दावा (धारा 166), थर्ड-पार्टी बीमा देयता और ट्रिब्यूनल प्रक्रिया।",
        query: "Motor accident compensation calculation under Section 166",
      },
      {
        name: "उपभोक्ता संरक्षण (Consumer)",
        statutes: "Consumer Protection Act 2019",
        desc: "खराब सामान, सेवा में कमी, ऑनलाइन धोखाधड़ी रिफंड और उपभोक्ता आयोग (E-Daakhil) शिकायत चरण।",
        query: "Procedure to file consumer complaint for defective appliance",
      },
      {
        name: "संपत्ति एवं किरायेदारी (Property)",
        statutes: "Transfer of Property Act 1882 • Rent Control",
        desc: "बेरोज़गारी/बेदखली नोटिस, सिक्योरिटी डिपॉज़िट वापसी, किराया समझौता और संपत्ति विवाद।",
        query: "Eviction notice requirements under Section 106 TPA",
      },
      {
        name: "चेक बाउंस एवं कॉर्पोरेट",
        statutes: "Companies Act 2013 • NI Act (धारा 138)",
        desc: "चेक बाउंस केस, 15-दिन का कानूनी डिमांड नोटिस, कंपनी अनुपालन और वसूली प्रक्रिया।",
        query: "Statutory notice period for cheque bounce under Section 138 NI Act",
      },
      {
        name: "संवैधानिक अधिकार एवं RTI",
        statutes: "भारतीय संविधान • RTI Act 2005",
        desc: "मौलिक अधिकार (अनुच्छेद 32/226), रिट याचिकाएं और सरकारी विभागों से सूचना का अधिकार (RTI)।",
        query: "How to file an RTI application online",
      },
      {
        name: "पारिवारिक एवं वैवाहिक कानून",
        statutes: "हिंदू विवाह अधिनियम • घरेलू हिंसा कानून • भरण-पोषण",
        desc: "भरण-पोषण (Maintenance), घरेलू हिंसा संरक्षण आदेश, कस्टडी अधिकार और आपसी सहमति से तलाक।",
        query: "Maintenance claim guidelines under Indian law",
      },
      {
        name: "साइबर अपराध एवं डेटा सुरक्षा",
        statutes: "IT Act 2000 • DPDP Act 2023",
        desc: "ऑनलाइन बैंकिंग फ्रॉड, UPI स्कैम (हेल्पलाइन 1930), साइबर सेल शिकायत और डेटा गोपनीयता।",
        query: "Reporting unauthorized online banking transaction to Cyber Cell",
      },
      {
        name: "मध्यस्थता एवं विवाद समाधान",
        statutes: "Arbitration & Conciliation Act 1996",
        desc: "धारा 9 अंतरिम राहत, धारा 11 मध्यस्थ नियुक्ति और आर्बिट्रल अवार्ड का प्रवर्तन।",
        query: "Appointment of arbitrator under Section 11",
      },
      {
        name: "कार्यस्थल एवं श्रम कानून",
        statutes: "औद्योगिक विवाद • POSH Act 2013",
        desc: "अवैध बर्खास्तगी, बकाया वेतन/ग्रेच्युटी दावा और कार्यस्थल उत्पीड़न शिकायत नियम।",
        query: "Employer obligations under POSH Act",
      },
    ],
    pillars: [
      {
        title: "AI कानूनी सहायक",
        desc: "भारतीय कानूनों से जुड़े प्रश्न पूछें और संबंधित धाराओं के साथ सरल हिंदी/अंग्रेज़ी में जवाब पाएं।",
        link: "/citizen",
        tag: "सरल भाषा",
        category: "citizen",
        image: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "निर्णय एवं केस रिसर्च",
        desc: "सुप्रीम कोर्ट और हाई कोर्ट के सत्यापित निर्णयों और कानूनी सिद्धांतों को खोजें।",
        link: "/updates",
        tag: "सत्यापित उद्धरण",
        category: "resources",
        image: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "दस्तावेज़ इंटेलिजेंस",
        desc: "PDF, DOCX या कानूनी नोटिस अपलोड करें और समयसीमा, मुख्य शर्तें व जोखिम सारांश पाएं।",
        link: "/summarizer",
        tag: "तुरंत सारांश",
        category: "citizen",
        image: "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "AI कानूनी ड्राफ्टिंग",
        desc: "कानूनी नोटिस, MACT क्लेम याचिका, डिमांड लेटर और लिखित बयान के ड्राफ्ट तैयार करें।",
        link: "/dashboard?tab=drafting",
        tag: "सहायक ड्राफ्टिंग",
        category: "advocate",
        image: "https://images.unsplash.com/photo-1589994965851-a8f479c573a9?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "चैम्बर्स प्रैक्टिस सूट",
        desc: "क्लाइंट CRM, केस इन्टेक वर्कफ़्लो, सुनवाई कैलेंडर और साक्ष्य चेकलिस्ट प्रबंधित करें।",
        link: "/dashboard?tab=practice",
        tag: "प्रैक्टिस प्रबंधन",
        category: "advocate",
        image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "सत्यापित वकील निर्देशिका",
        desc: "अपने शहर के बार काउंसिल सत्यापित वकीलों से जुड़ें और सीधे परामर्श व चैट करें।",
        link: "/marketplace",
        tag: "BCI निर्देशिका",
        category: "advocate",
        image: "https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "नागरिक अधिकार और उपाय",
        desc: "उपभोक्ता, किरायेदारी और दुर्घटना से जुड़े अधिकारों को आसान रोज़मर्रा के शब्दों में समझें।",
        link: "/citizen",
        tag: "अपने अधिकार जानें",
        category: "citizen",
        image: "https://images.unsplash.com/photo-1575505586569-646b2ca898fc?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "कानूनी अपडेट और गजट",
        desc: "सुप्रीम कोर्ट के फैसलों, हाई कोर्ट के आदेशों और नए अधिनियमों का नियमित संग्रह।",
        link: "/updates",
        tag: "दैनिक गजट फ़ीड",
        category: "resources",
        image: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=700&q=80",
      },
      {
        title: "गोपनीयता एवं डेटा सुरक्षा",
        desc: "DPDP Act 2023 के अनुसार आधार, फोन और व्यक्तिगत पहचान की ऑटोमैटिक मास्किंग।",
        link: "/privacy",
        tag: "DPDP Act अनुरूप",
        category: "resources",
        image: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=700&q=80",
      },
    ],
    personas: [
      {
        id: "lawyers",
        label: "वकील और अधिवक्ता",
        headline: "तेज़ रिसर्च, स्मार्ट ड्राफ्टिंग और आसान चैंबर प्रबंधन।",
        subtext: "स्वतंत्र अधिवक्ताओं और कानूनी चैंबरों के दैनिक दीवानी, आपराधिक और MACT मामलों के लिए विशेष रूप से डिज़ाइन किया गया।",
        image: "/images/lawyer-workspace.jpg.jpg",
        points: [
          "सत्यापित केस उद्धरणों के साथ ग्राउंडेड भारतीय कानून रिसर्च",
          "कानूनी डिमांड नोटिस और क्लेम याचिकाओं के लिए असिस्टेड ड्राफ्टिंग",
          "साक्ष्य चेकलिस्ट और सुनवाई तिथि के साथ क्लाइंट CRM",
          "सत्यापित बार काउंसिल प्रोफ़ाइल और क्लाइंट अपॉइंटमेंट चैट",
        ],
        actionText: "वकील चैंबर खोलें",
        actionLink: "/dashboard",
      },
      {
        id: "citizens",
        label: "नागरिक और आम उपयोगकर्ता",
        headline: "रोज़मर्रा की कानूनी समस्याओं के लिए सरल भाषा में उत्तर।",
        subtext: "किरायेदारी नोटिस, उपभोक्ता शिकायत और दुर्घटना मुआवज़े को बिना उलझन के आसानी से समझें।",
        image: "/images/citizen-help.jpg.avif",
        points: [
          "हिंदी या अंग्रेज़ी में सवाल पूछें और स्पष्ट कदम-दर-कदम मार्गदर्शन पाएं",
          "नोटिस व दस्तावेज़ सारांश जिससे अधिकार, समयसीमा और जरूरी कदम पता चलें",
          "ऑटोमैटिक प्राइवेसी सुरक्षा — AI प्रोसेसिंग से पहले पहचान छिपाई जाती है",
          "अपने शहर के सत्यापित वकीलों से अपॉइंटमेंट और केस चैट",
        ],
        actionText: "मुफ़्त AI सलाह शुरू करें",
        actionLink: "/citizen",
      },
      {
        id: "firms",
        label: "लॉ फर्म्स (Law Firms)",
        headline: "अपनी प्रैक्टिस में रिसर्च, ड्राफ्टिंग और क्लाइंट प्रबंधन को एकीकृत करें।",
        subtext: "एसोसिएट्स और पार्टनर्स को एक साझा केस वर्कस्पेस, सत्यापित फैसलों और केंद्रीकृत CRM से सशक्त बनाएं।",
        image: "/images/india-legal-system.jpg.avif",
        points: [
          "सुप्रीम कोर्ट और हाई कोर्ट के फैसलों पर आधारित सुसंगत रिसर्च ब्रीफ",
          "विवादों के लिए नोटिस और प्लीडिंग टेम्पलेट व PDF एक्सपोर्ट",
          "भूमिका-आधारित केस ट्रैकिंग और सुनवाई रिमाइंडर",
          "BCI नियमों के अनुरूप सहमति-आधारित क्लाइंट लीड्स",
        ],
        actionText: "लॉ फर्म वर्कस्पेस देखें",
        actionLink: "/dashboard",
      },
      {
        id: "students",
        label: "लॉ छात्र और शोधकर्ता",
        headline: "भारतीय अधिनियमों, कोर्ट के फैसलों और सिद्धांतों को तेज़ी से समझें।",
        subtext: "LLB छात्रों, न्यायिक सेवा (Judiciary) अभ्यर्थियों और शोधकर्ताओं के लिए प्रमुख निर्णयों का सुव्यवस्थित विश्लेषण।",
        image: "/images/photo-1589578527966-fdac0f44566c.avif",
        points: [
          "पुराने IPC/CrPC की तुलना में नए BNS, BNSS और BSA का तुरंत विश्लेषण",
          "फैसलों से Ratio Decidendi और मुख्य कानूनी बिंदुओं का निष्कर्षण",
          "संवैधानिक और अनुबंध कानून के सिद्धांतों के व्यावहारिक उदाहरण",
          "हाई कोर्ट के प्रमुख निर्णयों और गजट संशोधनों की दैनिक फ़ीड",
        ],
        actionText: "कानूनी रिसर्च देखें",
        actionLink: "/updates",
      },
    ],
    steps: [
      {
        num: "01",
        title: "प्रश्न पूछें या अपलोड करें",
        desc: "अपना कानूनी सवाल लिखें या PDF, DOCX व टेक्स्ट नोटिस अपलोड करें। निजी पहचान ऑटोमैटिक सुरक्षित की जाती है।",
      },
      {
        num: "02",
        title: "कानून एवं केस खोजें",
        desc: "सिस्टम आपके सवाल को भारतीय कानूनों (BNS, MV Act, TPA, CPA) और प्रामाणिक न्यायिक रिकॉर्ड से मिलाता है।",
      },
      {
        num: "03",
        title: "AI संदर्भ विश्लेषण",
        desc: "AI सटीक धाराओं, समयसीमा और व्यावहारिक चरणों के साथ सरल भाषा में समाधान तैयार करता है।",
      },
      {
        num: "04",
        title: "सत्यापित करें, ड्राफ्ट और जुड़ें",
        desc: "PDF ड्राफ्ट डाउनलोड करें या BCI मानकों के अंतर्गत सत्यापित अधिवक्ताओं से सीधे जुड़ें।",
      },
    ],
    faqs: [
      {
        q: "KanoonKOSH क्या है और यह कैसे काम करता है?",
        a: "कानूनकोश (KanoonKOSH) भारतीय कानून के लिए विशेष रूप से बनाया गया एक AI कानूनी विश्लेषण, दस्तावेज़ सारांश और प्रैक्टिस प्रबंधन प्लेटफॉर्म है। यह नागरिकों को सरल भाषा में उनके अधिकार समझाता है और वकीलों को ग्राउंडेड रिसर्च व केस प्रबंधन सुविधा देता है।",
      },
      {
        q: "क्या आम नागरिक मुफ़्त में कानूनी सवाल पूछ सकते हैं?",
        a: "हाँ। नागरिक बिना किसी शुल्क के सवाल पूछ सकते हैं, नोटिस का सारांश निकाल सकते हैं और सत्यापित वकील निर्देशिका देख सकते हैं। यह सामान्य कानूनी जानकारी देता है, औपचारिक वकालत सलाह नहीं।",
      },
      {
        q: "क्या इसमें नए आपराधिक कानून (BNS, BNSS, BSA) शामिल हैं?",
        a: "हाँ। प्लेटफॉर्म भारतीय न्याय संहिता (BNS 2023), भारतीय नागरिक सुरक्षा संहिता (BNSS 2023) और भारतीय साक्ष्य अधिनियम (BSA 2023) के प्रावधानों और जमानत नियमों को कवर करता है।",
      },
      {
        q: "क्या AI द्वारा दिए गए केस और धाराएं विश्वसनीय हैं?",
        a: "हाँ। KanoonKOSH प्रामाणिक भारतीय कानूनी स्रोतों और सत्यापित न्यायिक रिकॉर्ड का उपयोग करता है ताकि नकली केस उद्धरण न बनें।",
      },
      {
        q: "यह Bar Council of India (BCI) नियमों का पालन कैसे करता है?",
        a: "BCI नियम 36 के अनुसार वकील विज्ञापन या काम की याचना नहीं कर सकते। KanoonKOSH एक तटस्थ सूचना प्लेटफॉर्म है जो वकीलों की रैंकिंग नहीं करता और न ही कोई कमीशन लेता है।",
      },
      {
        q: "क्या मेरा व्यक्तिगत डेटा सुरक्षित रहता है?",
        a: "हाँ। DPDP Act 2023 के अनुरूप फोन नंबर, आधार और व्यक्तिगत नाम जैसी जानकारी AI प्रोसेसिंग से पहले स्वतः मास्क की जाती है।",
      },
    ],
    authBullets: [
      "प्रमुख भारतीय कानूनों पर सरल भाषा में मुफ़्त मार्गदर्शन",
      "कानूनी नोटिस और कॉन्ट्रैक्ट के जोखिम व समयसीमा का सारांश",
      "भारत भर के सत्यापित वकीलों की तटस्थ निर्देशिका और केस चैट",
      "वकीलों के लिए चैंबर CRM, सुनवाई कैलेंडर और PDF ड्राफ्ट एक्सपोर्ट",
    ],
  },
};
