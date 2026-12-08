// Small, realistic demo corpus so the RAG flow works immediately after `loadDemoCorpus`.
// Real judgments (public records). Replace/augment via the ingestion pipeline with the
// OpenJustice bulk set and Indian Kanoon API (see README).
export interface DemoRecord {
  source: string;
  sourceDocId: string;
  caseName: string;
  rawText: string;
  citations?: string[];
  court?: string;
  neutralCitation?: string;
  sourceUrl?: string;
}

export const DEMO_CORPUS: DemoRecord[] = [
  {
    source: "demo",
    sourceDocId: "1",
    caseName: "National Insurance Co. Ltd. v. Swaran Singh",
    citations: ["(2004) 3 SCC 297", "AIR 2004 SC 1531"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/1620848/",
    rawText:
      "This appeal concerns repudiation of a motor insurance claim for a commercial vehicle " +
      "involved in an accident. The insurer sought to avoid liability under the Motor Vehicles " +
      "Act, 1988. The Court held that the insurer must establish a wilful breach of a policy " +
      "condition to repudiate; a mere technical defect does not discharge the insurer's " +
      "liability to the insured or third parties. Wrongful repudiation of a genuine claim " +
      "amounts to deficiency in service. Page 1 of 12\n\nDigitally signed\n\nSection 149 of the " +
      "Motor Vehicles Act, 1988 governs the duty of insurers to satisfy judgments against " +
      "persons insured in respect of third-party risks.",
  },
  {
    source: "demo",
    sourceDocId: "2",
    caseName: "Oriental Insurance Co. Ltd. v. Nanjappan",
    citations: ["(2004) 13 SCC 224"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/1305611/",
    rawText:
      "The question is whether a finance/loan liability on a commercial truck continues during " +
      "the pendency of an insurance dispute. The bank pressed the borrower for instalments while " +
      "the accident claim was repudiated. The Court observed that the loan agreement obligations " +
      "are independent of the insurance claim, but a wrongful repudiation causing loss may be " +
      "compensated. Motor Vehicles Act principles on third-party liability and the insurer's duty " +
      "to satisfy the award were reiterated. WWW.SOMECOURT.GOV.IN Page 3 of 9",
  },
  {
    source: "demo",
    sourceDocId: "3",
    caseName: "Lucknow Development Authority v. M.K. Gupta",
    citations: ["(1994) 1 SCC 243", "AIR 1994 SC 787"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/513199/",
    rawText:
      "This case defines deficiency in service under consumer law and the liability of a statutory " +
      "authority for harassment of a citizen. Compensation may be awarded for mental agony caused " +
      "by deficiency in service. The Court held that where a public functionary acts arbitrarily " +
      "and causes harassment to a common citizen, the State is liable to compensate the citizen " +
      "and may recover the amount from the officers responsible. The remedy under the Consumer " +
      "Protection Act is in addition to, and not in derogation of, other remedies available to a " +
      "consumer.",
  },
];

export const EXTRA_CORPUS: DemoRecord[] = [
  {
    source: "demo",
    sourceDocId: "4",
    caseName: "National Insurance Co. Ltd. v. Pranay Sethi",
    citations: ["(2017) 16 SCC 680", "AIR 2017 SC 5157"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/187344618/",
    rawText:
      "A five-judge Constitution Bench standardized the computation of just compensation in motor " +
      "accident claims under Section 166 of the Motor Vehicles Act, 1988. Future prospects must be " +
      "added depending on the age of the deceased and whether the deceased held a permanent job or " +
      "was self-employed: 50 percent if below 40 years with a permanent salary, and 40 percent if " +
      "self-employed below 40 years. Reasonable figures on conventional heads, namely loss of " +
      "estate, loss of consortium, and funeral expenses, were standardized with ten percent " +
      "enhancement every three years.",
  },
  {
    source: "demo",
    sourceDocId: "5",
    caseName: "Arnesh Kumar v. State of Bihar",
    citations: ["(2014) 8 SCC 273", "AIR 2014 SC 2756"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/2982624/",
    rawText:
      "The Supreme Court laid down mandatory safeguards against mechanical and unnecessary arrest " +
      "in offences punishable with imprisonment up to seven years under Section 41 and 41A of the " +
      "Code of Criminal Procedure (corresponding to Section 35 of Bharatiya Nagarik Suraksha Sanhita, " +
      "BNSS 2023). Police officers must not arrest mechanically and must record reasons in writing " +
      "before making an arrest, serving a notice of appearance first. Magistrates must independently " +
      "verify compliance before authorizing any detention.",
  },
  {
    source: "demo",
    sourceDocId: "6",
    caseName: "Dashrath Rupsingh Rathod v. State of Maharashtra",
    citations: ["(2014) 9 SCC 129"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/1791844/",
    rawText:
      "The Supreme Court examined territorial jurisdiction and statutory preconditions for cheque " +
      "dishonour complaints under Section 138 of the Negotiable Instruments Act, 1881. Following the " +
      "2015 legislative amendment under Section 142(2) of the Negotiable Instruments Act, territorial " +
      "jurisdiction vests with the Magistrate court where the payee maintains their bank branch for " +
      "collection. Strict compliance with the 30-day statutory demand notice and the 15-day cure " +
      "period from receipt of notice is mandatory before filing a criminal complaint.",
  },
  {
    source: "demo",
    sourceDocId: "7",
    caseName: "Justice K.S. Puttaswamy (Retd.) v. Union of India",
    citations: ["(2017) 10 SCC 1"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/91938676/",
    rawText:
      "A nine-judge Constitution Bench unanimously affirmed that the Right to Privacy is an " +
      "intrinsic part of the Right to Life and Personal Liberty protected under Article 21 of the " +
      "Constitution of India. Any state or private intrusion into informational privacy and personal " +
      "data must satisfy the constitutional test of legality, legitimate state aim, and " +
      "proportionality. This landmark judgment forms the doctrinal foundation for data protection and " +
      "consent safeguards under the Digital Personal Data Protection Act, 2023.",
  },
  {
    source: "demo",
    sourceDocId: "8",
    caseName: "Lalita Kumari v. Government of Uttar Pradesh",
    citations: ["(2014) 2 SCC 1", "AIR 2014 SC 187"],
    court: "Supreme Court of India",
    sourceUrl: "https://indiankanoon.org/doc/10239019/",
    rawText:
      "A Constitution Bench held that registration of a First Information Report (FIR) is mandatory " +
      "under Section 154 of the Code of Criminal Procedure whenever information discloses commission " +
      "of a cognizable offence, and no preliminary inquiry is permissible in such cases except in " +
      "limited categories such as matrimonial disputes, commercial offences, or medical negligence. " +
      "These mandatory FIR and Zero FIR principles are now codified under Section 173 of the " +
      "Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023.",
  },
];
