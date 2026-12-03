// Types, form options and the demo seed data.
// The pages read companies, labs, challenges, matches, messages and call slots from the
// database. The arrays below are only the starting rows that `npm run db:setup` loads.
// Companies, labs and people here are fictional examples.

export type Role = "company" | "researcher";

export type Company = {
  id: string;
  name: string;
  team: string;
  contact: string;
  initial: string;
  // Tailwind background class for the company's logo tile.
  color: string;
};

export type Lab = {
  id: string;
  name: string;
  lead: string;
  leadTitle: string;
  institution: string;
  areas: string[];
  focus: string;
  capacity: string;
  engagementTypes: string[];
  relevantWork: string[];
  dataHandling: string;
  responseTime: string;
};

export type Challenge = {
  id: string;
  companyId: string;
  title: string;
  engagementType: string;
  goal: string[];
  researchAreas: string[];
  tags: string[];
  constraints: string[];
  duration: string;
  details: string[];
  intake?: IntakeAnswers; // the rest of the intake form, when read from the database
};

export type MatchStatus = "suggested" | "notified" | "interested" | "intro_scheduled" | "scoping" | "closed";

export type Match = {
  id: string;
  challengeId: string;
  labId: string;
  score: number;
  status: MatchStatus;
  whyMatched: string;
  sharedAreas: string[];
};

export type Message = {
  id: string;
  matchId: string;
  from: Role;
  body: string;
  sentAt: string;
};

export const researchAreas = [
  "Machine Learning",
  "Computer Vision",
  "Medical Imaging",
  "Model Interpretability",
  "Natural Language Processing",
  "Healthcare AI",
  "Deep Learning",
  "Robustness",
  "Radiology AI",
  "Clinical Translation",
  "Data Science",
  "Cybersecurity",
  "Optimization",
  "Materials Science",
];

// Options from the team's intake form ("[Draft] Project Intake Form"), word for word, so the
// app asks what Experiment 1 asked (build plan #5).
export const intakeOptions = {
  blockers: [
    "Lack of specialized expertise",
    "Lack of time",
    "Lack of staff",
    "Lack of research capability",
    "Cost of hiring a specialist",
  ],
  resources: [
    "General description of the problem",
    "Technical documentation",
    "Anonymized or sample data",
    "Proprietary/internal data",
    "Existing code or software",
    "Access to company tools or systems",
    "Interviews with employees or subject-matter experts",
  ],
  confidentiality: [
    "I am comfortable sharing the necessary information during the initial matching process.",
    "I would share high-level or anonymized information initially and more details after selecting a researcher.",
    "I would share sensitive information only after signing an NDA.",
    "I would not be comfortable sharing proprietary information with an external researcher.",
  ],
  duration: ["Less than 4 weeks", "4–8 weeks", "2–3 months", "More than 3 months", "Not sure"],
  hours: ["Less than 3 hours", "3–5 hours", "6–10 hours", "More than 10 hours", "Not sure"],
};

export type IntakeAnswers = {
  whyImportant: string;
  tried: string;
  blockers: string[];
  resources: string[];
  notShared: string;
  confidentiality: string;
  engagementType: string;
  duration: string;
  hours: string;
};

// Example intake answers that prefill the Submit form for each seed company's challenge.
export const intakeExamples: Record<string, IntakeAnswers> = {
  "false-positives": {
    whyImportant: "Radiologists stop trusting the triage queue when too many flagged exams are normal.",
    tried: "Threshold tuning and a second model trained on hard negatives. Sensitivity dropped below target.",
    blockers: ["Lack of specialized expertise", "Lack of research capability"],
    resources: ["General description of the problem", "Anonymized or sample data", "Technical documentation"],
    notShared: "Patient-level data and our full model weights.",
    confidentiality: "I would share sensitive information only after signing an NDA.",
    engagementType: "Pilot Project",
    duration: "2–3 months",
    hours: "6–10 hours",
  },
  "discharge-notes": {
    whyImportant: "Follow-up visits are missed when key instructions are buried in long discharge notes.",
    tried: "Keyword rules and an off-the-shelf summarizer that left out medication changes.",
    blockers: ["Lack of staff", "Lack of specialized expertise"],
    resources: ["General description of the problem", "Anonymized or sample data"],
    notShared: "Any identifiable patient information.",
    confidentiality:
      "I would share high-level or anonymized information initially and more details after selecting a researcher.",
    engagementType: "Pilot Project",
    duration: "2–3 months",
    hours: "3–5 hours",
  },
  "defect-detection": {
    whyImportant: "False rejects after a lighting change cost us a day of re-inspection per line.",
    tried: "Retraining on new images after each change, which takes weeks to label.",
    blockers: ["Lack of research capability", "Cost of hiring a specialist"],
    resources: [
      "Anonymized or sample data",
      "Existing code or software",
      "Interviews with employees or subject-matter experts",
    ],
    notShared: "Customer part designs.",
    confidentiality: "I would share sensitive information only after signing an NDA.",
    engagementType: "Sponsored Research",
    duration: "More than 3 months",
    hours: "More than 10 hours",
  },
};

