import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import type {
  ApplicationStatus as DbApplicationStatus,
  LeadStage as DbLeadStage,
  LeadPriority as DbLeadPriority,
  WorkMode as DbWorkMode,
  InterviewType as DbInterviewType,
  InterviewStatus as DbInterviewStatus,
  Availability as DbAvailability,
  ProfileStatus as DbProfileStatus,
  Role as DbRole,
  GoalPeriod as DbGoalPeriod,
  GoalStatus as DbGoalStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  TEAM,
  PROFILES,
  APPLICATIONS,
  LEADS,
  INTERVIEWS,
  GOALS,
  COMMS,
  ACTIVITY,
  NOTIFICATIONS,
  FILES,
} from "../lib/mock";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const APP_STATUS: Record<string, DbApplicationStatus> = {
  Applied: "Applied",
  Viewed: "Viewed",
  "Recruiter Responded": "RecruiterResponded",
  "Screening Scheduled": "ScreeningScheduled",
  "Interview Scheduled": "InterviewScheduled",
  Rejected: "Rejected",
  "Offer Received": "OfferReceived",
  Closed: "Closed",
  Ghosted: "Ghosted",
};

const LEAD_STAGE: Record<string, DbLeadStage> = {
  "New Lead": "NewLead",
  Contacted: "Contacted",
  Screening: "Screening",
  "Technical Interview": "TechnicalInterview",
  "Client Interview": "ClientInterview",
  "Final Round": "FinalRound",
  Offer: "Offer",
  Won: "Won",
  Lost: "Lost",
};

const PRIORITY: Record<string, DbLeadPriority> = {
  Low: "Low",
  Medium: "Medium",
  High: "High",
};

const WORK_MODE: Record<string, DbWorkMode> = {
  Remote: "Remote",
  Hybrid: "Hybrid",
  Onsite: "Onsite",
};

const INT_TYPE: Record<string, DbInterviewType> = {
  Screening: "Screening",
  Technical: "Technical",
  Client: "Client",
  Final: "Final",
};

const INT_STATUS: Record<string, DbInterviewStatus> = {
  Scheduled: "Scheduled",
  Completed: "Completed",
  Cancelled: "Cancelled",
};

const AVAIL: Record<string, DbAvailability> = {
  Available: "Available",
  Limited: "Limited",
  Booked: "Booked",
};

const P_STATUS: Record<string, DbProfileStatus> = {
  Active: "Active",
  Inactive: "Inactive",
};

const GOAL_PERIOD: Record<string, DbGoalPeriod> = {
  Daily: "Daily",
  Weekly: "Weekly",
  Monthly: "Monthly",
};

const GOAL_STATUS: Record<string, DbGoalStatus> = {
  "On Track": "OnTrack",
  "At Risk": "AtRisk",
  Behind: "Behind",
  Completed: "Completed",
};

const ROLE: Record<string, DbRole> = {
  super_admin: "super_admin",
  admin: "admin",
  bd: "bd",
  developer: "developer",
};

