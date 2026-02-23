
export enum UserRole {
  PATIENT = 'PATIENT',
  LOCAL_ADMIN = 'LOCAL_ADMIN',
  STATE_ADMIN = 'STATE_ADMIN',
  NATIONAL_ADMIN = 'NATIONAL_ADMIN'
}

export enum FeedbackCategory {
  MALTREATMENT = 'Maltreatment by Staff',
  ABSENTEEISM = 'Staff Absenteeism',
  WAIT_TIME = 'Excessive Wait Time',
  FACILITY_CONDITION = 'Facility Condition',
  EQUIPMENT_FAILURE = 'Equipment Failure',
  OTHER = 'Other'
}

export enum Sentiment {
  POSITIVE = 'POSITIVE',
  NEUTRAL = 'NEUTRAL',
  NEGATIVE = 'NEGATIVE',
  CRITICAL = 'CRITICAL'
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  location?: {
    state: string;
    lga: string;
  };
}

export interface FeedbackEvidence {
  type: 'image' | 'video';
  url: string;
  data?: string; // Base64 for analysis
}

export interface EscalationEntry {
  fromRole: UserRole;
  toRole: UserRole;
  timestamp: number;
  note?: string;
}

export interface GuiltyPersonnel {
  name: string;
  designation: string;
  sanctionType: 'Warning' | 'Suspension' | 'Termination' | 'Referral to Authorities' | 'MDCN Review';
  dateTagged: number;
}

export interface Feedback {
  id: string;
  patientId: string;
  patientName: string;
  patientEmail?: string;
  isAnonymous: boolean;
  contactInfo?: string;
  facilityName: string;
  state: string;
  lga: string;
  category: FeedbackCategory;
  rating: number;
  comment: string;
  timestamp: number;
  evidence?: FeedbackEvidence[];
  status: 'Pending' | 'Under Investigation' | 'Resolved' | 'Escalated' | 'Verdict Issued';
  investigationNotes?: string;
  finalVerdict?: 'Guilty' | 'Cleared' | 'Insufficient Evidence';
  guiltyPersonnel?: GuiltyPersonnel;
  escalationHistory?: EscalationEntry[];
  aiAnalysis?: {
    sentiment: Sentiment;
    summary: string;
    priority: 'Low' | 'Medium' | 'High' | 'Emergency';
    evidenceVerified?: boolean;
    suggestedAction?: string;
  };
}

export interface GeographyData {
  [state: string]: string[];
}
