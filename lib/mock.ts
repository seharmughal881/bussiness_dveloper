import {
  Profile,
  Application,
  Lead,
  Interview,
  Goal,
  ActivityLog,
  NotificationItem,
  User,
  CommLog,
  FileItem,
  ApplicationStatus,
  LeadStage,
} from "./types";

export const BRAND = {
  name: "Codlinx BD",
  longName: "Codlinx Business Development Portal",
  tagline: "Track. Apply. Convert. Scale.",
};

export const CURRENT_USER: User = {
  id: "u-001",
  name: "Adnan Mirza",
  email: "adnan.mustafa@kscope.ai",
  role: "super_admin",
  team: "BD Leadership",
};

export const TEAM: User[] = [
  CURRENT_USER,
  { id: "u-002", name: "Sarah Khan", email: "sarah@codlinx.com", role: "admin", team: "BD" },
  { id: "u-003", name: "Hamza Tariq", email: "hamza@codlinx.com", role: "bd", team: "BD - US" },
  { id: "u-004", name: "Ayesha Noor", email: "ayesha@codlinx.com", role: "bd", team: "BD - EU" },
  { id: "u-005", name: "Bilal Ahmed", email: "bilal@codlinx.com", role: "bd", team: "BD - US" },
  { id: "u-006", name: "Zara Iqbal", email: "zara@codlinx.com", role: "bd", team: "BD - APAC" },
  { id: "u-007", name: "Omar Sheikh", email: "omar@codlinx.com", role: "developer", team: "Backend" },
  { id: "u-008", name: "Aisha Raza", email: "aisha@codlinx.com", role: "developer", team: "Frontend" },
  { id: "u-009", name: "Daniyal Khan", email: "daniyal@codlinx.com", role: "developer", team: "Fullstack" },
  { id: "u-010", name: "Fatima Yousaf", email: "fatima@codlinx.com", role: "developer", team: "DevOps" },
];

export const PROFILES: Profile[] = [
  {
    id: "p-freddie",
    name: "Freddie Carter",
    nationality: "United States",
    email: "freddie.carter@codlinx.com",
    phone: "+1 415 555 0142",
    linkedinUrl: "https://linkedin.com/in/freddie-carter",
    portfolioUrl: "https://freddiecarter.dev",
    skills: ["React", "Node.js", "TypeScript", "AWS", "PostgreSQL", "GraphQL"],
    experienceYears: 9,
    availability: "Available",
    hourlyRate: 95,
    timezone: "America/Los_Angeles",
    status: "Active",
    totalApplications: 412,
    totalLeads: 87,
    totalInterviews: 34,
    responseRate: 21,
    conversionRate: 18,
    notes: "US Citizen profile — strongest pipeline. Focus on remote US fintech.",
  },
  {
    id: "p-adnan",
    name: "Adnan Mirza",
    nationality: "Pakistan",
    email: "adnan.mirza@codlinx.com",
    phone: "+92 300 7654321",
    linkedinUrl: "https://linkedin.com/in/adnan-mirza",
    portfolioUrl: "https://adnanmirza.dev",
    skills: ["Next.js", "Python", "Django", "PostgreSQL", "Docker", "Kubernetes"],
    experienceYears: 7,
    availability: "Limited",
    hourlyRate: 55,
    timezone: "Asia/Karachi",
    status: "Active",
    totalApplications: 318,
    totalLeads: 54,
    totalInterviews: 22,
    responseRate: 17,
    conversionRate: 14,
  },
  {
    id: "p-sam",
    name: "Sam Whitaker",
    nationality: "United Kingdom",
    email: "sam.whitaker@codlinx.com",
    phone: "+44 7700 900123",
    linkedinUrl: "https://linkedin.com/in/sam-whitaker",
    portfolioUrl: "https://samwhitaker.dev",
    skills: ["Ruby on Rails", "React", "AWS", "Terraform", "PostgreSQL"],
    experienceYears: 11,
    availability: "Available",
    hourlyRate: 85,
    timezone: "Europe/London",
    status: "Active",
    totalApplications: 287,
    totalLeads: 64,
    totalInterviews: 28,
    responseRate: 22,
    conversionRate: 19,
  },
  {
    id: "p-jason",
    name: "Jason Park",
    nationality: "Canada",
    email: "jason.park@codlinx.com",
    phone: "+1 416 555 0199",
    linkedinUrl: "https://linkedin.com/in/jason-park",
    portfolioUrl: "https://jasonpark.dev",
    skills: ["Go", "Rust", "Kubernetes", "AWS", "gRPC", "PostgreSQL"],
    experienceYears: 8,
    availability: "Booked",
    hourlyRate: 110,
    timezone: "America/Toronto",
    status: "Active",
    totalApplications: 198,
    totalLeads: 42,
    totalInterviews: 19,
    responseRate: 21,
    conversionRate: 22,
  },
  {
    id: "p-lena",
    name: "Lena Voss",
    nationality: "Germany",
    email: "lena.voss@codlinx.com",
    phone: "+49 151 23456789",
    linkedinUrl: "https://linkedin.com/in/lena-voss",
    portfolioUrl: "https://lenavoss.dev",
    skills: ["Java", "Spring Boot", "Kafka", "AWS", "MySQL"],
    experienceYears: 10,
    availability: "Available",
    hourlyRate: 90,
    timezone: "Europe/Berlin",
    status: "Active",
    totalApplications: 156,
    totalLeads: 31,
    totalInterviews: 12,
    responseRate: 19,
    conversionRate: 15,
  },
  {
    id: "p-noor",
    name: "Noor Hassan",
    nationality: "UAE",
    email: "noor.hassan@codlinx.com",
    phone: "+971 50 1234567",
    linkedinUrl: "https://linkedin.com/in/noor-hassan",
    portfolioUrl: "https://noorhassan.dev",
    skills: ["Flutter", "React Native", "Firebase", "Node.js"],
    experienceYears: 6,
    availability: "Available",
    hourlyRate: 70,
    timezone: "Asia/Dubai",
    status: "Inactive",
    totalApplications: 89,
    totalLeads: 14,
    totalInterviews: 5,
    responseRate: 16,
    conversionRate: 11,
  },
];

