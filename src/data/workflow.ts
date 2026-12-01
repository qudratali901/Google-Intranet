import { CaseStage, IntranetSettings, StageDefinition, VetCase } from '../types/case';

export const CASE_STAGES: StageDefinition[] = [
  {
    id: 'history_request',
    order: 1,
    label: 'History Request',
    shortLabel: '1. History Req',
    description: 'Initial clinical history & records requested from referring clinic or owner.',
    defaultFollowUpDays: 2,
    gmailLabelName: 'VetOps/1-History-Request',
    allowedNextStages: ['follow_up_1', 'ana_case_path', 'vet_ana_review'],
  },
  {
    id: 'follow_up_1',
    order: 2,
    label: 'Follow-up 1',
    shortLabel: '2. Follow-up 1',
    description: 'First scheduled chase for missing history, imaging, or lab results.',
    defaultFollowUpDays: 2,
    gmailLabelName: 'VetOps/2-Follow-Up-1',
    allowedNextStages: ['follow_up_2', 'ana_case_path', 'vet_ana_review'],
  },
  {
    id: 'follow_up_2',
    order: 3,
    label: 'Follow-up 2',
    shortLabel: '3. Follow-up 2',
    description: 'Second chase sent; next follow-up date replaces snooze.',
    defaultFollowUpDays: 2,
    gmailLabelName: 'VetOps/3-Follow-Up-2',
    allowedNextStages: ['follow_up_3_escalation', 'ana_case_path', 'vet_ana_review'],
  },
  {
    id: 'follow_up_3_escalation',
    order: 4,
    label: 'Follow-up 3 (Escalation)',
    shortLabel: '4. Escalation',
    description: 'Third unanswered follow-up; escalated for phone call or senior intervention.',
    defaultFollowUpDays: 1,
    gmailLabelName: 'VetOps/4-Escalation',
    allowedNextStages: ['ana_case_path', 'vet_ana_review', 'case_ready'],
  },
  {
    id: 'ana_case_path',
    order: 5,
    label: 'ANA Case Path',
    shortLabel: '5. ANA Path',
    description: 'Specialised ANA / anaesthesia assessment pathway prior to final review.',
    defaultFollowUpDays: 1,
    gmailLabelName: 'VetOps/5-ANA-Path',
    allowedNextStages: ['vet_ana_review', 'case_ready'],
  },
  {
    id: 'vet_ana_review',
    order: 6,
    label: 'Vet / ANA Review',
    shortLabel: '6. Vet Review',
    description: 'History complete; requires clinician review and triggers vets@ notification.',
    defaultFollowUpDays: 1,
    gmailLabelName: 'VetOps/6-Vet-Review',
    allowedNextStages: ['case_ready', 'follow_up_2', 'ana_case_path'],
    requiresVetNotification: true,
  },
  {
    id: 'case_ready',
    order: 7,
    label: 'Case Ready',
    shortLabel: '7. Case Ready',
    description: 'Reviewed, cleared, and ready for appointment or procedure.',
    defaultFollowUpDays: null,
    gmailLabelName: 'VetOps/7-Case-Ready',
    allowedNextStages: ['vet_ana_review'],
  },
];

export const STAGE_MAP: Record<CaseStage, StageDefinition> = CASE_STAGES.reduce(
  (acc, stage) => {
    acc[stage.id] = stage;
    return acc;
  },
  {} as Record<CaseStage, StageDefinition>
);

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const date = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface FollowUpStatusInfo {
  state: 'overdue' | 'due_today' | 'upcoming' | 'none';
  label: string;
  diffDays: number | null;
}

export function getFollowUpStatus(nextFollowUpDate: string, stage: CaseStage): FollowUpStatusInfo {
  if (stage === 'case_ready' || !nextFollowUpDate) {
    return {
      state: 'none',
      label: stage === 'case_ready' ? 'Cleared' : 'No date set',
      diffDays: null,
    };
  }
  const todayStr = getTodayIso();
  const today = new Date(`${todayStr}T00:00:00`);
  const target = new Date(`${nextFollowUpDate}T00:00:00`);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      state: 'overdue',
      label: `Overdue ${Math.abs(diffDays)}d`,
      diffDays,
    };
  }
  if (diffDays === 0) {
    return {
      state: 'due_today',
      label: 'Due Today',
      diffDays: 0,
    };
  }
  if (diffDays === 1) {
    return {
      state: 'upcoming',
      label: 'Tomorrow',
      diffDays: 1,
    };
  }
  return {
    state: 'upcoming',
    label: `In ${diffDays}d`,
    diffDays,
  };
}

export const DEFAULT_INTRANET_SETTINGS: IntranetSettings = {
  vetsGroupEmail: 'vets@clinic.com',
  googleSitesUrl: 'https://sites.google.com',
  appSheetUrl: 'https://www.appsheet.com',
  sharedInboxQuery: 'in:inbox',
};

