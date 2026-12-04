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

export type MatchStatus =
  "suggested" | "notified" | "interested" | "intro_scheduled" | "scoping" | "project" | "completed" | "closed";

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
  "Robotics",
  "Energy Systems",
  "Economics",
  "Operations Research",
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
  "report-summaries": {
    whyImportant: "Follow-up advice buried in long reports gets missed, and patients fall through the cracks.",
    tried: "A general-purpose summarizer. It dropped the follow-up advice about one time in ten.",
    blockers: ["Lack of specialized expertise", "Lack of time"],
    resources: ["General description of the problem", "Anonymized or sample data"],
    notShared: "Patient-level data.",
    confidentiality:
      "I would share high-level or anonymized information initially and more details after selecting a researcher.",
    engagementType: "Pilot Project",
    duration: "4–8 weeks",
    hours: "3–5 hours",
  },
  "contract-obligations": {
    whyImportant: "A missed renewal deadline costs our customers money, and our product promises to catch them.",
    tried: "Prompting a large language model per clause. It finds most obligations but can't say when it's unsure.",
    blockers: ["Lack of specialized expertise", "Lack of time"],
    resources: ["General description of the problem", "Anonymized or sample data"],
    notShared: "Customer contracts.",
    confidentiality: "I would share sensitive information only after signing an NDA.",
    engagementType: "Pilot Project",
    duration: "2–3 months",
    hours: "3–5 hours",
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
    id: "clause",
    name: "Clause AI",
    team: "Founders",
    contact: "Omar Haddad",
    initial: "C",
    color: "bg-slate-700",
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
  clause: {
    about: "Clause AI reads commercial contracts and tracks what each side has promised to do, and by when.",
    website: "clause-ai.example",
    stage: "Seed",
    size: "11 people",
    location: "New York, NY",
    dataSharing: "Redacted sample contracts now; real customer contracts only on our systems after an NDA.",
    budget: "$15k–$30k for a 10-week pilot",
    engagementTypes: ["Pilot Project", "Student Placement"],
    pastCollaborations: ["A capstone project with a Cornell Tech student team (2025)."],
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
    id: "ct-language",
    name: "Language Technologies Lab",
    lead: "Dr. Hannah Okafor",
    leadTitle: "Assistant Professor, Information Science",
    institution: "Cornell Tech",
    areas: ["Natural Language Processing", "Data Science", "Machine Learning"],
    focus: "Information extraction from long, messy documents, and measuring when a model's answer can be trusted.",
    capacity: "2 master's students for a semester project, starting February 2027",
    engagementTypes: ["Pilot Project", "Student Placement"],
    relevantWork: [
      "An extraction benchmark built from 3,000 annotated lease agreements (2025)",
      "Confidence scores that flag answers a reviewer should check (2024)",
    ],
    dataHandling: "Works on redacted samples first; full documents only on the company's systems after an NDA.",
    responseTime: "Usually replies within 2 days",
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
    id: "report-summaries",
    companyId: "meridian",
    title: "Can we turn long radiology reports into one clear next step for the referring doctor?",
    engagementType: "Pilot Project",
    goal: ["Referring doctors find the follow-up advice in under 30 seconds", "No missed follow-up recommendations"],
    researchAreas: ["Natural Language Processing", "Healthcare AI"],
    tags: ["Natural Language Processing", "Healthcare AI", "Data Science"],
    constraints: ["8-week pilot", "2,000 de-identified reports"],
    duration: "8-week pilot",
    details: ["4–8 weeks", "3–5 h/week", "Anonymized data first", "Sample data available"],
  },
  {
    id: "contract-obligations",
    companyId: "clause",
    title: "Can we extract every obligation and deadline from a contract, and know when we missed one?",
    engagementType: "Pilot Project",
    goal: ["Find 95% of obligations", "Flag low-confidence answers for review"],
    researchAreas: ["Natural Language Processing", "Machine Learning"],
    tags: ["Natural Language Processing", "Machine Learning", "Data Science"],
    constraints: ["10-week pilot", "500 redacted sample contracts"],
    duration: "10-week pilot",
    details: ["2–3 months", "3–5 h/week", "Sensitive data after an NDA", "Sample data available"],
  },
];