const COMPANIES = [
  "Stripe", "Shopify", "Notion", "Linear", "Vercel", "Cloudflare", "Datadog",
  "Snowflake", "Atlassian", "GitLab", "HashiCorp", "Twilio", "Airtable", "Figma",
  "Plaid", "Ramp", "Brex", "Mercury", "Retool", "Webflow", "Coda", "Asana",
  "Loom", "Calendly", "Zapier", "Segment", "Mixpanel", "Amplitude", "Posthog",
];

const TITLES = [
  "Senior Full-Stack Engineer", "Staff Backend Engineer", "Lead Frontend Engineer",
  "Senior Software Engineer", "Principal Engineer", "Engineering Manager",
  "Senior React Engineer", "Senior Node.js Engineer", "DevOps Lead",
  "Platform Engineer", "Senior Python Developer", "Senior Go Engineer",
];

const PORTALS = ["LinkedIn", "Indeed", "RemoteOK", "WeWorkRemotely", "Wellfound", "Upwork", "Dice", "FlexJobs"];

const APP_STATUSES: ApplicationStatus[] = [
  "Applied", "Viewed", "Recruiter Responded", "Screening Scheduled",
  "Interview Scheduled", "Rejected", "Offer Received", "Closed", "Ghosted",
];

const TECH = ["React", "Next.js", "Node.js", "TypeScript", "Python", "PostgreSQL", "AWS", "GraphQL", "Docker", "Go", "Rust", "Kubernetes"];

function seedRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function buildApplications(): Application[] {
  const rng = seedRand(42);
  const apps: Application[] = [];
  const bdMembers = TEAM.filter((t) => t.role === "bd" || t.role === "admin");
  for (let i = 0; i < 64; i++) {
    const profile = PROFILES[Math.floor(rng() * PROFILES.length)];
    const bd = bdMembers[Math.floor(rng() * bdMembers.length)];
    const status = APP_STATUSES[Math.floor(rng() * APP_STATUSES.length)];
    const company = COMPANIES[Math.floor(rng() * COMPANIES.length)];
    const title = TITLES[Math.floor(rng() * TITLES.length)];
    const portal = PORTALS[Math.floor(rng() * PORTALS.length)];
    const daysAgo = Math.floor(rng() * 30);
    const hoursAgo = Math.floor(rng() * 24);
    const at = new Date(Date.now() - daysAgo * 86400000 - hoursAgo * 3600000).toISOString();
    const stack = [...TECH].sort(() => rng() - 0.5).slice(0, 3 + Math.floor(rng() * 3));
    apps.push({
      id: `app-${1000 + i}`,
      company,
      jobTitle: title,
      portal,
      jobUrl: `https://${portal.toLowerCase()}.com/jobs/${1000 + i}`,
      profileId: profile.id,
      profileName: profile.name,
      appliedBy: bd.name,
      appliedAt: at,
      location: ["Remote (US)", "Remote (EU)", "Remote (Global)", "San Francisco, CA", "New York, NY", "London, UK"][Math.floor(rng() * 6)],
      workMode: (["Remote", "Hybrid", "Onsite"] as const)[Math.floor(rng() * 3)],
      salary: `$${110 + Math.floor(rng() * 100)}k–$${180 + Math.floor(rng() * 100)}k`,
      techStack: stack,
      status,
    });
  }
  return apps;
}

