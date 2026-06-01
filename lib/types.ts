export type Role = "super_admin" | "admin" | "bd" | "developer";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarColor?: string;
  team?: string;
}

export interface Profile {
  id: string;
  name: string;
  nationality: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  portfolioUrl: string;
  skills: string[];
  experienceYears: number;
  availability: "Available" | "Limited" | "Booked";
  hourlyRate: number;
  timezone: string;
  status: "Active" | "Inactive";
  totalApplications: number;
  totalLeads: number;
  totalInterviews: number;
  responseRate: number;
  conversionRate: number;
  notes?: string;
}

export type ApplicationStatus =
  | "Applied"
  | "Viewed"
  | "Recruiter Responded"
  | "Screening Scheduled"
  | "Interview Scheduled"
  | "Rejected"
  | "Offer Received"
  | "Closed"
  | "Ghosted";

export interface Application {
  id: string;
  company: string;
  jobTitle: string;
  portal: string;
  jobUrl: string;
  profileId: string;
  profileName: string;
  appliedBy: string;
  appliedAt: string;
  location: string;
  workMode: "Remote" | "Hybrid" | "Onsite";
  salary: string;
  techStack: string[];
  status: ApplicationStatus;
  notes?: string;
}

export type LeadStage =
  | "New Lead"
  | "Contacted"
  | "Screening"
  | "Technical Interview"
  | "Client Interview"
  | "Final Round"
  | "Offer"
  | "Won"
  | "Lost";

export interface Lead {
  id: string;
  company: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  profileId: string;
  profileName: string;
  assignedDev?: string;
  stage: LeadStage;
  priority: "Low" | "Medium" | "High";
  estimatedValue: number;
  tags: string[];
  lastActivity: string;
  notes?: string;
  nextFollowUp?: string;
}

export type InterviewType = "Screening" | "Technical" | "Client" | "Final";
export type InterviewStatus = "Scheduled" | "Completed" | "Cancelled";
export type MeetingProvider = "google-meet" | "zoom" | "none";
export type AttendeeResponse = "accepted" | "declined" | "tentative" | "pending";

export interface EventAttendee {
  email: string;
  name?: string;
  response?: AttendeeResponse;
}

export interface Interview {
  id: string;
  title: string;
  company: string;
  profileName: string;
  developer: string;
  /** UTC ISO-8601 instant — always normalize to UTC for storage */
  start: string;
  /** UTC ISO-8601 instant */
  end: string;
  meetingLink: string;
  type: InterviewType;
  round: number;
  /** IANA timezone the organizer scheduled in (e.g. "America/New_York") */
  timezone: string;
  status: InterviewStatus;
  notes?: string;
  feedback?: string;
  provider?: MeetingProvider;
  attendees?: EventAttendee[];
  /** Google Calendar event id, if synced */
  externalId?: string;
  /** ETag returned by the external provider for optimistic concurrency */
  externalEtag?: string;
  /** ISO instant of last successful two-way sync */
  lastSyncedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Goal {
  id: string;
  title: string;
  target: number;
  current: number;
  unit: string;
  period: "Daily" | "Weekly" | "Monthly";
  owner: string;
  dueDate: string;
  status: "On Track" | "At Risk" | "Behind" | "Completed";
}

export interface ActivityLog {
  id: string;
  user: string;
  type: "application" | "lead" | "interview" | "email" | "linkedin" | "call" | "follow_up";
  description: string;
  meta?: string;
  at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: "interview" | "lead" | "goal" | "system" | "follow_up";
  read: boolean;
  at: string;
}

export interface CommLog {
  id: string;
  leadId: string;
  channel: "Email" | "LinkedIn" | "Call" | "WhatsApp" | "SMS";
  direction: "outbound" | "inbound";
  subject?: string;
  preview: string;
  at: string;
  by: string;
}

export interface FileItem {
  id: string;
  name: string;
  type: "resume" | "cover_letter" | "screenshot" | "offer_letter" | "note";
  profile?: string;
  size: string;
  uploadedBy: string;
  uploadedAt: string;
}