export const engagementTypes = ["Sponsored Research", "Pilot Project", "Consulting", "Student Placement"];

export const companies: Company[] = [
  {
    id: "meridian",
    name: "Meridian Health",
    team: "Product Team",
    contact: "Dylan Andres",
    initial: "M",
    color: "bg-teal-700",
  },
  {
    id: "harbor",
    name: "Harbor Health Network",
    team: "Clinical Informatics",
    contact: "Priya Nair",
    initial: "H",
    color: "bg-emerald-700",
  },
  {
    id: "northfield",
    name: "Northfield Manufacturing",
    team: "Quality Engineering",
    contact: "Marcus Lee",
    initial: "N",
    color: "bg-violet-700",
  },
];

// What a company tells labs about itself (build plan #9b). Fictional, like the companies.
export type CompanyProfile = {
  about: string;
  website: string;
  stage: string;
  size: string;
  location: string;
  dataSharing: string;
  budget: string;
  engagementTypes: string[];
  pastCollaborations: string[];
};

export const companyStages = ["Pre-seed", "Seed", "Series A", "Series B or later", "Established company", "Nonprofit"];

export const companyProfiles: Record<string, CompanyProfile> = {
  meridian: {
    about: "Meridian Health builds AI tools that help radiology teams triage screening exams faster.",
    website: "meridian-health.example",
    stage: "Seed",
    size: "14 people",
    location: "New York, NY",
    dataSharing:
      "De-identified imaging data after an NDA. The data stays in our cloud, and researchers work in an environment we provide.",
    budget: "$20k–$50k for a 12-week pilot",
    engagementTypes: ["Pilot Project", "Sponsored Research"],
    pastCollaborations: ["A 2025 reader study with two NYC hospital radiology groups."],
  },
  harbor: {
    about:
      "Harbor Health Network runs primary care clinics in Brooklyn and Queens and builds tools for its care teams.",
    website: "harborhealth.example",
    stage: "Nonprofit",
    size: "1,200 staff",
    location: "Brooklyn, NY",
    dataSharing: "De-identified notes under a data use agreement. Patient information never leaves our systems.",
    budget: "Grant-funded pilots up to $30k",
    engagementTypes: ["Pilot Project", "Student Placement"],
    pastCollaborations: [],
  },
  northfield: {
    about: "Northfield Manufacturing makes precision parts and inspects them with cameras on every line.",
    website: "northfield-mfg.example",
    stage: "Series A",
    size: "60 people",
    location: "Long Island City, NY",
    dataSharing: "Labeled inspection images under an NDA. IP terms are negotiable.",
    budget: "$40k–$100k for an 8-month project",
    engagementTypes: ["Sponsored Research", "Consulting"],
    pastCollaborations: ["A university capstone team on line-scan calibration (2024)."],
  },
};

export const labs: Lab[] = [
  {
    id: "ct-applied-ai",
    name: "Applied AI Lab",
    lead: "Dr. Alex Morgan",
    leadTitle: "Professor, Computer Science",
    institution: "Cornell Tech",
    areas: ["Machine Learning", "Medical Imaging", "Model Interpretability", "Robustness"],
    focus:
      "Interpretable and robust machine learning for medical imaging, with a focus on reducing false positives in clinical screening.",
    capacity: "1 PhD student and 20% PI time, starting January 2027",
    engagementTypes: ["Sponsored Research", "Pilot Project"],
    relevantWork: [
      "Calibrated screening models that cut false alarms in chest X-ray triage (2025)",
      "Saliency maps radiologists can audit, tested with a hospital radiology group (2024)",
    ],
    dataHandling:
      "Has worked inside partner cloud environments under HIPAA agreements, so data can stay in the company's cloud.",
    responseTime: "Usually replies within a day",
  },
  {
    id: "nyu-med-imaging",
    name: "NYU Medical Imaging Lab",
    lead: "Dr. Michael Torres",
    leadTitle: "Associate Professor, Biomedical Engineering",
    institution: "NYU",
    areas: ["Computer Vision", "Radiology AI", "Clinical Translation"],
    focus: "Computer vision for radiology, from model development through clinical validation.",
    capacity: "1 postdoc, starting February 2027",
    engagementTypes: ["Sponsored Research", "Consulting"],
    relevantWork: ["Multi-site validation of a lung nodule detector across four hospitals (2025)"],
    dataHandling: "Works with de-identified data under institutional data use agreements.",
    responseTime: "Usually replies within 2 days",
  },
  {
    id: "columbia-vision",
    name: "Columbia Vision & Learning Group",
    lead: "Prof. Sarah Kim",
    leadTitle: "Professor, Computer Science",
    institution: "Columbia",
    areas: ["Deep Learning", "Robustness", "Healthcare AI"],
    focus: "Deep learning models that stay reliable when real-world data shifts.",
    capacity: "2 PhD students, 10 hours/week each",
    engagementTypes: ["Pilot Project", "Student Placement"],
    relevantWork: ["Benchmarking distribution shift in clinical imaging models (2024)"],
    dataHandling: "Prefers synthetic or de-identified data for early pilots.",
    responseTime: "Usually replies within 3 days",
  },
];