export const APPLICATIONS: Application[] = buildApplications();

const LEAD_STAGES: LeadStage[] = [
  "New Lead", "Contacted", "Screening", "Technical Interview",
  "Client Interview", "Final Round", "Offer", "Won", "Lost",
];

function buildLeads(): Lead[] {
  const rng = seedRand(7);
  const leads: Lead[] = [];
  const devs = TEAM.filter((t) => t.role === "developer");
  for (let i = 0; i < 28; i++) {
    const profile = PROFILES[Math.floor(rng() * PROFILES.length)];
    const stage = LEAD_STAGES[Math.floor(rng() * (LEAD_STAGES.length - 1))];
    const company = COMPANIES[Math.floor(rng() * COMPANIES.length)];
    const dev = devs[Math.floor(rng() * devs.length)];
    leads.push({
      id: `lead-${100 + i}`,
      company,
      contactName: ["Jordan Lee", "Priya Shah", "Marcus Vega", "Emily Chen", "Diego Ortiz", "Hannah Schmidt", "Tom Becker", "Maya Patel"][Math.floor(rng() * 8)],
      contactEmail: `recruiter${i}@${company.toLowerCase()}.com`,
      profileId: profile.id,
      profileName: profile.name,
      assignedDev: dev.name,
      stage,
      priority: (["Low", "Medium", "High"] as const)[Math.floor(rng() * 3)],
      estimatedValue: 60000 + Math.floor(rng() * 140000),
      tags: [...["fintech", "ai", "saas", "healthcare", "dev-tools"]].sort(() => rng() - 0.5).slice(0, 1 + Math.floor(rng() * 2)),
      lastActivity: new Date(Date.now() - Math.floor(rng() * 7) * 86400000).toISOString(),
      nextFollowUp: new Date(Date.now() + Math.floor(rng() * 5) * 86400000).toISOString(),
    });
  }
  return leads;
}

export const LEADS: Lead[] = buildLeads();

function buildInterviews(): Interview[] {
  const rng = seedRand(99);
  const interviews: Interview[] = [];
  const devs = TEAM.filter((t) => t.role === "developer");
  const types: Interview["type"][] = ["Screening", "Technical", "Client", "Final"];
  for (let i = 0; i < 22; i++) {
    const profile = PROFILES[Math.floor(rng() * PROFILES.length)];
    const dev = devs[Math.floor(rng() * devs.length)];
    const company = COMPANIES[Math.floor(rng() * COMPANIES.length)];
    const dayOffset = Math.floor(rng() * 18) - 4; // -4..+14
    const hour = 9 + Math.floor(rng() * 9);
    const start = new Date();
    start.setDate(start.getDate() + dayOffset);
    start.setHours(hour, [0, 15, 30, 45][Math.floor(rng() * 4)], 0, 0);
    const end = new Date(start.getTime() + (30 + Math.floor(rng() * 3) * 15) * 60000);
    interviews.push({
      id: `int-${500 + i}`,
      title: `${types[Math.floor(rng() * 4)]} — ${company}`,
      company,
      profileName: profile.name,
      developer: dev.name,
      start: start.toISOString(),
      end: end.toISOString(),
      meetingLink: `https://meet.google.com/abc-${i}xyz`,
      type: types[Math.floor(rng() * 4)],
      round: 1 + Math.floor(rng() * 3),
      timezone: "America/New_York",
      status: dayOffset < 0 ? "Completed" : "Scheduled",
    });
  }
  return interviews;
}

export const INTERVIEWS: Interview[] = buildInterviews();

