import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Tag,
} from 'lucide-react';
import { CASE_STAGES, STAGE_MAP } from '../data/workflow';
import { CaseStage, GmailMessageSummary, VetCase } from '../types/case';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SharedInboxViewProps {
  isGoogleAuthed: boolean;
  isAuthLoading: boolean;
  messages: GmailMessageSummary[];
  isLoadingMessages: boolean;
  inboxError: string | null;
  inboxQuery: string;
  cases: VetCase[];
  onGoogleSignIn: () => void;
  onRefreshMessages: (query: string) => void;
  onCreateCaseFromEmail: (email: GmailMessageSummary) => void;
  onLinkEmailToCase: (
    email: GmailMessageSummary,
    caseId: string,
    newStage?: CaseStage
  ) => void;
  onSyncLabelToGmail: (email: GmailMessageSummary, vetCase: VetCase) => void;
  onOpenCase: (vetCase: VetCase) => void;
}

export const SharedInboxView: React.FC<SharedInboxViewProps> = ({
  isGoogleAuthed,
  isAuthLoading,
  messages,
  isLoadingMessages,
  inboxError,
  inboxQuery,
  cases,
  onGoogleSignIn,
  onRefreshMessages,
  onCreateCaseFromEmail,
  onLinkEmailToCase,
  onSyncLabelToGmail,
  onOpenCase,
}) => {
  const [queryInput, setQueryInput] = useState(inboxQuery);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [linkCaseId, setLinkCaseId] = useState<string>(cases[0]?.id || '');
  const [linkStageOverride, setLinkStageOverride] = useState<'' | CaseStage>('');

  const selectedEmail =
    messages.find((m) => m.id === selectedEmailId) || messages[0] || null;

  const findLinkedCase = (threadId: string) =>
    cases.find((c) => c.linkedEmailThreadId === threadId) || null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRefreshMessages(queryInput.trim() || 'in:inbox');
  };

  if (!isGoogleAuthed) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 sm:p-10">
        <div className="mx-auto max-w-xl space-y-4">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-700">
            <Mail className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">
            Phase 2: Shared Inbox Connection (Gmail)
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Connect your Google Workspace Gmail account to read incoming clinic emails, create new cases directly from emails, link email threads to existing board cases, and sync 7-stage status labels so your inbox and board match.
          </p>
          <div className="pt-2">
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              disabled={isAuthLoading}
            />
          </div>
        </div>
      </div>
    );
  }

  const linkedCaseForSelected = selectedEmail
    ? findLinkedCase(selectedEmail.threadId)
    : null;

  return (
    <div className="space-y-5">
      {/* Header & Gmail Query Bar */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Shared Inbox Connection
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Create cases from incoming clinic emails or link threads to existing board records so Gmail and the 7-stage board display identical status.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Gmail query (e.g. in:inbox, history)"
                className="min-h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isLoadingMessages}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingMessages ? 'animate-spin' : ''}`}
              />
              <span>Load Inbox</span>
            </button>
          </form>
        </div>

        {inboxError && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {inboxError}
          </div>
        )}
      </section>

      {/* Master-Detail Inbox + Case Linker */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Email List */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 tabular-nums">
            Messages ({messages.length})
          </div>

          {isLoadingMessages ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-16 animate-pulse rounded-md border border-slate-100 bg-slate-100"
                />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No messages matched "{queryInput}". Try <span className="font-mono">in:inbox</span> or refresh.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 max-h-[640px] overflow-y-auto">
              {messages.map((msg) => {
                const linked = findLinkedCase(msg.threadId);
                const isSelected = selectedEmail?.id === msg.id;

                return (
                  <li key={msg.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedEmailId(msg.id)}
                      className={`w-full px-4 py-3.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-teal-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate font-medium text-slate-800">
                          {msg.from}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums">
                          {msg.date ? msg.date.slice(0, 16) : ''}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs font-semibold text-slate-900">
                        {msg.subject}
                      </div>
                      <div className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {msg.snippet}
                      </div>
                      <div className="mt-2 text-[11px] tabular-nums">
                        {linked ? (
                          <span className="font-medium text-teal-800">
                            Linked: {linked.id} · {STAGE_MAP[linked.stage].label}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            Unlinked email thread
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Email Inspector & Board Sync Controls */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          {!selectedEmail ? (
            <div className="flex min-h-72 items-center justify-center text-xs text-slate-500">
              Select an email message to view details and link it to the Case Board.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-200 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono">Thread {selectedEmail.threadId}</span>
                  <span>{selectedEmail.date}</span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                  {selectedEmail.subject}
                </h2>
                <div className="mt-1 text-xs text-slate-600">
                  From: <span className="font-medium text-slate-900">{selectedEmail.from}</span>
                </div>
              </div>

              {/* Linked Status Panel */}
              {linkedCaseForSelected ? (
                <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
                      <Check className="h-4 w-4 text-teal-700" />
                      <span>
                        Synced with {linkedCaseForSelected.id} ({linkedCaseForSelected.patientName})
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-800">
                      Board Status: {STAGE_MAP[linkedCaseForSelected.stage].label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenCase(linkedCaseForSelected)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Case on Board</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSyncLabelToGmail(selectedEmail, linkedCaseForSelected)
                      }
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                    >
                      <Tag className="h-3.5 w-3.5" />
                      <span>
                        Apply "{STAGE_MAP[linkedCaseForSelected.stage].gmailLabelName}" Label
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div className="flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900">
                        Create New Case from Email
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        Starts a new History Request case pre-filled from sender and subject, linked to this thread.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCreateCaseFromEmail(selectedEmail)}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Create Case from Email</span>
                    </button>
                  </div>

                  <div className="flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900">
                        Link to Existing Board Case
                      </h3>
                      <div className="mt-2 space-y-2">
                        <select
                          value={linkCaseId}
                          onChange={(e) => setLinkCaseId(e.target.value)}
                          aria-label="Select existing case"
                          className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                        >
                          {cases.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.id} — {c.patientName} ({STAGE_MAP[c.stage].shortLabel})
                            </option>
                          ))}
                        </select>
                        <select
                          value={linkStageOverride}
                          onChange={(e) =>
                            setLinkStageOverride(e.target.value as '' | CaseStage)
                          }
                          aria-label="Optional stage update"
                          className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
                        >
                          <option value="">Keep current case stage</option>
                          {CASE_STAGES.map((s) => (
                            <option key={s.id} value={s.id}>
                              Update stage to: {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!linkCaseId}
                      onClick={() =>
                        onLinkEmailToCase(
                          selectedEmail,
                          linkCaseId,
                          linkStageOverride || undefined
                        )
                      }
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Link Email &amp; Update Board</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Message Body Preview */}
              <div className="rounded-md border border-slate-200 bg-white p-4">
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  Message Preview
                </div>
                <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
                  {selectedEmail.bodyText || selectedEmail.snippet}
                </pre>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