export function createInitialCases(): VetCase[] {
  const today = getTodayIso();
  return [
    {
      id: 'CASE-1041',
      patientName: 'Barnaby',
      species: 'Canine (Golden Retriever)',
      ownerName: 'Claire Henderson',
      referringClinic: 'Harbourside Vet Hospital',
      clinicEmail: 'records@harboursidevet.com.au',
      stage: 'history_request',
      pathway: 'Standard',
      nextFollowUpDate: addDaysIso(today, 0),
      assignedVet: 'Dr. Sarah Chen',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'Requested full surgical history and recent CBC/biochemistry panel.',
      vetNotificationSentAt: '',
      createdAt: addDaysIso(today, -2),
      updatedAt: today,
    },
    {
      id: 'CASE-1042',
      patientName: 'Miso',
      species: 'Feline (Domestic Shorthair)',
      ownerName: 'Liam Patel',
      referringClinic: 'Bayside Animal Clinic',
      clinicEmail: 'admin@baysideanimal.com.au',
      stage: 'follow_up_1',
      pathway: 'Standard',
      nextFollowUpDate: addDaysIso(today, 1),
      assignedVet: 'Dr. Marcus Reid',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'Follow-up 1 sent via shared inbox; awaiting thoracic radiographs.',
      vetNotificationSentAt: '',
      createdAt: addDaysIso(today, -4),
      updatedAt: addDaysIso(today, -1),
    },
    {
      id: 'CASE-1043',
      patientName: 'Cooper',
      species: 'Canine (Kelpie Cross)',
      ownerName: 'Hannah Brooks',
      referringClinic: 'North Shore Veterinary',
      clinicEmail: 'referrals@northshorevet.com.au',
      stage: 'follow_up_2',
      pathway: 'Standard',
      nextFollowUpDate: addDaysIso(today, -1),
      assignedVet: 'Dr. Sarah Chen',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'Follow-up 2 overdue by 1 day. Clinic reception confirmed records are with attending vet.',
      vetNotificationSentAt: '',
      createdAt: addDaysIso(today, -7),
      updatedAt: addDaysIso(today, -2),
    },
    {
      id: 'CASE-1044',
      patientName: 'Olive',
      species: 'Canine (French Bulldog)',
      ownerName: 'David Nguyen',
      referringClinic: 'Inner West Vets',
      clinicEmail: 'desk@innerwestvets.com.au',
      stage: 'follow_up_3_escalation',
      pathway: 'ANA',
      nextFollowUpDate: addDaysIso(today, -2),
      assignedVet: 'Dr. Priya Nair',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'Follow-up 3 escalation: 3rd email unanswered. Phone escalation scheduled and flagged for ANA risk assessment.',
      vetNotificationSentAt: '',
      createdAt: addDaysIso(today, -10),
      updatedAt: addDaysIso(today, -2),
    },
    {
      id: 'CASE-1045',
      patientName: 'Winston',
      species: 'Canine (Cavalier King Charles)',
      ownerName: 'Eleanor Walsh',
      referringClinic: 'Eastern Suburbs Specialist',
      clinicEmail: 'clinic@essvet.com.au',
      stage: 'ana_case_path',
      pathway: 'ANA',
      nextFollowUpDate: addDaysIso(today, 0),
      assignedVet: 'Dr. Priya Nair',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'Routed to ANA Case Path due to Grade III murmur; echo report attached for anaesthesia protocol.',
      vetNotificationSentAt: '',
      createdAt: addDaysIso(today, -5),
      updatedAt: today,
    },
    {
      id: 'CASE-1046',
      patientName: 'Pepper',
      species: 'Feline (Ragdoll)',
      ownerName: 'Tom Gallagher',
      referringClinic: 'City Central Vet',
      clinicEmail: 'care@citycentralvet.com.au',
      stage: 'vet_ana_review',
      pathway: 'ANA',
      nextFollowUpDate: addDaysIso(today, 0),
      assignedVet: 'Dr. Marcus Reid',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'All lab panels and imaging received. Ready for vets@ clinical & ANA sign-off.',
      vetNotificationSentAt: addDaysIso(today, -1),
      createdAt: addDaysIso(today, -6),
      updatedAt: today,
    },
    {
      id: 'CASE-1047',
      patientName: 'Atlas',
      species: 'Canine (Border Collie)',
      ownerName: 'Sophie Martin',
      referringClinic: 'Parklands Veterinary',
      clinicEmail: 'hello@parklandsvet.com.au',
      stage: 'case_ready',
      pathway: 'Standard',
      nextFollowUpDate: '',
      assignedVet: 'Dr. Sarah Chen',
      linkedEmailThreadId: '',
      linkedEmailSubject: '',
      notes: 'History verified and cleared by Dr. Chen. Ready for Thursday consult.',
      vetNotificationSentAt: addDaysIso(today, -2),
      createdAt: addDaysIso(today, -9),
      updatedAt: addDaysIso(today, -1),
    },
  ];
}