export const matches: Match[] = [
  {
    id: "m1",
    challengeId: "false-positives",
    labId: "ct-applied-ai",
    score: 90,
    status: "interested",
    whyMatched:
      "Matches your work on interpretable ML for medical imaging. The team wants a visual explanation for each alert.",
    sharedAreas: ["Medical Imaging", "Model Interpretability"],
  },
  {
    id: "m2",
    challengeId: "false-positives",
    labId: "nyu-med-imaging",
    score: 80,
    status: "notified",
    whyMatched: "Radiology AI and multi-site clinical validation fit this pilot.",
    sharedAreas: ["Computer Vision"],
  },
  {
    id: "m4",
    challengeId: "contract-obligations",
    labId: "ct-applied-ai",
    score: 80,
    status: "notified",
    whyMatched: "Your work on calibrated models fits their need to flag answers the model isn't sure about.",
    sharedAreas: ["Machine Learning"],
  },
  {
    id: "m8",
    challengeId: "report-summaries",
    labId: "ct-language",
    score: 90,
    status: "intro_scheduled",
    whyMatched: "Pulling the key finding out of long reports, and knowing when to trust it, is this lab's focus.",
    sharedAreas: ["Natural Language Processing", "Data Science"],
  },
  {
    id: "m10",
    challengeId: "contract-obligations",
    labId: "ct-language",
    score: 90,
    status: "project",
    whyMatched: "Extraction from long documents and confidence flags are exactly this lab's two research lines.",
    sharedAreas: ["Natural Language Processing", "Machine Learning"],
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
  {
    id: "msg4",
    matchId: "m8",
    from: "researcher",
    body: "Hi Dylan, turning long reports into one clear next step is close to our extraction work on lease agreements. How do referring doctors read your reports today?",
    sentAt: "2026-11-21T09:30:00-05:00",
  },
  {
    id: "msg5",
    matchId: "m8",
    from: "company",
    body: "Mostly they skip to the impression and miss follow-up advice. I've sent an invite for a call so we can show you some examples.",
    sentAt: "2026-11-21T13:10:00-05:00",
  },
  {
    id: "msg6",
    matchId: "m10",
    from: "researcher",
    body: "Hi Omar, finding obligations and their deadlines in long contracts is one of our two main research lines, and we have a labeled set of 1,200 commercial contracts to start from.",
    sentAt: "2026-11-11T11:20:00-05:00",
  },
  {
    id: "msg7",
    matchId: "m10",
    from: "company",
    body: "That's a great starting point. Our biggest pain is renewal and notice deadlines buried in amendments.",
    sentAt: "2026-11-11T15:45:00-05:00",
  },
];

// Dec 3: two seed matches further along the path, so a live demo can show every step. The
// after-call steps need an intro call that has already ended, which can't happen on stage.
// Dates are days before db:setup runs. Fictional, like everything here.
// - m8 (Meridian Health, Dr. Okafor): the intro call was yesterday; both sides are asked how it went.
// - m10 (Clause AI, Dr. Okafor): a running project with one milestone waiting for confirmation.
export const seedPipeline = {
  invites: [
    { id: "inv-m8", matchId: "m8", daysAgo: 1 },
    { id: "inv-m10", matchId: "m10", daysAgo: 20 },
  ],
  callOutcomes: [
    { matchId: "m10", side: "company", daysAgo: 20 },
    { matchId: "m10", side: "researcher", daysAgo: 20 },
  ],
  ndaSignatures: [
    { matchId: "m10", side: "company", name: "Omar Haddad", daysAgo: 19 },
    { matchId: "m10", side: "researcher", name: "Dr. Hannah Okafor", daysAgo: 19 },
  ],
  dataDetails: {
    matchId: "m10",
    what: "2,400 signed vendor and customer contracts with their amendments, 2019–2026",
    format: "PDF and DOCX, about 30% scanned",
    size: "About 9 GB",
    access: "A read-only bucket in our cloud account; nothing leaves it",
  },
  scope: {
    id: "scope-m10",
    matchId: "m10",
    daysAgo: 16,
    approach:
      "Fine-tune an extraction model on the lab's labeled contracts, then adapt it to Clause's documents, with each answer carrying a confidence score so low-confidence ones go to review.",
    timeline: "10-week pilot",
    team: "1 PhD student and 15% PI time",
    engagement: "Pilot Project · $25k",
    data: "2,400 contracts in Clause's cloud; the lab works inside it",
    ipTerms: "The lab may publish after a 30-day company review; the company owns models trained on its data.",
  },
  projectStartedDaysAgo: 14,
  milestones: [
    {
      title: "Kickoff and data access",
      due: "Week 1",
      deliverable: "Access set up and 200 contracts labeled for testing",
      deliveredDaysAgo: 8,
      confirmedDaysAgo: 7,
      note: "Workspace ready; test set of 200 contracts labeled.",
    },
    {
      title: "Extraction baseline",
      due: "Week 2",
      deliverable: "Recall on the test set, with an error analysis",
      deliveredDaysAgo: 1,
      confirmedDaysAgo: null,
      note: "Baseline report: 91% of obligations found; most misses are in amendments.",
    },
    {
      title: "Confidence flags",
      due: "Week 6",
      deliverable: "Low-confidence answers flagged for review",
      deliveredDaysAgo: null,
      confirmedDaysAgo: null,
      note: "",
    },
    {
      title: "Final model and handoff",
      due: "Week 10",
      deliverable: "Model, short report and a handoff session",
      deliveredDaysAgo: null,
      confirmedDaysAgo: null,
      note: "",
    },
  ],
};