export const GOALS: Goal[] = [
  { id: "g1", title: "Daily Applications", target: 50, current: 38, unit: "apps", period: "Daily", owner: "BD Team", dueDate: new Date().toISOString(), status: "On Track" },
  { id: "g2", title: "Weekly Leads Generated", target: 25, current: 19, unit: "leads", period: "Weekly", owner: "BD Team", dueDate: new Date(Date.now() + 3 * 86400000).toISOString(), status: "On Track" },
  { id: "g3", title: "Weekly Interviews Scheduled", target: 12, current: 7, unit: "interviews", period: "Weekly", owner: "BD Team", dueDate: new Date(Date.now() + 3 * 86400000).toISOString(), status: "At Risk" },
  { id: "g4", title: "Monthly Offers", target: 4, current: 2, unit: "offers", period: "Monthly", owner: "BD Team", dueDate: new Date(Date.now() + 14 * 86400000).toISOString(), status: "Behind" },
  { id: "g5", title: "Cold Emails Sent (Weekly)", target: 200, current: 214, unit: "emails", period: "Weekly", owner: "Hamza Tariq", dueDate: new Date(Date.now() + 1 * 86400000).toISOString(), status: "Completed" },
  { id: "g6", title: "LinkedIn Outreach (Weekly)", target: 150, current: 102, unit: "messages", period: "Weekly", owner: "Ayesha Noor", dueDate: new Date(Date.now() + 2 * 86400000).toISOString(), status: "On Track" },
];

export const ACTIVITY: ActivityLog[] = [
  { id: "a1", user: "Hamza Tariq", type: "application", description: "Applied to Senior Backend Engineer at Stripe", meta: "via Freddie", at: new Date(Date.now() - 8 * 60000).toISOString() },
  { id: "a2", user: "Ayesha Noor", type: "lead", description: "Moved 'Linear' lead to Client Interview", at: new Date(Date.now() - 23 * 60000).toISOString() },
  { id: "a3", user: "Bilal Ahmed", type: "email", description: "Sent cold email to Notion recruiter", meta: "via Sam", at: new Date(Date.now() - 47 * 60000).toISOString() },
  { id: "a4", user: "Omar Sheikh", type: "interview", description: "Submitted feedback for Vercel technical round", at: new Date(Date.now() - 2 * 3600000).toISOString() },
  { id: "a5", user: "Zara Iqbal", type: "linkedin", description: "Connected with 14 recruiters", at: new Date(Date.now() - 3 * 3600000).toISOString() },
  { id: "a6", user: "Hamza Tariq", type: "follow_up", description: "Followed up with Cloudflare recruiter", at: new Date(Date.now() - 5 * 3600000).toISOString() },
  { id: "a7", user: "Sarah Khan", type: "application", description: "Applied to Staff Engineer at Datadog", meta: "via Jason", at: new Date(Date.now() - 7 * 3600000).toISOString() },
  { id: "a8", user: "Ayesha Noor", type: "call", description: "Discovery call with Twilio recruiter", at: new Date(Date.now() - 22 * 3600000).toISOString() },
];

export const NOTIFICATIONS: NotificationItem[] = [
  { id: "n1", title: "Interview scheduled", body: "Linear technical round with Omar tomorrow 4:00 PM", type: "interview", read: false, at: new Date(Date.now() - 15 * 60000).toISOString() },
  { id: "n2", title: "Lead updated", body: "Stripe lead moved to Final Round", type: "lead", read: false, at: new Date(Date.now() - 2 * 3600000).toISOString() },
  { id: "n3", title: "Goal at risk", body: "Weekly interviews target is behind by 5", type: "goal", read: false, at: new Date(Date.now() - 5 * 3600000).toISOString() },
  { id: "n4", title: "Recruiter replied", body: "Vercel recruiter responded to Freddie application", type: "lead", read: true, at: new Date(Date.now() - 9 * 3600000).toISOString() },
  { id: "n5", title: "Follow-up due", body: "Notion recruiter — follow up by EOD", type: "follow_up", read: true, at: new Date(Date.now() - 26 * 3600000).toISOString() },
];