async function main() {
  console.log("→ Clearing existing data…");
  await prisma.fileItem.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.commLog.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.application.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();

  console.log(`→ Seeding ${TEAM.length} users…`);
  const passwordHash = await bcrypt.hash("demo1234", 10);
  const userByName = new Map<string, string>();
  for (const u of TEAM) {
    const created = await prisma.user.create({
      data: {
        id: u.id,
        name: u.name,
        email: u.email,
        role: ROLE[u.role],
        team: u.team,
        passwordHash,
        emailVerified: new Date(),
      },
    });
    userByName.set(u.name, created.id);
  }

  console.log(`→ Seeding ${PROFILES.length} profiles…`);
  const profileById = new Map<string, string>();
  const profileByName = new Map<string, string>();
  for (const p of PROFILES) {
    const created = await prisma.profile.create({
      data: {
        id: p.id,
        name: p.name,
        nationality: p.nationality,
        email: p.email,
        phone: p.phone,
        linkedinUrl: p.linkedinUrl,
        portfolioUrl: p.portfolioUrl,
        skills: p.skills,
        experienceYears: p.experienceYears,
        availability: AVAIL[p.availability],
        hourlyRate: p.hourlyRate,
        timezone: p.timezone,
        status: P_STATUS[p.status],
        notes: p.notes,
      },
    });
    profileById.set(p.id, created.id);
    profileByName.set(p.name, created.id);
  }

  console.log(`→ Seeding ${APPLICATIONS.length} applications…`);
  for (const a of APPLICATIONS) {
    const profileId = profileById.get(a.profileId);
    if (!profileId) continue;
    await prisma.application.create({
      data: {
        id: a.id,
        company: a.company,
        jobTitle: a.jobTitle,
        portal: a.portal,
        jobUrl: a.jobUrl,
        location: a.location,
        workMode: WORK_MODE[a.workMode],
        salary: a.salary,
        techStack: a.techStack,
        status: APP_STATUS[a.status],
        notes: a.notes,
        appliedAt: new Date(a.appliedAt),
        profileId,
        appliedById: userByName.get(a.appliedBy),
      },
    });
  }

  console.log(`→ Seeding ${LEADS.length} leads…`);
  for (const l of LEADS) {
    const profileId = profileById.get(l.profileId);
    if (!profileId) continue;
    await prisma.lead.create({
      data: {
        id: l.id,
        company: l.company,
        contactName: l.contactName,
        contactEmail: l.contactEmail,
        contactPhone: l.contactPhone,
        stage: LEAD_STAGE[l.stage],
        priority: PRIORITY[l.priority],
        estimatedValue: l.estimatedValue,
        tags: l.tags,
        notes: l.notes,
        lastActivity: new Date(l.lastActivity),
        nextFollowUp: l.nextFollowUp ? new Date(l.nextFollowUp) : null,
        profileId,
        assignedDevId: l.assignedDev ? userByName.get(l.assignedDev) : undefined,
      },
    });
  }

  console.log(`→ Seeding ${INTERVIEWS.length} interviews…`);
  for (const i of INTERVIEWS) {
    const profileId = profileByName.get(i.profileName);
    if (!profileId) continue;
    const provider = i.meetingLink.includes("meet.google.com")
      ? "google-meet"
      : i.meetingLink.includes("zoom.us")
        ? "zoom"
        : "none";
    await prisma.interview.create({
      data: {
        id: i.id,
        title: i.title,
        company: i.company,
        start: new Date(i.start),
        end: new Date(i.end),
        meetingLink: i.meetingLink,
        type: INT_TYPE[i.type],
        round: i.round,
        timezone: i.timezone,
        status: INT_STATUS[i.status],
        notes: i.notes,
        feedback: i.feedback,
        provider,
        profileId,
        developerId: i.developer ? userByName.get(i.developer) : undefined,
      },
    });
  }

  console.log(`→ Seeding ${COMMS.length} comm-log entries…`);
  // The leadId in mock data uses the same string id as Lead.id (we seed leads
  // with their mock id above), so a direct FK is safe.
  const leadIdSet = new Set(LEADS.map((l) => l.id));
  for (const c of COMMS) {
    if (!leadIdSet.has(c.leadId)) continue;
    await prisma.commLog.create({
      data: {
        id: c.id,
        leadId: c.leadId,
        channel: c.channel,
        direction: c.direction,
        subject: c.subject,
        preview: c.preview,
        by: c.by,
        at: new Date(c.at),
      },
    });
  }

  console.log(`→ Seeding ${ACTIVITY.length} activity entries…`);
  const ACTIVITY_TYPE: Record<string, "Application" | "Lead" | "Interview" | "Email" | "Linkedin" | "Call" | "FollowUp"> = {
    application: "Application",
    lead: "Lead",
    interview: "Interview",
    email: "Email",
    linkedin: "Linkedin",
    call: "Call",
    follow_up: "FollowUp",
  };
  for (const a of ACTIVITY) {
    await prisma.activityLog.create({
      data: {
        id: a.id,
        type: ACTIVITY_TYPE[a.type],
        description: a.description,
        meta: a.meta,
        at: new Date(a.at),
        userName: a.user,
        userId: userByName.get(a.user),
      },
    });
  }

  console.log(`→ Seeding ${NOTIFICATIONS.length} notifications…`);
  const NOTIFICATION_TYPE: Record<string, "Interview" | "Lead" | "Goal" | "System" | "FollowUp"> = {
    interview: "Interview",
    lead: "Lead",
    goal: "Goal",
    system: "System",
    follow_up: "FollowUp",
  };
  // Mock notifications are broadcast (no targeted user) — seed them with
  // userId: null so every signed-in user can see them in dev.
  for (const n of NOTIFICATIONS) {
    await prisma.notification.create({
      data: {
        id: n.id,
        title: n.title,
        body: n.body,
        type: NOTIFICATION_TYPE[n.type],
        read: n.read,
        at: new Date(n.at),
      },
    });
  }

  console.log(`→ Seeding ${FILES.length} files…`);
  const FILE_TYPE: Record<string, "Resume" | "CoverLetter" | "Screenshot" | "OfferLetter" | "Note"> = {
    resume: "Resume",
    cover_letter: "CoverLetter",
    screenshot: "Screenshot",
    offer_letter: "OfferLetter",
    note: "Note",
  };
  for (const f of FILES) {
    await prisma.fileItem.create({
      data: {
        id: f.id,
        name: f.name,
        type: FILE_TYPE[f.type],
        size: f.size,
        uploadedAt: new Date(f.uploadedAt),
        profileId: f.profile ? profileByName.get(f.profile) : undefined,
        uploadedById: userByName.get(f.uploadedBy),
      },
    });
  }

  // Goals — upsert by mock id so re-running the seed is idempotent.
  for (const g of GOALS) {
    await prisma.goal.upsert({
      where: { id: g.id },
      update: {},
      create: {
        id: g.id,
        title: g.title,
        target: g.target,
        current: g.current,
        unit: g.unit,
        period: GOAL_PERIOD[g.period],
        owner: g.owner,
        dueDate: new Date(g.dueDate),
        status: GOAL_STATUS[g.status],
      },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    profiles: await prisma.profile.count(),
    applications: await prisma.application.count(),
    leads: await prisma.lead.count(),
    interviews: await prisma.interview.count(),
    comms: await prisma.commLog.count(),
    goals: await prisma.goal.count(),
    activity: await prisma.activityLog.count(),
    notifications: await prisma.notification.count(),
    files: await prisma.fileItem.count(),
  };
  console.log("✓ Seed complete:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
