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
  "load-forecast": {
    whyImportant: "Our revenue depends on promising the grid a load cut we can actually deliver the next day.",
    tried: "A gradient-boosted model per building. It misses on hot days, which are the days that matter.",
    blockers: ["Lack of specialized expertise", "Lack of staff"],
    resources: ["Anonymized or sample data", "Technical documentation"],
    notShared: "Which customers are in the sample.",
    confidentiality:
      "I would share high-level or anonymized information initially and more details after selecting a researcher.",
    engagementType: "Sponsored Research",
    duration: "More than 3 months",
    hours: "6–10 hours",
  },
  "delivery-routing": {
    whyImportant: "Late deliveries are the top reason shops leave us.",
    tried: "Re-running a standard route solver every hour. Routes change too much for drivers.",
    blockers: ["Lack of research capability", "Cost of hiring a specialist"],
    resources: ["General description of the problem", "Anonymized or sample data", "Existing code or software"],
    notShared: "Shop names and customer addresses.",
    confidentiality: "I am comfortable sharing the necessary information during the initial matching process.",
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
  {
    id: "gridline",
    name: "Gridline Energy",
    team: "Data Team",
    contact: "Sam Ortiz",
    initial: "G",
    color: "bg-sky-700",
  },
  {
    id: "parcel-loop",
    name: "Parcel Loop",
    team: "Operations",
    contact: "Nina Patel",
    initial: "P",
    color: "bg-orange-700",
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
  gridline: {
    about:
      "Gridline Energy pays office buildings to cut power use when the grid is stressed, and resells that flexibility.",
    website: "gridline-energy.example",
    stage: "Seed",
    size: "9 people",
    location: "Brooklyn, NY",
    dataSharing: "15-minute meter data per building, with no tenant information.",
    budget: "$40k–$80k for a 4-month project",
    engagementTypes: ["Sponsored Research", "Consulting"],
    pastCollaborations: [],
  },
  "parcel-loop": {
    about: "Parcel Loop delivers same-day orders for Brooklyn shops with a fleet of electric vans.",
    website: "parcel-loop.example",
    stage: "Pre-seed",
    size: "6 people",
    location: "Brooklyn, NY",
    dataSharing: "Anonymized trip and order logs from the last 6 months.",
    budget: "Unpaid pilot first, then a paid project if it works",
    engagementTypes: ["Pilot Project"],
    pastCollaborations: [],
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
  {
    id: "nyu-robotics",
    name: "Robotics and Automation Lab",
    lead: "Prof. Daniel Reyes",
    leadTitle: "Associate Professor, Mechanical Engineering",
    institution: "NYU Tandon",
    areas: ["Robotics", "Optimization", "Operations Research"],
    focus:
      "Planning for fleets of robots and vehicles in busy, changing environments such as warehouses and city streets.",
    capacity: "1 PhD student, 50% for 4 months",
    engagementTypes: ["Sponsored Research", "Pilot Project"],
    relevantWork: [
      "Route planning for 40 warehouse robots that cut idle time by a fifth (2025)",
      "A simulator for curbside delivery in Manhattan (2024)",
    ],
    dataHandling: "Prefers anonymized trip logs; can run models inside the company's environment.",
    responseTime: "Usually replies within a day",
  },
  {
    id: "columbia-energy",
    name: "Energy Systems Lab",
    lead: "Dr. Mei Lin",
    leadTitle: "Associate Professor, Earth and Environmental Engineering",
    institution: "Columbia University",
    areas: ["Energy Systems", "Optimization", "Data Science"],
    focus: "Forecasting and controlling building energy use, so buildings can shift load when the grid is stressed.",
    capacity: "1 postdoc, 30% time, from January 2027",
    engagementTypes: ["Sponsored Research", "Consulting"],
    relevantWork: [
      "Day-ahead load forecasts for 120 NYC buildings, within 6% error (2025)",
      "A demand-response study with a New York utility (2024)",
    ],
    dataHandling: "Meter data aggregated to the building; no tenant-level data needed.",
    responseTime: "Usually replies within 2 days",
  },
  {
    id: "ct-markets",
    name: "Market Design Group",
    lead: "Prof. Jonah Feld",
    leadTitle: "Professor, Operations Research",
    institution: "Cornell Tech",
    areas: ["Economics", "Operations Research", "Data Science"],
    focus: "Pricing and matching in two-sided markets, from delivery platforms to energy markets.",
    capacity: "PI time for a 6-week advisory engagement",
    engagementTypes: ["Consulting", "Sponsored Research"],
    relevantWork: [
      "Dynamic delivery fees that kept on-time rates above 95% at peak (2025)",
      "Incentive design for demand response programs (2023)",
    ],
    dataHandling: "Aggregated order and price data is enough for most questions.",
    responseTime: "Usually replies within a week",
  },
  {
    id: "nyu-data-science",
    name: "Applied Statistics Lab",
    lead: "Dr. Rosa Alvarez",
    leadTitle: "Assistant Professor, Data Science",
    institution: "NYU Center for Data Science",
    areas: ["Data Science", "Economics", "Optimization"],
    focus: "Experiments and causal inference for startups: did the change work, and for whom?",
    capacity: "1 PhD student, 25% for a semester",
    engagementTypes: ["Pilot Project", "Consulting"],
    relevantWork: [
      "A/B testing guidelines for small samples, used by three NYC startups (2025)",
      "Measuring the effect of pricing changes with messy observational data (2024)",
    ],
    dataHandling: "Works on de-identified event logs; nothing personal is needed.",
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
  {
    id: "load-forecast",
    companyId: "gridline",
    title: "Can we forecast building energy demand a day ahead, accurately enough to trade it?",
    engagementType: "Sponsored Research",
    goal: ["Day-ahead error under 8%", "Flag the 10 most flexible buildings each day"],
    researchAreas: ["Energy Systems", "Data Science"],
    tags: ["Energy Systems", "Data Science", "Optimization"],
    constraints: ["4-month project", "15-minute meter data for 60 buildings", "No tenant-level data"],
    duration: "4-month project",
    details: ["3+ months", "6–10 h/week", "Anonymized data first", "Sample data available"],
  },
  {
    id: "delivery-routing",
    companyId: "parcel-loop",
    title: "How should we route same-day deliveries when orders keep arriving during the day?",
    engagementType: "Pilot Project",
    goal: ["On-time rate above 95%", "Fewer than 1.3 vans per 100 orders"],
    researchAreas: ["Operations Research", "Optimization"],
    tags: ["Operations Research", "Optimization", "Robotics"],
    constraints: ["8-week pilot in Brooklyn", "Anonymized trip logs from the last 6 months"],
    duration: "8-week pilot",
    details: ["4–8 weeks", "3–5 h/week", "Open to sharing early", "Sample data available"],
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
  {
    id: "m6",
    challengeId: "load-forecast",
    labId: "columbia-energy",
    score: 90,
    status: "interested",
    whyMatched: "Dr. Lin's lab already forecasts load for NYC buildings and has run demand response with a utility.",
    sharedAreas: ["Energy Systems", "Data Science"],
  },
  {
    id: "m7",
    challengeId: "load-forecast",
    labId: "ct-markets",
    score: 80,
    status: "notified",
    whyMatched: "Trading the forecast is a market design question, which the group studies for energy markets.",
    sharedAreas: ["Data Science"],
  },
  {
    id: "m8",
    challengeId: "delivery-routing",
    labId: "nyu-robotics",
    score: 90,
    status: "intro_scheduled",
    whyMatched: "Fleet planning in changing city conditions is this lab's focus, with a Manhattan delivery simulator.",
    sharedAreas: ["Operations Research", "Optimization"],
  },
  {
    id: "m9",
    challengeId: "delivery-routing",
    labId: "ct-markets",
    score: 80,
    status: "notified",
    whyMatched: "Their work on delivery fees at peak times fits the on-time goal.",
    sharedAreas: ["Operations Research"],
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
    id: "msg2",
    matchId: "m6",
    from: "researcher",
    body: "Hi Sam, your forecasting challenge is close to what we did for 120 NYC buildings last year. Could you share which buildings are in your sample and how often the meters report?",
    sentAt: "2026-11-20T10:05:00-05:00",
  },
  {
    id: "msg3",
    matchId: "m6",
    from: "company",
    body: "Thanks Dr. Lin. They're 60 mid-size office buildings in Manhattan and Brooklyn, with 15-minute data since 2024. Happy to send a sample.",
    sentAt: "2026-11-20T14:40:00-05:00",
  },
  {
    id: "msg4",
    matchId: "m8",
    from: "researcher",
    body: "Hi Nina, re-planning routes as orders arrive is what our delivery simulator was built for. I'd like to hear how often you re-plan today.",
    sentAt: "2026-11-21T09:30:00-05:00",
  },
  {
    id: "msg5",
    matchId: "m8",
    from: "company",
    body: "Several times an hour at peak. I've sent an invite for a call so we can walk you through the dispatch board.",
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
// - m8 (Parcel Loop, Prof. Reyes): the intro call was yesterday; both sides are asked how it went.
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
