import React, { useEffect, useState } from 'react';
import { ArrowRight, Calendar, Mail, Send, Trash2, X } from 'lucide-react';
import {
  addDaysIso,
  CASE_STAGES,
  getFollowUpStatus,
  getTodayIso,
  STAGE_MAP,
} from '../data/workflow';
import { CasePathway, CaseStage, VetCase } from '../types/case';

interface CaseDetailDrawerProps {
  isOpen: boolean;
  initialCase: VetCase | null;
  isNew: boolean;
  vetsGroupEmail: string;
  isGoogleAuthed: boolean;
  onClose: () => void;
  onSave: (saved: VetCase, triggerVetEmail: boolean) => void;
  onDelete: (caseId: string) => void;
  onNotifyVets: (vetCase: VetCase) => void;
  onSyncEmailLabel?: (vetCase: VetCase) => void;
}

export const CaseDetailDrawer: React.FC<CaseDetailDrawerProps> = ({
  isOpen,
  initialCase,
  isNew,
  vetsGroupEmail,
  isGoogleAuthed,
  onClose,
  onSave,
  onDelete,
  onNotifyVets,
  onSyncEmailLabel,
}) => {
  const [draft, setDraft] = useState<VetCase | null>(null);
  const [notifyOnSave, setNotifyOnSave] = useState(false);

  useEffect(() => {
    if (initialCase) {
      setDraft({ ...initialCase });
      setNotifyOnSave(false);
    } else {
      setDraft(null);
    }
  }, [initialCase]);

  if (!isOpen || !draft) return null;

  const currentStageDef = STAGE_MAP[draft.stage];
  const followUpStatus = getFollowUpStatus(draft.nextFollowUpDate, draft.stage);

  const handleStageSelect = (nextStage: CaseStage) => {
    const def = STAGE_MAP[nextStage];
    const today = getTodayIso();
    const suggestedDate =
      def.defaultFollowUpDays !== null
        ? addDaysIso(today, def.defaultFollowUpDays)
        : '';

    const updatedPathway: CasePathway =
      nextStage === 'ana_case_path' ? 'ANA' : draft.pathway;

    setDraft({
      ...draft,
      stage: nextStage,
      pathway: updatedPathway,
      nextFollowUpDate: suggestedDate,
      updatedAt: today,
    });

    if (nextStage === 'vet_ana_review') {
      setNotifyOnSave(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.patientName.trim()) return;
    onSave(
      {
        ...draft,
        updatedAt: getTodayIso(),
      },
      notifyOnSave
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                {draft.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentStageDef.label}</span>
              <span aria-hidden="true">·</span>
              <span>{draft.pathway} Pathway</span>
            </div>
            <h2
              id="case-drawer-title"
              className="mt-1 truncate text-lg font-semibold text-slate-900"
            >
              {isNew ? 'New Veterinary Case' : draft.patientName || 'Edit Case'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close case details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
            {/* Flowchart Guided Stage Progression */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Workflow Stage
                </h3>
                <span className="text-xs text-slate-500">
                  {currentStageDef.description}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CASE_STAGES.map((stage) => {
                  const isCurrent = draft.stage === stage.id;
                  const isRecommendedNext =
                    currentStageDef.allowedNextStages.includes(stage.id);
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => handleStageSelect(stage.id)}
                      className={`flex min-h-10 items-center justify-between rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        isCurrent
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : isRecommendedNext
                          ? 'border-teal-300 bg-teal-50/70 text-teal-900 hover:bg-teal-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{stage.shortLabel}</span>
                      {isRecommendedNext && !isCurrent && (
                        <ArrowRight className="ml-1 h-3.5 w-3.5 shrink-0 text-teal-700" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Next Follow-up Date (Replaces Snooze) */}
            <section className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-600" />
                  <label
                    htmlFor="next-followup-input"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Next Follow-Up Date
                  </label>
                </div>
                <span
                  className={`text-xs font-medium tabular-nums ${
                    followUpStatus.state === 'overdue'
                      ? 'text-red-700'
                      : followUpStatus.state === 'due_today'
                      ? 'text-amber-700'
                      : 'text-slate-600'
                  }`}
                >
                  {followUpStatus.label} · Replaces snooze for daily reminders
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="next-followup-input"
                  type="date"
                  value={draft.nextFollowUpDate}
                  disabled={draft.stage === 'case_ready'}
                  onChange={(e) =>
                    setDraft({ ...draft, nextFollowUpDate: e.target.value })
                  }
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                />
                {draft.stage !== 'case_ready' && (
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 7].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            nextFollowUpDate: addDaysIso(getTodayIso(), days),
                          })
                        }
                        className="min-h-10 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 tabular-nums"
                      >
                        +{days}d
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Patient & Referring Clinic */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Patient Name
                </label>
                <input
                  type="text"
                  required
                  value={draft.patientName}
                  onChange={(e) =>
                    setDraft({ ...draft, patientName: e.target.value })
                  }
                  placeholder="e.g., Barnaby"
                  className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Species / Breed
                </label>
                <input
                  type="text"
                  value={draft.species}
                  onChange={(e) =>
                    setDraft({ ...draft, species: e.target.value })
                  }
                  placeholder="e.g., Canine (Golden Retriever)"
                  className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Owner Name
                </label>
                <input
                  type="text"
                  value={draft.ownerName}
                  onChange={(e) =>
                    setDraft({ ...draft, ownerName: e.target.value })
                  }
                  placeholder="e.g., Claire Henderson"
                  className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Case Pathway
                </label>
                <div className="flex gap-2">
                  {(['Standard', 'ANA'] as CasePathway[]).map((pw) => (
                    <button
                      key={pw}
                      type="button"
                      onClick={() => setDraft({ ...draft, pathway: pw })}
                      className={`min-h-10 flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        draft.pathway === pw
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pw === 'ANA' ? 'ANA Case Path' : 'Standard'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Referring Clinic
                </label>
                <input
                  type="text"
                  value={draft.referringClinic}
                  onChange={(e) =>
                    setDraft({ ...draft, referringClinic: e.target.value })
                  }
                  placeholder="e.g., Harbourside Vet Hospital"
                  className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Clinic / Contact Email
                </label>
                <input
                  type="email"
                  value={draft.clinicEmail}
                  onChange={(e) =>
                    setDraft({ ...draft, clinicEmail: e.target.value })
                  }
                  placeholder="records@clinic.com.au"
                  className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Assigned Vet / Clinician
                </label>
                <input
                  type="text"
                  value={draft.assignedVet}
                  onChange={(e) =>
                    setDraft({ ...draft, assignedVet: e.target.value })
                  }
                  placeholder="e.g., Dr. Sarah Chen"
                  className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </section>

            {/* Case Notes */}
            <section>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Clinical History &amp; Follow-Up Notes
              </label>
              <textarea
                rows={4}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="Record history request details, missing lab work, or escalation notes..."
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </section>

            {/* Phase 2 Linked Email & vets@ Notification */}
            <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-slate-600" />
                  <span className="text-sm font-semibold text-slate-900">
                    Inbox Link &amp; Vet Notifications
                  </span>
                </div>
                {draft.vetNotificationSentAt && (
                  <span className="text-xs text-slate-500 tabular-nums">
                    Last notified {draft.vetNotificationSentAt}
                  </span>
                )}
              </div>

              {draft.linkedEmailThreadId ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-slate-900">
                      {draft.linkedEmailSubject || 'Linked Email Thread'}
                    </div>
                    <div className="mt-0.5 font-mono text-slate-500">
                      Thread {draft.linkedEmailThreadId}
                    </div>
                  </div>
                  {isGoogleAuthed && onSyncEmailLabel && (
                    <button
                      type="button"
                      onClick={() => onSyncEmailLabel(draft)}
                      className="min-h-9 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      Sync Gmail Label
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No email thread linked yet. Link an incoming email from the Shared Inbox tab to keep inbox and board statuses aligned.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={notifyOnSave}
                    onChange={(e) => setNotifyOnSave(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  <span>
                    Prompt to notify <span className="font-mono">{vetsGroupEmail}</span> when saving
                  </span>
                </label>

                {!isNew && (
                  <button
                    type="button"
                    onClick={() => onNotifyVets(draft)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5 text-teal-700" />
                    <span>Notify {vetsGroupEmail}</span>
                  </button>
                )}
              </div>
            </section>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            {!isNew ? (
              <button
                type="button"
                onClick={() => onDelete(draft.id)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Case</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-md bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                {isNew ? 'Create Case' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
