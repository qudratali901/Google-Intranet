export type CaseStage =
  | 'history_request'
  | 'follow_up_1'
  | 'follow_up_2'
  | 'follow_up_3_escalation'
  | 'ana_case_path'
  | 'vet_ana_review'
  | 'case_ready';

export type CasePathway = 'Standard' | 'ANA';

export interface StageDefinition {
  id: CaseStage;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
  defaultFollowUpDays: number | null;
  gmailLabelName: string;
  allowedNextStages: CaseStage[];
  requiresVetNotification?: boolean;
}

export interface VetCase {
  id: string;
  patientName: string;
  species: string;
  ownerName: string;
  referringClinic: string;
  clinicEmail: string;
  stage: CaseStage;
  pathway: CasePathway;
  nextFollowUpDate: string; // YYYY-MM-DD or '' when Case Ready
  assignedVet: string;
  linkedEmailThreadId: string;
  linkedEmailSubject: string;
  notes: string;
  vetNotificationSentAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  fromEmail: string;
  date: string;
  snippet: string;
  bodyText: string;
  labelIds: string[];
}

export interface SheetConnection {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  lastSyncedAt: string;
}

export interface IntranetSettings {
  vetsGroupEmail: string;
  googleSitesUrl: string;
  appSheetUrl: string;
  sharedInboxQuery: string;
}

export interface ConfirmationRequest {
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  tone?: 'primary' | 'warning';
  onConfirm: () => Promise<void> | void;
}