export const challenges: Challenge[] = [
  {
    id: "false-positives",
    companyId: "meridian",
    title: "How can we reduce false positives in medical imaging models?",
    engagementType: "Pilot Project",
    goal: ["False positives < 40%", "Sensitivity > 95%"],
    researchAreas: ["Computer Vision", "Medical Imaging"],
    tags: ["Medical Imaging", "Model Interpretability", "Healthcare AI"],
    constraints: ["12-week pilot", "Data is a de-identified sample of 10k labeled scans", "HIPAA-sensitive context"],
    duration: "12-week pilot",
    details: ["12-week pilot", "HIPAA-sensitive", "Data stays in company cloud"],
  },
  {
    id: "discharge-notes",
    companyId: "harbor",
    title: "Summarize discharge notes for primary care follow-up",
    engagementType: "Pilot Project",
    goal: ["Summaries clinicians rate as accurate at least 90% of the time"],
    researchAreas: ["Natural Language Processing", "Healthcare AI"],
    tags: ["Natural Language Processing", "Healthcare AI", "Machine Learning"],
    constraints: ["12-week pilot", "HIPAA-sensitive", "~5,000 de-identified notes"],
    duration: "12-week pilot",
    details: ["12-week pilot", "HIPAA-sensitive", "~5,000 de-identified notes"],
  },
  {
    id: "defect-detection",
    companyId: "northfield",
    title: "Keep defect detection accurate when factory lighting and cameras change",
    engagementType: "Sponsored Research",
    goal: ["Accuracy stays within 2% of baseline across lighting and camera changes"],
    researchAreas: ["Computer Vision", "Robustness"],
    tags: ["Computer Vision", "Robustness", "Deep Learning"],
    constraints: ["8-month project", "~20,000 labeled images", "IP terms negotiable"],
    duration: "8-month project",
    details: ["8-month project", "~20,000 labeled images", "IP terms negotiable"],
  },
];

export const matches: Match[] = [
  {
    id: "m1",
    challengeId: "false-positives",
    labId: "ct-applied-ai",
    score: 95,
    status: "interested",
    whyMatched:
      "Matches your work on interpretable ML for medical imaging. The team wants a visual explanation for each alert.",
    sharedAreas: ["Medical Imaging", "Model Interpretability"],
  },
  {
    id: "m2",
    challengeId: "false-positives",
    labId: "nyu-med-imaging",
    score: 88,
    status: "notified",
    whyMatched: "Radiology AI and multi-site clinical validation fit this pilot.",
    sharedAreas: ["Computer Vision"],
  },
  {
    id: "m3",
    challengeId: "false-positives",
    labId: "columbia-vision",
    score: 82,
    status: "notified",
    whyMatched: "Robustness research applies to reducing false alarms on new scanners.",
    sharedAreas: ["Healthcare AI"],
  },
  {
    id: "m4",
    challengeId: "discharge-notes",
    labId: "ct-applied-ai",
    score: 81,
    status: "notified",
    whyMatched:
      "Your healthcare ML experience fits. Their evaluation needs clinician-weighted accuracy, which your lab has worked on.",
    sharedAreas: ["Machine Learning"],
  },
  {
    id: "m5",
    challengeId: "defect-detection",
    labId: "ct-applied-ai",
    score: 78,
    status: "notified",
    whyMatched: "Robustness to camera and lighting shifts mirrors your work on scanner differences across hospitals.",
    sharedAreas: ["Robustness"],
  },
];

export const messages: Message[] = [
  {
    id: "msg1",
    matchId: "m1",
    from: "researcher",
    body: "Hi Dylan, I saw your challenge on reducing false positives in medical imaging. My lab has spent the last two years on calibration and explanation methods for screening models, including work with a hospital radiology group.\n\nI'd be glad to talk about how we might approach your 12-week pilot.",
    sentAt: "2026-11-18T16:12:00-05:00",
  },
];
