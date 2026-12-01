import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Mail,
  Save,
  Smartphone,
} from 'lucide-react';
import { CASE_STAGES } from '../data/workflow';
import { SHEET_HEADERS } from '../services/googleSheets';
import { IntranetSettings, SheetConnection } from '../types/case';

interface StaffGuideViewProps {
  settings: IntranetSettings;
  sheetConnection: SheetConnection | null;
  onSaveSettings: (next: IntranetSettings) => void;
}

export const StaffGuideView: React.FC<StaffGuideViewProps> = ({
  settings,
  sheetConnection,
  onSaveSettings,
}) => {
  const [draft, setDraft] = useState<IntranetSettings>(settings);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Intranet Quick Links & Workspace Configuration */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Intranet Links &amp; Staff Operations Guide
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Central navigation links for Google Sites, Google Sheets, AppSheet mobile access, and shared inbox routing.
            </p>
          </div>
          {savedFeedback && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
              <CheckCircle2 className="h-4 w-4" />
              Settings saved
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={settings.googleSitesUrl || 'https://sites.google.com'}
            target="_blank"
            rel="noreferrer"
            className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 hover:border-teal-600 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Globe className="h-4 w-4 text-teal-700" />
                <span>Google Sites Intranet</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Open main clinic intranet portal
              </p>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
          </a>

          <a
            href={
              sheetConnection?.spreadsheetUrl ||
              'https://docs.google.com/spreadsheets'
            }
            target="_blank"
            rel="noreferrer"
            className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 hover:border-teal-600 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <FileSpreadsheet className="h-4 w-4 text-teal-700" />
                <span>Shared Google Sheet</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {sheetConnection
                  ? sheetConnection.spreadsheetTitle
                  : 'Open Google Sheets'}
              </p>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
          </a>

          <a
            href={settings.appSheetUrl || 'https://www.appsheet.com'}
            target="_blank"
            rel="noreferrer"
            className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 hover:border-teal-600 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Smartphone className="h-4 w-4 text-teal-700" />
                <span>AppSheet Mobile App</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Launch mobile companion view
              </p>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
          </a>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Mail className="h-4 w-4 text-teal-700" />
              <span>Vet Review Group</span>
            </div>
            <p className="mt-1 font-mono text-xs text-slate-700">
              {settings.vetsGroupEmail}
            </p>
          </div>
        </div>

        {/* Editable Intranet Configuration */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Vet Notification Group Email
            </label>
            <input
              type="email"
              required
              value={draft.vetsGroupEmail}
              onChange={(e) =>
                setDraft({ ...draft, vetsGroupEmail: e.target.value })
              }
              className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Google Sites Intranet URL
            </label>
            <input
              type="url"
              value={draft.googleSitesUrl}
              onChange={(e) =>
                setDraft({ ...draft, googleSitesUrl: e.target.value })
              }
              className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              AppSheet Mobile App URL
            </label>
            <input
              type="url"
              value={draft.appSheetUrl}
              onChange={(e) =>
                setDraft({ ...draft, appSheetUrl: e.target.value })
              }
              className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Intranet Links</span>
            </button>
          </div>
        </form>
      </section>

      {/* Short Staff Guide (Phase 1 & Phase 2 SOP) */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
          <BookOpen className="h-5 w-5 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Staff Quick-Start Guide
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              01. Daily Case Workflow &amp; Follow-Up Rules
            </h3>
            <ol className="space-y-2.5 text-xs leading-relaxed text-slate-700">
              <li>
                <span className="font-semibold text-slate-900">1. Start in Due Queue each morning:</span>{' '}
                Open the Board and switch to <span className="font-medium">Due Queue</span> or the <span className="font-medium">Workflow</span> tab to clear all cases marked <span className="font-medium text-red-700">Overdue</span> or <span className="font-medium text-amber-700">Due Today</span>.
              </li>
              <li>
                <span className="font-semibold text-slate-900">2. Next Follow-Up dates replace snooze:</span>{' '}
                Never leave an active case without a <span className="font-mono">Next Follow-Up</span> date. When chasing a clinic, advance the stage (<span className="font-medium">Follow-up 1</span> → <span className="font-medium">Follow-up 2</span>) and set the next follow-up date (+2d or +3d).
              </li>
              <li>
                <span className="font-semibold text-slate-900">3. Escalate at Follow-up 3:</span>{' '}
                If records remain unanswered after Follow-up 2, move the case to <span className="font-medium">Follow-up 3 (Escalation)</span> and telephone the referring clinic directly.
              </li>
              <li>
                <span className="font-semibold text-slate-900">4. ANA Case Path &amp; vets@ review:</span>{' '}
                Route anaesthesia risk patients to <span className="font-medium">ANA Case Path</span>. Once history is complete, move to <span className="font-medium">Vet / ANA Review</span> and send the notification email to <span className="font-mono">{settings.vetsGroupEmail}</span>.
              </li>
            </ol>

            <h3 className="pt-2 text-sm font-semibold text-slate-900">
              02. Shared Inbox Connection (Phase 2)
            </h3>
            <ol className="space-y-2 text-xs leading-relaxed text-slate-700">
              <li>
                <span className="font-semibold text-slate-900">Create from Email:</span>{' '}
                Select any new referral/history email in <span className="font-medium">Shared Inbox</span> and click <span className="font-medium">Create Case from Email</span> to log it with the thread attached.
              </li>
              <li>
                <span className="font-semibold text-slate-900">Link &amp; Mirror Status:</span>{' '}
                Attach follow-up replies to an existing Case ID and click <span className="font-medium">Apply VetOps Label</span> so Gmail displays the exact same stage as the shared board.
              </li>
            </ol>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              03. The 7 Stages &amp; Gmail Sync Labels
            </h3>
            <div className="overflow-hidden rounded-md border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-semibold">Stage</th>
                    <th className="px-3 py-2 font-semibold">Default Cadence</th>
                    <th className="px-3 py-2 font-semibold">Gmail Label</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {CASE_STAGES.map((stage) => (
                    <tr key={stage.id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {stage.order}. {stage.label}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                        {stage.defaultFollowUpDays !== null
                          ? `+${stage.defaultFollowUpDays} days`
                          : 'Cleared'}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {stage.gmailLabelName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs font-semibold text-slate-900">
                Google Sheet &amp; AppSheet Column Schema (16 Columns)
              </div>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-slate-600">
                {SHEET_HEADERS.join(' · ')}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
