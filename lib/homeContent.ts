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
        desc: "Ask Indian law questions and get clear statutory explanations.",
        link: "/citizen",
        tag: "Plain Language",
        category: "citizen",
        image: "/images/pillar-assistant.svg",
      },
      {
        title: "Precedent Research",
        desc: "Search indexed Supreme Court and High Court rulings with case ratios.",
        link: "/updates",
        tag: "Case Index",
        category: "resources",
        image: "/images/pillar-precedents.svg",
      },
      {
        title: "Document Intelligence",
        desc: "Extract obligations, deadlines, and key risks from legal notices and PDFs.",
        link: "/summarizer",
        tag: "OCR & Summary",
        category: "citizen",
        image: "/images/pillar-documents.svg",
      },
      {
        title: "AI Legal Drafting",
        desc: "Prepare structured demand notices, MACT claims, and court pleadings.",
        link: "/dashboard?tab=drafting",
        tag: "Assisted Drafting",
        category: "advocate",
        image: "/images/pillar-drafting.svg",
      },
      {
        title: "Chambers Suite",
        desc: "Organize client matters, intake workflows, hearings, and evidence checklists.",
        link: "/dashboard?tab=practice",
        tag: "Practice CRM",
        category: "advocate",
        image: "/images/pillar-chambers.svg",
      },
      {
        title: "Advocate Directory",
        desc: "Discover Bar Council advocates by city, court, and practice area.",
        link: "/marketplace",
        tag: "Neutral Directory",
        category: "advocate",
        image: "/images/pillar-directory.svg",
      },
      {
        title: "Citizen Rights & Remedies",
        desc: "Explore consumer, tenancy, and accident rights in everyday terms.",
        link: "/citizen",
        tag: "Know Your Rights",
        category: "citizen",
        image: "/images/pillar-rights.svg",
      },
      {
        title: "Legal Updates & Gazette",
        desc: "Follow Supreme Court orders, legislative bills, and official gazettes.",
        link: "/updates",
        tag: "Gazette Feed",
        category: "resources",
        image: "/images/pillar-updates.svg",
      },
      {
        title: "Privacy & Data Protection",
        desc: "Redacts Aadhaar and phone patterns prior to AI requests with data controls.",
        link: "/privacy",
        tag: "DPDP Aligned",
        category: "resources",
        image: "/images/pillar-privacy.svg",
      },
    ],
    personas: [
      {
        id: "lawyers",
        label: "Lawyers & Advocates",
        headline: "Research faster, draft smarter, and run chambers calmly.",
        subtext: "Built for independent advocates managing daily civil, criminal, and MACT briefs.",
        image: "/images/law-library-books.jpg",
        points: [
          "Indexed precedent lookup with verified case citations",
          "Guided drafting studio for notices and claim petitions",
          "Client CRM with hearing dates and evidentiary checklists",
          "Bar Council directory profile reviewed before activation",
        ],
        actionText: "Open Lawyer Chambers",
        actionLink: "/dashboard",
      },
      {
        id: "citizens",
        label: "Citizens & Individuals",
        headline: "Understand everyday legal letters without legal jargon.",
        subtext: "Navigate rent notices, consumer defects, and motor claims in clear English or Hindi.",
        image: "/images/legal-signing.jpg",
        points: [
          "Plain-language guidance across Indian statutes",
          "Notice summarizer flagging clauses and deadlines",
          "Identifier redaction applied before AI queries",
          "City and court filters to find registered advocates",
        ],
        actionText: "Ask Citizen AI Free",
        actionLink: "/citizen",
      },
      {
        id: "firms",
        label: "Law Firms",
        headline: "Standardize research and client intake across teams.",
        subtext: "Equip associates and partners with shared matter briefs, statutes, and CRM tracking.",
        image: "/images/main.jpg",
        points: [
          "Shared research briefs grounded in court records",
          "Template-assisted pleading drafts across practice groups",
          "Role-scoped matter tracking and intake checklists",
          "Consented client lead workflows separate from public rolls",
        ],
        actionText: "Explore for Law Firms",
        actionLink: "/dashboard",
      },
      {
        id: "students",
        label: "Law Students & Researchers",
        headline: "Break down new criminal codes and court ratios faster.",
        subtext: "Designed for LLB students and judiciary aspirants analyzing Indian legislation.",
        image: "/images/photo-1589578527966-fdac0f44566c.avif",
        points: [
          "Side-by-side BNS, BNSS, and BSA statutory mapping",
          "Concise extraction of ratio decidendi and bench views",
          "Structured constitutional and contract law examples",
          "Curated feed of High Court rulings and amendments",
        ],
        actionText: "Explore Legal Research",
        actionLink: "/updates",
      },
    ],
    steps: [
      {
        num: "01",
        title: "Ask or Upload",
        desc: "Enter a legal query or upload a notice with automated identifier masking.",
      },
      {
        num: "02",
        title: "Retrieve Statutes",
        desc: "Relevant Indian acts (BNS, TPA, CPA, MV Act) and indexed court records are matched.",
      },
      {
        num: "03",
        title: "Structured Analysis",
        desc: "Receive plain-language statutory context, key obligations, and practical next steps.",
      },
      {
        num: "04",
        title: "Draft or Connect",
        desc: "Export formatted briefs or request a consultation with a registered advocate.",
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
        desc: "भारतीय कानूनों पर सरल हिंदी और अंग्रेज़ी में धारा-सहित मार्गदर्शन पाएं।",
        link: "/citizen",
        tag: "सरल भाषा",
        category: "citizen",
        image: "/images/pillar-assistant.svg",
      },
      {
        title: "निर्णय एवं केस रिसर्च",
        desc: "सुप्रीम कोर्ट और हाई कोर्ट के सत्यापित निर्णयों व मुख्य सिद्धांतों को खोजें।",
        link: "/updates",
        tag: "केस इंडेक्स",
        category: "resources",
        image: "/images/pillar-precedents.svg",
      },
      {
        title: "दस्तावेज़ इंटेलिजेंस",
        desc: "PDF नोटिस व अनुबंधों से मुख्य शर्तें, समयसीमा और जोखिम तुरंत निकालें।",
        link: "/summarizer",
        tag: "OCR व सारांश",
        category: "citizen",
        image: "/images/pillar-documents.svg",
      },
      {
        title: "AI कानूनी ड्राफ्टिंग",
        desc: "डिमांड नोटिस, MACT क्लेम याचिका और कानूनी जवाब तेज़ी से ड्राफ्ट करें।",
        link: "/dashboard?tab=drafting",
        tag: "सहायक ड्राफ्टिंग",
        category: "advocate",
        image: "/images/pillar-drafting.svg",
      },
      {
        title: "चैम्बर्स प्रैक्टिस सूट",
        desc: "क्लाइंट केस, सुनवाई कैलेंडर और साक्ष्य चेकलिस्ट एक जगह प्रबंधित करें।",
        link: "/dashboard?tab=practice",
        tag: "प्रैक्टिस CRM",
        category: "advocate",
        image: "/images/pillar-chambers.svg",
      },
      {
        title: "सत्यापित वकील निर्देशिका",
        desc: "शहर, न्यायालय और विशेषज्ञता के अनुसार पंजीकृत अधिवक्ताओं को खोजें।",
        link: "/marketplace",
        tag: "तटस्थ निर्देशिका",
        category: "advocate",
        image: "/images/pillar-directory.svg",
      },
      {
        title: "नागरिक अधिकार और उपाय",
        desc: "उपभोक्ता, किरायेदारी और दुर्घटना अधिकारों को आसान भाषा में समझें।",
        link: "/citizen",
        tag: "अपने अधिकार जानें",
        category: "citizen",
        image: "/images/pillar-rights.svg",
      },
      {
        title: "कानूनी अपडेट और गजट",
        desc: "कोर्ट आदेशों, नए विधेयकों और आधिकारिक राजपत्र सूचनाओं से अपडेट रहें।",
        link: "/updates",
        tag: "दैनिक गजट फ़ीड",
        category: "resources",
        image: "/images/pillar-updates.svg",
      },
      {
        title: "गोपनीयता एवं डेटा सुरक्षा",
        desc: "आधार व फोन मास्किंग नियमों के साथ डेटा निर्यात व हटाने के नियंत्रण।",
        link: "/privacy",
        tag: "DPDP अनुरूप",
        category: "resources",
        image: "/images/pillar-privacy.svg",
      },
    ],
    personas: [
      {
        id: "lawyers",
        label: "वकील और अधिवक्ता",
        headline: "तेज़ रिसर्च, स्मार्ट ड्राफ्टिंग और सुव्यवस्थित चैंबर प्रबंधन।",
        subtext: "स्वतंत्र अधिवक्ताओं के दैनिक दीवानी, आपराधिक और MACT मामलों के लिए निर्मित।",
        image: "/images/law-library-books.jpg",
        points: [
          "सत्यापित केस उद्धरणों के साथ त्वरित रिसर्च",
          "नोटिस और क्लेम याचिकाओं के लिए ड्राफ्टिंग स्टूडियो",
          "सुनवाई तिथि और साक्ष्य चेकलिस्ट के साथ क्लाइंट CRM",
          "सक्रियण से पहले बार काउंसिल प्रोफ़ाइल की समीक्षा",
        ],
        actionText: "वकील चैंबर खोलें",
        actionLink: "/dashboard",
      },
      {
        id: "citizens",
        label: "नागरिक और आम उपयोगकर्ता",
        headline: "रोज़मर्रा की कानूनी उलझनों के लिए सरल भाषा में स्पष्ट उत्तर।",
        subtext: "किरायेदारी नोटिस, उपभोक्ता शिकायत और मुआवज़े को बिना जटिल शब्दों के समझें।",
        image: "/images/legal-signing.jpg",
        points: [
          "हिंदी या अंग्रेज़ी में भारतीय कानूनों की सरल व्याख्या",
          "मुख्य शर्तों और समयसीमा बताने वाला नोटिस सारांश",
          "AI प्रश्न से पहले व्यक्तिगत पहचान की मास्किंग",
          "शहर व कोर्ट के अनुसार वकील खोजने की सुविधा",
        ],
        actionText: "मुफ़्त AI सलाह शुरू करें",
        actionLink: "/citizen",
      },
      {
        id: "firms",
        label: "लॉ फर्म्स (Law Firms)",
        headline: "पूरी टीम में रिसर्च, ड्राफ्टिंग और क्लाइंट प्रबंधन एकीकृत करें।",
        subtext: "एसोसिएट्स और पार्टनर्स के लिए साझा केस ब्रीफ, निर्णय संदर्भ और CRM।",
        image: "/images/main.jpg",
        points: [
          "कोर्ट रिकॉर्ड पर आधारित साझा रिसर्च ब्रीफ",
          "टीम वर्कफ़्लो के लिए नोटिस व प्लीडिंग ड्राफ्ट",
          "भूमिका-आधारित केस ट्रैकिंग और सुनवाई रिमाइंडर",
          "BCI नियमों के अनुरूप सहमति-आधारित लीड प्रबंधन",
        ],
        actionText: "लॉ फर्म वर्कस्पेस देखें",
        actionLink: "/dashboard",
      },
      {
        id: "students",
        label: "लॉ छात्र और शोधकर्ता",
        headline: "नए आपराधिक कानूनों और कोर्ट निर्णयों को तेज़ी से समझें।",
        subtext: "LLB छात्रों और न्यायिक सेवा अभ्यर्थियों के लिए सुव्यवस्थित केस विश्लेषण।",
        image: "/images/photo-1589578527966-fdac0f44566c.avif",
        points: [
          "IPC/CrPC की तुलना में BNS, BNSS व BSA का स्पष्ट विभाजन",
          "निर्णयों से मुख्य Ratio Decidendi का संक्षिप्त सार",
          "संवैधानिक और अनुबंध कानून के व्यावहारिक उदाहरण",
          "हाई कोर्ट आदेशों व संशोधनों की नियमित फ़ीड",
        ],
        actionText: "कानूनी रिसर्च देखें",
        actionLink: "/updates",
      },
    ],
    steps: [
      {
        num: "01",
        title: "प्रश्न पूछें या अपलोड करें",
        desc: "अपना सवाल लिखें या पहचान-मास्किंग सुरक्षा के साथ नोटिस PDF अपलोड करें।",
      },
      {
        num: "02",
        title: "कानून एवं केस मिलान",
        desc: "सिस्टम आपके विषय को भारतीय अधिनियमों (BNS, TPA, CPA, MV Act) और केस रिकॉर्ड से जोड़ता है।",
      },
      {
        num: "03",
        title: "संदर्भ विश्लेषण",
        desc: "प्रासंगिक धाराओं, दायित्वों और व्यावहारिक चरणों को सरल भाषा में प्रस्तुत किया जाता है।",
      },
      {
        num: "04",
        title: "ड्राफ्ट या परामर्श",
        desc: "ड्राफ्ट एक्सपोर्ट करें या पंजीकृत अधिवक्ताओं से सीधे परामर्श का अनुरोध करें।",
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
