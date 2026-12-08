/**
 * NyayaSetu — Indian Legal Constants & Statute Mappings
 */

export const INDIAN_COURTS = [
  "Supreme Court of India",
  "High Court of Delhi",
  "High Court of Bombay",
  "High Court of Judicature at Allahabad",
  "High Court of Karnataka",
  "High Court of Madras",
  "High Court of Calcutta",
  "High Court of Punjab & Haryana",
  "High Court of Gujarat",
  "High Court of Madhya Pradesh",
  "High Court of Rajasthan",
  "National Consumer Disputes Redressal Commission (NCDRC)",
  "Motor Accidents Claims Tribunal (MACT)",
] as const;

export const NEW_CRIMINAL_CODES_2023 = [
  {
    code: "Bharatiya Nyaya Sanhita (BNS) 2023",
    replaces: "Indian Penal Code (IPC) 1860",
    keyFocus: "Substantive criminal offenses, mob lynching, terrorism, organized crime, community service punishments.",
  },
  {
    code: "Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023",
    replaces: "Code of Criminal Procedure (CrPC) 1973",
    keyFocus: "FIR registration, digital summons, forensic evidence mandating, zero FIR, bail provisions.",
  },
  {
    code: "Bharatiya Sakshya Adhiniyam (BSA) 2023",
    replaces: "Indian Evidence Act (IEA) 1872",
    keyFocus: "Electronic records admissibility, digital signatures, hashing certificates, primary evidence.",
  },
] as const;

export const CORE_PRACTICE_DOMAINS = [
  "Criminal Law & Bail (BNS / BNSS)",
  "Motor Accidents Claims (MACT)",
  "Consumer Protection & Defect Claims",
  "Civil Disputes & Property Law",
  "Corporate, Commercial & Insolvency (IBC)",
  "Labour & Industrial Disputes (POSH)",
  "Constitutional & Writ Jurisdiction",
  "Matrimonial & Family Law",
] as const;

export const INDIAN_STATE_BAR_COUNCILS = [
  "Bar Council of Delhi",
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Uttar Pradesh",
  "Bar Council of Karnataka",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of West Bengal",
  "Bar Council of Punjab & Haryana",
  "Bar Council of Gujarat",
  "Bar Council of Rajasthan",
  "Bar Council of Bihar",
] as const;
