import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, LogOut, Plus, X } from 'lucide-react';
import { CaseBoardView } from './components/CaseBoardView';
import { CaseDetailDrawer } from './components/CaseDetailDrawer';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { SharedInboxView } from './components/SharedInboxView';
import { StaffGuideView } from './components/StaffGuideView';
import { WorkflowFlowchartView } from './components/WorkflowFlowchartView';
import {
  addDaysIso,
  createInitialCases,
  DEFAULT_INTRANET_SETTINGS,
  getFollowUpStatus,
  getTodayIso,
  STAGE_MAP,
} from './data/workflow';
import {
  listInboxMessages,
  sendEmailNotification,
  syncThreadStageLabel,
} from './services/gmailApi';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  createCaseBoardSpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMeta,
  readCasesFromSheet,
  syncCasesToSheet,
} from './services/googleSheets';
import {
  CaseStage,
  ConfirmationRequest,
  GmailMessageSummary,
  IntranetSettings,
  SheetConnection,
  VetCase,
} from './types/case';

type AppTab = 'board' | 'inbox' | 'workflow' | 'guide';

const STORAGE_CASES_KEY = 'vetops_cases_v1';
const STORAGE_SETTINGS_KEY = 'vetops_settings_v1';
const STORAGE_SHEET_KEY = 'vetops_sheet_conn_v1';

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('board');

  // Google Auth State (access token stored strictly in memory in googleAuth.ts)
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  // Domain Data State
  const [cases, setCases] = useState<VetCase[]>(() =>
    loadStoredJson<VetCase[]>(STORAGE_CASES_KEY, createInitialCases())
  );
  const [settings, setSettings] = useState<IntranetSettings>(() =>
    loadStoredJson<IntranetSettings>(
      STORAGE_SETTINGS_KEY,
      DEFAULT_INTRANET_SETTINGS
    )
  );
  const [sheetConnection, setSheetConnection] =
    useState<SheetConnection | null>(() =>
      loadStoredJson<SheetConnection | null>(STORAGE_SHEET_KEY, null)
    );

  // Gmail State
  const [inboxMessages, setInboxMessages] = useState<GmailMessageSummary[]>([]);
  const [isLoadingInbox, setIsLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);

  // Busy & Modal States
  const [isSheetBusy, setIsSheetBusy] = useState(false);
  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    vetCase: VetCase | null;
    isNew: boolean;
  }>({ open: false, vetCase: null, isNew: false });
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(
    null
  );
  const [banner, setBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_CASES_KEY, JSON.stringify(cases));
  }, [cases]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    if (sheetConnection) {
      localStorage.setItem(STORAGE_SHEET_KEY, JSON.stringify(sheetConnection));
    } else {
      localStorage.removeItem(STORAGE_SHEET_KEY);
    }
  }, [sheetConnection]);

  const showNotice = useCallback(
    (tone: 'success' | 'error', message: string) => {
      setBanner({ tone, message });
    },
    []
  );

  const loadInbox = useCallback(
    async (query: string) => {
      const token = await getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      setIsLoadingInbox(true);
      setInboxError(null);
      try {
        const msgs = await listInboxMessages(token, query, 15);
        setInboxMessages(msgs);
        setSettings((prev) => ({ ...prev, sharedInboxQuery: query }));
      } catch (err: any) {
        setInboxError(err?.message || 'Unable to load Gmail messages.');
      } finally {
        setIsLoadingInbox(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setAuthUser(user);
        setNeedsAuth(false);
      },
      () => {
        setAuthUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setIsAuthLoading(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setAuthUser(res.user);
        setNeedsAuth(false);
        showNotice(
          'success',
          `Connected Google Workspace as ${res.user.email || 'staff user'}.`
        );
        if (activeTab === 'inbox') {
          await loadInbox(settings.sharedInboxQuery);
        }
      }
    } catch (err: any) {
      showNotice('error', err?.message || 'Google Sign-In did not complete.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setAuthUser(null);
    setNeedsAuth(true);
    setInboxMessages([]);
    showNotice('success', 'Signed out of Google Workspace.');
  };

  // Case CRUD
  const openCreateCaseModal = () => {
    const today = getTodayIso();
    const nextNumber =
      1041 +
      cases.reduce((max, c) => {
        const num = parseInt(c.id.replace(/\D/g, ''), 10);
        return Number.isFinite(num) && num >= max ? num - 1040 : max;
      }, cases.length);

    setDrawerState({
      open: true,
      isNew: true,
      vetCase: {
        id: `CASE-${nextNumber}`,
        patientName: '',
        species: '',
        ownerName: '',
        referringClinic: '',
        clinicEmail: '',
        stage: 'history_request',
        pathway: 'Standard',
        nextFollowUpDate: addDaysIso(today, 2),
        assignedVet: '',
        linkedEmailThreadId: '',
        linkedEmailSubject: '',
        notes: '',
        vetNotificationSentAt: '',
        createdAt: today,
        updatedAt: today,
      },
    });
  };

  const handleNotifyVetsRequest = (vetCase: VetCase) => {
    const stageDef = STAGE_MAP[vetCase.stage];
    setConfirmation({
      title: `Send Review Notification to ${settings.vetsGroupEmail}`,
      description: `Send an email notification via Gmail alerting the veterinary team that ${vetCase.id} (${vetCase.patientName}) is ready for review.`,
      details: [
        `Recipient: ${settings.vetsGroupEmail}`,
        `Subject: [VetOps Review] ${vetCase.id} — ${vetCase.patientName} (${vetCase.pathway} Pathway)`,
        `Stage: ${stageDef.label}`,
        `Referring Clinic: ${vetCase.referringClinic || 'N/A'}`,
      ],
      confirmLabel: 'Send Notification Email',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          setConfirmation(null);
          showNotice('error', 'Please sign in with Google to send Gmail notifications.');
          return;
        }
        try {
          const subject = `[VetOps Review] ${vetCase.id} — ${vetCase.patientName} (${vetCase.pathway} Pathway)`;
          const body = [
            `Case ${vetCase.id} requires veterinary / ANA review.`,
            '',
            `Patient: ${vetCase.patientName}${vetCase.species ? ` (${vetCase.species})` : ''}`,
            `Owner: ${vetCase.ownerName || 'N/A'}`,
            `Referring Clinic: ${vetCase.referringClinic || 'N/A'}`,
            `Current Stage: ${stageDef.label}`,
            `Pathway: ${vetCase.pathway}`,
            `Next Follow-Up Date: ${vetCase.nextFollowUpDate || 'Not set'}`,
            `Assigned Vet: ${vetCase.assignedVet || 'Unassigned'}`,
            '',
            `Notes:`,
            vetCase.notes || 'No notes provided.',
          ].join('\n');

          await sendEmailNotification(token, {
            to: settings.vetsGroupEmail,
            subject,
            body,
          });

          const today = getTodayIso();
          setCases((prev) =>
            prev.map((c) =>
              c.id === vetCase.id ? { ...c, vetNotificationSentAt: today } : c
            )
          );
          showNotice(
            'success',
            `Notification sent to ${settings.vetsGroupEmail} for ${vetCase.id}.`
          );
        } catch (err: any) {
          showNotice(
            'error',
            err?.message || 'Failed to send notification via Gmail.'
          );
        } finally {
          setConfirmation(null);
        }
      },
    });
  };

  const handleSaveCase = (saved: VetCase, triggerVetEmail: boolean) => {
    setCases((prev) => {
      const exists = prev.some((c) => c.id === saved.id);
      if (exists) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return [saved, ...prev];
    });
    setDrawerState({ open: false, vetCase: null, isNew: false });
    showNotice('success', `Saved ${saved.id} (${saved.patientName}).`);

    if (triggerVetEmail) {
      handleNotifyVetsRequest(saved);
    }
  };

  const handleDeleteCaseRequest = (caseId: string) => {
    const target = cases.find((c) => c.id === caseId);
    setConfirmation({
      title: `Delete ${caseId}?`,
      description: `Remove ${caseId}${target ? ` (${target.patientName})` : ''} from the local shared case board view.`,
      details: [
        'This removes the case from the board. If connected to a Google Sheet, sync the sheet afterward to reflect the removal.',
      ],
      confirmLabel: 'Delete Case',
      tone: 'warning',
      onConfirm: () => {
        setCases((prev) => prev.filter((c) => c.id !== caseId));
        setDrawerState({ open: false, vetCase: null, isNew: false });
        setConfirmation(null);
        showNotice('success', `Deleted ${caseId}.`);
      },
    });
  };

  const handleAdvanceStage = (vetCase: VetCase, nextStage: CaseStage) => {
    const def = STAGE_MAP[nextStage];
    const today = getTodayIso();
    const updated: VetCase = {
      ...vetCase,
      stage: nextStage,
      pathway: nextStage === 'ana_case_path' ? 'ANA' : vetCase.pathway,
      nextFollowUpDate:
        def.defaultFollowUpDays !== null
          ? addDaysIso(today, def.defaultFollowUpDays)
          : '',
      updatedAt: today,
    };

    setCases((prev) => prev.map((c) => (c.id === vetCase.id ? updated : c)));
    showNotice(
      'success',
      `Moved ${vetCase.id} (${vetCase.patientName}) to ${def.label}.`
    );

    if (nextStage === 'vet_ana_review') {
      handleNotifyVetsRequest(updated);
    }
  };

  // Google Sheets Actions (always gated by Confirmation Modal on writes)
  const handleCreateSheetRequest = (title: string) => {
    setConfirmation({
      title: 'Create New Shared Case Board Google Sheet',
      description:
        'This will create a new Google Spreadsheet in your Google Drive and populate it with all current cases and the 7-stage workflow reference.',
      details: [
        `Spreadsheet Title: ${title}`,
        `Tabs Created: "Case Board", "Workflow Reference"`,
        `Rows Written: ${cases.length} cases`,
      ],
      confirmLabel: 'Create Google Sheet',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          setConfirmation(null);
          return;
        }
        setIsSheetBusy(true);
        try {
          const meta = await createCaseBoardSpreadsheet(token, title, cases);
          setSheetConnection({
            ...meta,
            lastSyncedAt: getTodayIso(),
          });
          showNotice(
            'success',
            `Created Google Sheet "${meta.spreadsheetTitle}" with ${cases.length} cases.`
          );
        } catch (err: any) {
          showNotice(
            'error',
            err?.message || 'Failed to create Google Sheet.'
          );
        } finally {
          setIsSheetBusy(false);
          setConfirmation(null);
        }
      },
    });
  };

  const handleConnectExistingSheet = async (urlOrId: string) => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    const id = extractSpreadsheetId(urlOrId);
    setIsSheetBusy(true);
    try {
      const meta = await getSpreadsheetMeta(token, id);
      const sheetCases = await readCasesFromSheet(
        token,
        meta.spreadsheetId,
        meta.sheetTitle
      );
      setSheetConnection({
        ...meta,
        lastSyncedAt: getTodayIso(),
      });
      if (sheetCases.length > 0) {
        setCases(sheetCases);
        showNotice(
          'success',
          `Connected "${meta.spreadsheetTitle}" (${meta.sheetTitle}) and loaded ${sheetCases.length} cases.`
        );
      } else {
        showNotice(
          'success',
          `Connected empty sheet "${meta.spreadsheetTitle}" (${meta.sheetTitle}). Click "Sync to Sheet" to write your board.`
        );
      }
    } catch (err: any) {
      showNotice(
        'error',
        err?.message || 'Could not read that Google Sheet. Verify the URL/ID and permissions.'
      );
    } finally {
      setIsSheetBusy(false);
    }
  };

  const handlePullFromSheet = async () => {
    if (!sheetConnection) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setIsSheetBusy(true);
    try {
      const sheetCases = await readCasesFromSheet(
        token,
        sheetConnection.spreadsheetId,
        sheetConnection.sheetTitle
      );
      setCases(sheetCases);
      setSheetConnection({
        ...sheetConnection,
        lastSyncedAt: getTodayIso(),
      });
      showNotice(
        'success',
        `Pulled ${sheetCases.length} cases from "${sheetConnection.spreadsheetTitle}".`
      );
    } catch (err: any) {
      showNotice('error', err?.message || 'Failed to read Google Sheet.');
    } finally {
      setIsSheetBusy(false);
    }
  };

  const handlePushToSheetRequest = () => {
    if (!sheetConnection) return;
    setConfirmation({
      title: 'Sync Case Board to Google Sheet',
      description: `Overwrite the "${sheetConnection.sheetTitle}" tab in "${sheetConnection.spreadsheetTitle}" with the current ${cases.length} board cases.`,
      details: [
        `Spreadsheet: ${sheetConnection.spreadsheetTitle}`,
        `Tab: ${sheetConnection.sheetTitle}`,
        `Cases to write: ${cases.length}`,
      ],
      confirmLabel: 'Sync to Google Sheet',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          setConfirmation(null);
          return;
        }
        setIsSheetBusy(true);
        try {
          await syncCasesToSheet(
            token,
            sheetConnection.spreadsheetId,
            sheetConnection.sheetTitle,
            cases
          );
          setSheetConnection({
            ...sheetConnection,
            lastSyncedAt: getTodayIso(),
          });
          showNotice(
            'success',
            `Synced ${cases.length} cases to "${sheetConnection.spreadsheetTitle}".`
          );
        } catch (err: any) {
          showNotice(
            'error',
            err?.message || 'Failed to sync cases to Google Sheet.'
          );
        } finally {
          setIsSheetBusy(false);
          setConfirmation(null);
        }
      },
    });
  };

  // Phase 2: Gmail Shared Inbox Linking
  const handleCreateCaseFromEmail = (email: GmailMessageSummary) => {
    const today = getTodayIso();
    const nextNumber =
      1041 +
      cases.reduce((max, c) => {
        const num = parseInt(c.id.replace(/\D/g, ''), 10);
        return Number.isFinite(num) && num >= max ? num - 1040 : max;
      }, cases.length);

    const senderClinic = email.from.replace(/<[^>]+>/g, '').trim();

    setDrawerState({
      open: true,
      isNew: true,
      vetCase: {
        id: `CASE-${nextNumber}`,
        patientName: email.subject.slice(0, 48) || 'New Referral',
        species: '',
        ownerName: '',
        referringClinic: senderClinic,
        clinicEmail: email.fromEmail,
        stage: 'history_request',
        pathway: 'Standard',
        nextFollowUpDate: addDaysIso(today, 2),
        assignedVet: '',
        linkedEmailThreadId: email.threadId,
        linkedEmailSubject: email.subject,
        notes: `Created from email: "${email.subject}"\n\n${email.snippet}`,
        vetNotificationSentAt: '',
        createdAt: today,
        updatedAt: today,
      },
    });
  };

  const handleLinkEmailToCase = (
    email: GmailMessageSummary,
    caseId: string,
    newStage?: CaseStage
  ) => {
    const today = getTodayIso();
    let updatedTarget: VetCase | null = null;

    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        const stageToUse = newStage || c.stage;
        const def = STAGE_MAP[stageToUse];
        const nextDate =
          newStage && def.defaultFollowUpDays !== null
            ? addDaysIso(today, def.defaultFollowUpDays)
            : c.nextFollowUpDate;

        updatedTarget = {
          ...c,
          stage: stageToUse,
          nextFollowUpDate: nextDate,
          linkedEmailThreadId: email.threadId,
          linkedEmailSubject: email.subject,
          clinicEmail: c.clinicEmail || email.fromEmail,
          notes: `${c.notes ? c.notes + '\n\n' : ''}[${today}] Linked email "${email.subject}" from ${email.from}`,
          updatedAt: today,
        };
        return updatedTarget;
      })
    );

    if (updatedTarget) {
      showNotice(
        'success',
        `Linked thread to ${caseId} (${STAGE_MAP[(updatedTarget as VetCase).stage].label}).`
      );
    }
  };

  const handleSyncEmailLabelRequest = (
    emailOrNull: GmailMessageSummary | null,
    vetCase: VetCase
  ) => {
    const threadId = emailOrNull?.threadId || vetCase.linkedEmailThreadId;
    if (!threadId) return;
    const stageDef = STAGE_MAP[vetCase.stage];

    setConfirmation({
      title: 'Sync Case Status Label in Gmail',
      description: `Apply Gmail label "${stageDef.gmailLabelName}" to the linked email thread so your shared inbox reflects the board status.`,
      details: [
        `Case: ${vetCase.id} — ${vetCase.patientName}`,
        `Board Stage: ${stageDef.label}`,
        `Gmail Label: ${stageDef.gmailLabelName}`,
        `Email Thread ID: ${threadId}`,
      ],
      confirmLabel: 'Update Gmail Label',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          setConfirmation(null);
          return;
        }
        try {
          const applied = await syncThreadStageLabel(
            token,
            threadId,
            vetCase.stage
          );
          showNotice(
            'success',
            `Applied Gmail label "${applied}" to ${vetCase.id}.`
          );
        } catch (err: any) {
          showNotice(
            'error',
            err?.message || 'Failed to update Gmail thread label.'
          );
        } finally {
          setConfirmation(null);
        }
      },
    });
  };

  const handleSendDueDigestRequest = (dueCases: VetCase[]) => {
    if (dueCases.length === 0) return;
    setConfirmation({
      title: `Send Daily Due Reminders Digest`,
      description: `Send an email summary of ${dueCases.length} overdue and due-today cases to ${settings.vetsGroupEmail}.`,
      details: [
        `Recipient: ${settings.vetsGroupEmail}`,
        `Cases included: ${dueCases.map((c) => `${c.id} (${c.patientName})`).join(', ')}`,
      ],
      confirmLabel: 'Send Daily Digest',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          setConfirmation(null);
          showNotice(
            'error',
            'Sign in with Google first to send the daily reminder email.'
          );
          return;
        }
        try {
          const today = getTodayIso();
          const lines = dueCases.map((c) => {
            const st = getFollowUpStatus(c.nextFollowUpDate, c.stage);
            return `- ${c.id} | ${c.patientName} | ${STAGE_MAP[c.stage].label} | ${st.label} (${c.nextFollowUpDate}) | ${c.referringClinic || 'N/A'}`;
          });
          await sendEmailNotification(token, {
            to: settings.vetsGroupEmail,
            subject: `[VetOps Daily Reminders] ${dueCases.length} Due Cases — ${today}`,
            body: [
              `Daily Follow-Up Reminder Digest (${today})`,
              '',
              ...lines,
            ].join('\n'),
          });
          showNotice(
            'success',
            `Sent daily reminder digest (${dueCases.length} cases) to ${settings.vetsGroupEmail}.`
          );
        } catch (err: any) {
          showNotice(
            'error',
            err?.message || 'Failed to send daily digest via Gmail.'
          );
        } finally {
          setConfirmation(null);
        }
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: Single-row, 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Single text element Brand Wordmark */}
          <a
            href="#board"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('board');
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
          >
            VetOps Intranet
          </a>

          {/* Zone 2: 4 single-line text nav links */}
          <nav
            aria-label="Primary Intranet Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: 'board', label: 'Case Board' },
                { id: 'inbox', label: 'Shared Inbox' },
                { id: 'workflow', label: 'Workflow' },
                { id: 'guide', label: 'Staff Guide' },
              ] as Array<{ id: AppTab; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (
                    item.id === 'inbox' &&
                    !needsAuth &&
                    inboxMessages.length === 0
                  ) {
                    loadInbox(settings.sharedInboxQuery);
                  }
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'text-teal-800 underline decoration-teal-700 decoration-2 underline-offset-8'
                    : 'text-slate-600 hover:text-slate-900 hover:underline hover:underline-offset-8'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {needsAuth ? (
              <GoogleSignInButton
                onClick={handleGoogleSignIn}
                disabled={isAuthLoading}
              />
            ) : (
              <button
                type="button"
                onClick={openCreateCaseModal}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>New Case</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Strip (keeps sticky header compact) */}
        <div className="flex border-t border-slate-100 bg-white md:hidden">
          {(
            [
              { id: 'board', label: 'Board' },
              { id: 'inbox', label: 'Inbox' },
              { id: 'workflow', label: 'Workflow' },
              { id: 'guide', label: 'Guide' },
            ] as Array<{ id: AppTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (
                  item.id === 'inbox' &&
                  !needsAuth &&
                  inboxMessages.length === 0
                ) {
                  loadInbox(settings.sharedInboxQuery);
                }
              }}
              className={`min-h-11 flex-1 text-xs font-medium whitespace-nowrap ${
                activeTab === item.id
                  ? 'border-b-2 border-teal-700 text-teal-800'
                  : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 space-y-5">
        {/* Workspace Account & Feedback Bar */}
        {!needsAuth && authUser && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-900">
                Google Workspace Connected
              </span>
              <span aria-hidden="true">·</span>
              <span>{authUser.email}</span>
              {sheetConnection && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Sheet: {sheetConnection.spreadsheetTitle}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}

        {banner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
              banner.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-teal-200 bg-teal-50 text-teal-950'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.tone === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeTab === 'board' && (
          <CaseBoardView
            cases={cases}
            isGoogleAuthed={!needsAuth}
            isAuthLoading={isAuthLoading}
            sheetConnection={sheetConnection}
            isSheetBusy={isSheetBusy}
            vetsGroupEmail={settings.vetsGroupEmail}
            onGoogleSignIn={handleGoogleSignIn}
            onCreateNewCase={openCreateCaseModal}
            onSelectCase={(vetCase) =>
              setDrawerState({ open: true, vetCase, isNew: false })
            }
            onAdvanceStage={handleAdvanceStage}
            onNotifyVets={handleNotifyVetsRequest}
            onCreateSheet={handleCreateSheetRequest}
            onConnectSheet={handleConnectExistingSheet}
            onPullFromSheet={handlePullFromSheet}
            onPushToSheet={handlePushToSheetRequest}
          />
        )}

        {activeTab === 'inbox' && (
          <SharedInboxView
            isGoogleAuthed={!needsAuth}
            isAuthLoading={isAuthLoading}
            messages={inboxMessages}
            isLoadingMessages={isLoadingInbox}
            inboxError={inboxError}
            inboxQuery={settings.sharedInboxQuery}
            cases={cases}
            onGoogleSignIn={handleGoogleSignIn}
            onRefreshMessages={loadInbox}
            onCreateCaseFromEmail={handleCreateCaseFromEmail}
            onLinkEmailToCase={handleLinkEmailToCase}
            onSyncLabelToGmail={handleSyncEmailLabelRequest}
            onOpenCase={(vetCase) => {
              setActiveTab('board');
              setDrawerState({ open: true, vetCase, isNew: false });
            }}
          />
        )}

        {activeTab === 'workflow' && (
          <WorkflowFlowchartView
            cases={cases}
            vetsGroupEmail={settings.vetsGroupEmail}
            onSelectCase={(vetCase) =>
              setDrawerState({ open: true, vetCase, isNew: false })
            }
            onSendDueDigest={handleSendDueDigestRequest}
          />
        )}

        {activeTab === 'guide' && (
          <StaffGuideView
            settings={settings}
            sheetConnection={sheetConnection}
            onSaveSettings={(next) => setSettings(next)}
          />
        )}
      </main>

      <CaseDetailDrawer
        isOpen={drawerState.open}
        initialCase={drawerState.vetCase}
        isNew={drawerState.isNew}
        vetsGroupEmail={settings.vetsGroupEmail}
        isGoogleAuthed={!needsAuth}
        onClose={() =>
          setDrawerState({ open: false, vetCase: null, isNew: false })
        }
        onSave={handleSaveCase}
        onDelete={handleDeleteCaseRequest}
        onNotifyVets={handleNotifyVetsRequest}
        onSyncEmailLabel={(vetCase) =>
          handleSyncEmailLabelRequest(null, vetCase)
        }
      />

      <ConfirmActionModal
        request={confirmation}
        onCancel={() => setConfirmation(null)}
      />
    </div>
  );
}