export const COMMS: CommLog[] = [
  { id: "c1", leadId: "lead-100", channel: "Email", direction: "outbound", subject: "Following up on Senior Engineer role", preview: "Hi Jordan, circling back on the Senior FE role we discussed last week…", at: new Date(Date.now() - 3 * 3600000).toISOString(), by: "Hamza Tariq" },
  { id: "c2", leadId: "lead-100", channel: "LinkedIn", direction: "inbound", preview: "Thanks for reaching out — let's set up a 30 min call this week.", at: new Date(Date.now() - 26 * 3600000).toISOString(), by: "Jordan Lee" },
  { id: "c3", leadId: "lead-101", channel: "Call", direction: "outbound", preview: "30-min discovery call — discussed timezone & rate.", at: new Date(Date.now() - 2 * 86400000).toISOString(), by: "Ayesha Noor" },
  { id: "c4", leadId: "lead-102", channel: "Email", direction: "outbound", subject: "Re: Staff Backend opportunity", preview: "Attaching Jason's updated resume and availability for next week.", at: new Date(Date.now() - 4 * 86400000).toISOString(), by: "Bilal Ahmed" },
];

export const FILES: FileItem[] = [
  { id: "f1", name: "Freddie_Carter_Resume_2026.pdf", type: "resume", profile: "Freddie Carter", size: "182 KB", uploadedBy: "Sarah Khan", uploadedAt: new Date(Date.now() - 4 * 86400000).toISOString() },
  { id: "f2", name: "Adnan_Mirza_Resume.pdf", type: "resume", profile: "Adnan Mirza", size: "168 KB", uploadedBy: "Sarah Khan", uploadedAt: new Date(Date.now() - 9 * 86400000).toISOString() },
  { id: "f3", name: "Sam_Whitaker_Resume.pdf", type: "resume", profile: "Sam Whitaker", size: "201 KB", uploadedBy: "Sarah Khan", uploadedAt: new Date(Date.now() - 12 * 86400000).toISOString() },
  { id: "f4", name: "Stripe_Offer_Letter.pdf", type: "offer_letter", profile: "Freddie Carter", size: "342 KB", uploadedBy: "Hamza Tariq", uploadedAt: new Date(Date.now() - 1 * 86400000).toISOString() },
  { id: "f5", name: "Linear_Job_Screenshot.png", type: "screenshot", profile: "Sam Whitaker", size: "1.2 MB", uploadedBy: "Ayesha Noor", uploadedAt: new Date(Date.now() - 2 * 86400000).toISOString() },
  { id: "f6", name: "CoverLetter_Template_Senior.docx", type: "cover_letter", size: "44 KB", uploadedBy: "Sarah Khan", uploadedAt: new Date(Date.now() - 30 * 86400000).toISOString() },
];

export const APPS_PER_DAY = [
  { day: "Mon", apps: 42, leads: 8 },
  { day: "Tue", apps: 51, leads: 11 },
  { day: "Wed", apps: 38, leads: 7 },
  { day: "Thu", apps: 56, leads: 14 },
  { day: "Fri", apps: 47, leads: 9 },
  { day: "Sat", apps: 18, leads: 3 },
  { day: "Sun", apps: 12, leads: 2 },
];

export const FUNNEL = [
  { stage: "Applications", value: 1280 },
  { stage: "Responses", value: 268 },
  { stage: "Screenings", value: 142 },
  { stage: "Interviews", value: 78 },
  { stage: "Offers", value: 21 },
  { stage: "Placements", value: 14 },
];

export const PORTAL_PERF = [
  { portal: "LinkedIn", apps: 412, response: 24 },
  { portal: "Indeed", apps: 287, response: 18 },
  { portal: "Wellfound", apps: 198, response: 22 },
  { portal: "RemoteOK", apps: 156, response: 19 },
  { portal: "WeWorkRemotely", apps: 124, response: 17 },
  { portal: "Upwork", apps: 89, response: 14 },
  { portal: "Dice", apps: 76, response: 11 },
];

export const STATUS_TONES: Record<ApplicationStatus, "neutral" | "info" | "warn" | "success" | "danger" | "brand" | "purple"> = {
  "Applied": "neutral",
  "Viewed": "info",
  "Recruiter Responded": "brand",
  "Screening Scheduled": "purple",
  "Interview Scheduled": "warn",
  "Rejected": "danger",
  "Offer Received": "success",
  "Closed": "neutral",
  "Ghosted": "danger",
};

export const STAGE_TONES: Record<LeadStage, "neutral" | "info" | "warn" | "success" | "danger" | "brand" | "purple" | "pink"> = {
  "New Lead": "info",
  "Contacted": "neutral",
  "Screening": "brand",
  "Technical Interview": "purple",
  "Client Interview": "warn",
  "Final Round": "pink",
  "Offer": "success",
  "Won": "success",
  "Lost": "danger",
};
