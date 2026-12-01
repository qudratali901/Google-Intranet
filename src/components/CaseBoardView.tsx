import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  UploadCloud,
} from 'lucide-react';
import {
  CASE_STAGES,
  getFollowUpStatus,
  STAGE_MAP,
} from '../data/workflow';
import {
  CasePathway,
  CaseStage,
  SheetConnection,
  VetCase,
} from '../types/case';
import { GoogleSignInButton } from './GoogleSignInButton';

type BoardLayoutMode = 'kanban' | 'sheet' | 'due';

interface CaseBoardViewProps {
  cases: VetCase[];
  isGoogleAuthed: boolean;
  isAuthLoading: boolean;
  sheetConnection: SheetConnection | null;
  isSheetBusy: boolean;
  vetsGroupEmail: string;
  onGoogleSignIn: () => void;
  onCreateNewCase: () => void;
  onSelectCase: (vetCase: VetCase) => void;
  onAdvanceStage: (vetCase: VetCase, nextStage: CaseStage) => void;
  onNotifyVets: (vetCase: VetCase) => void;
  onCreateSheet: (title: string) => void;
  onConnectSheet: (urlOrId: string) => void;
  onPullFromSheet: () => void;
  onPushToSheet: () => void;
}

export const CaseBoardView: React.FC<CaseBoardViewProps> = ({
  cases,
  isGoogleAuthed,
  isAuthLoading,
  sheetConnection,
  isSheetBusy,
  vetsGroupEmail,
  onGoogleSignIn,
  onCreateNewCase,
  onSelectCase,
  onAdvanceStage,
  onNotifyVets,
  onCreateSheet,
  onConnectSheet,
  onPullFromSheet,
  onPushToSheet,
}) => {
  const [layoutMode, setLayoutMode] = useState<BoardLayoutMode>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [pathwayFilter, setPathwayFilter] = useState<'ALL' | CasePathway>('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | CaseStage>('ALL');
  const [sheetInput, setSheetInput] = useState('');
  const [showSheetPanel, setShowSheetPanel] = useState(false);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (pathwayFilter !== 'ALL' && c.pathway !== pathwayFilter) return false;
      if (stageFilter !== 'ALL' && c.stage !== stageFilter) return false;
      if (layoutMode === 'due') {
        const status = getFollowUpStatus(c.nextFollowUpDate, c.stage);
        if (status.state !== 'overdue' && status.state !== 'due_today') {
          return false;
        }
      }
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.patientName.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.referringClinic.toLowerCase().includes(q) ||
        c.assignedVet.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    });
  }, [cases, pathwayFilter, stageFilter, layoutMode, searchQuery]);

  const summaryStats = useMemo(() => {
    let overdue = 0;
    let dueToday = 0;
    let escalated = 0;
    let vetReview = 0;
    for (const c of cases) {
      const f = getFollowUpStatus(c.nextFollowUpDate, c.stage);
      if (f.state === 'overdue') overdue++;
      if (f.state === 'due_today') dueToday++;
      if (c.stage === 'follow_up_3_escalation') escalated++;
      if (c.stage === 'vet_ana_review') vetReview++;
    }
    return { overdue, dueToday, escalated, vetReview };
  }, [cases]);

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetInput.trim()) return;
    onConnectSheet(sheetInput.trim());
    setSheetInput('');
  };

  return (
    <div className="space-y-6">
      {/* Compact Operations Summary Bar + Google Sheet Integration */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              7-Stage Shared Case Board
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span>{cases.length} total cases</span>
              <span aria-hidden="true">·</span>
              <span className={summaryStats.overdue > 0 ? 'font-medium text-red-700' : ''}>
                {summaryStats.overdue} overdue
              </span>
              <span aria-hidden="true">·</span>
              <span className={summaryStats.dueToday > 0 ? 'font-medium text-amber-700' : ''}>
                {summaryStats.dueToday} due today
              </span>
              <span aria-hidden="true">·</span>
              <span>{summaryStats.escalated} at Follow-up 3</span>
              <span aria-hidden="true">·</span>
              <span>{summaryStats.vetReview} awaiting {vetsGroupEmail}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowSheetPanel((v) => !v)}
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4 text-teal-700" />
              <span>
                {sheetConnection
                  ? `Sheet: ${sheetConnection.spreadsheetTitle}`
                  : 'Connect Google Sheet'}
              </span>
            </button>

            {sheetConnection && isGoogleAuthed && (
              <>
                <button
                  type="button"
                  onClick={onPullFromSheet}
                  disabled={isSheetBusy}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSheetBusy ? 'animate-spin' : ''}`} />
                  <span>Pull Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={onPushToSheet}
                  disabled={isSheetBusy}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Sync to Sheet</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onCreateNewCase}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Case</span>
            </button>
          </div>
        </div>

        {/* Collapsible Google Sheets Sync Panel */}
        {showSheetPanel && (
          <div className="mt-4 border-t border-slate-200 pt-4">
            {!isGoogleAuthed ? (
              <div className="flex flex-col items-start justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="text-sm font-medium text-slate-900">
                    Connect Google Workspace to sync with Google Sheets &amp; AppSheet
                  </div>
                  <p className="text-xs text-slate-600">
                    Sign in with Google to create a structured 7-stage Case Board spreadsheet or bind an existing clinic sheet.
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  disabled={isAuthLoading}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Link Existing Google Sheet
                    </h3>
                    {sheetConnection && (
                      <a
                        href={sheetConnection.spreadsheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                      >
                        <span>Open Sheet</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <form onSubmit={handleConnectSubmit} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={sheetInput}
                      onChange={(e) => setSheetInput(e.target.value)}
                      placeholder="Paste Google Sheet URL or Spreadsheet ID..."
                      className="min-h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSheetBusy || !sheetInput.trim()}
                      className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      Connect Sheet
                    </button>
                  </form>
                  {sheetConnection && (
                    <div className="text-xs text-slate-600 tabular-nums">
                      Active tab: <span className="font-mono text-slate-800">{sheetConnection.sheetTitle}</span> · Last synced {sheetConnection.lastSyncedAt}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Create New Shared Board Spreadsheet
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Provisions a Google Sheet with AppSheet-ready columns (Case ID, 7 Stages, Next Follow-Up, Pathway, Linked Email Thread) and populates current cases.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={isSheetBusy}
                      onClick={() => onCreateSheet('VetOps Shared Case Board')}
                      className="inline-flex min-h-10 items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <FolderPlus className="h-4 w-4" />
                      <span>Create Google Sheet Board</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Workspace Filter & View Controls */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
            role="tablist"
            aria-label="Board layout"
          >
            {(
              [
                { id: 'kanban', label: '7-Stage Board' },
                { id: 'sheet', label: 'Spreadsheet Grid' },
                {
                  id: 'due',
                  label: `Due Queue (${summaryStats.overdue + summaryStats.dueToday})`,
                },
              ] as Array<{ id: BoardLayoutMode; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={layoutMode === tab.id}
                onClick={() => setLayoutMode(tab.id)}
                className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  layoutMode === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            {(['ALL', 'Standard', 'ANA'] as const).map((pw) => (
              <button
                key={pw}
                type="button"
                onClick={() => setPathwayFilter(pw)}
                className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  pathwayFilter === pw
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {pw === 'ALL' ? 'All Paths' : pw === 'ANA' ? 'ANA Path' : 'Standard'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, clinic, ID..."
              className="min-h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </div>

          {layoutMode !== 'kanban' && (
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'ALL' | CaseStage)}
              aria-label="Filter by stage"
              className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
            >
              <option value="ALL">All 7 Stages</option>
              {CASE_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortLabel}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {/* View 1: 7-Stage Kanban Board (Desktop horizontal scroll + Mobile vertical stack) */}
      {layoutMode === 'kanban' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
          {CASE_STAGES.map((stage) => {
            const stageCases = filteredCases.filter((c) => c.stage === stage.id);
            const nextDefault = stage.allowedNextStages[0];

            return (
              <div
                key={stage.id}
                className="flex flex-col rounded-lg border border-slate-200 bg-slate-100/70"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-3 rounded-t-lg">
                  <div className="min-w-0">
                    <h2 className="truncate text-xs font-semibold text-slate-900">
                      {stage.shortLabel}
                    </h2>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {stage.id === 'follow_up_3_escalation'
                        ? 'Escalation required'
                        : stage.id === 'vet_ana_review'
                        ? 'Notifies vets@'
                        : stage.id === 'case_ready'
                        ? 'Cleared'
                        : 'Active queue'}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    {stageCases.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-2.5">
                  {stageCases.length === 0 ? (
                    <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed border-slate-200 bg-white/60 p-3 text-center text-xs text-slate-400">
                      No cases
                    </div>
                  ) : (
                    stageCases.map((vetCase) => {
                      const followUp = getFollowUpStatus(
                        vetCase.nextFollowUpDate,
                        vetCase.stage
                      );
                      return (
                        <article
                          key={vetCase.id}
                          className="flex flex-col rounded-md border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectCase(vetCase)}
                            className="text-left focus-visible:outline-2 focus-visible:outline-teal-700"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                              <span className="font-mono font-medium text-slate-700">
                                {vetCase.id}
                              </span>
                              <span>
                                {vetCase.pathway === 'ANA' ? 'ANA Path' : 'Standard'}
                              </span>
                            </div>

                            <h3 className="mt-1 truncate text-sm font-semibold text-slate-900">
                              {vetCase.patientName}
                            </h3>
                            <div className="mt-0.5 truncate text-xs text-slate-600">
                              {vetCase.referringClinic || vetCase.ownerName}
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-2 text-[11px] tabular-nums">
                              <span
                                className={`font-medium ${
                                  followUp.state === 'overdue'
                                    ? 'text-red-700'
                                    : followUp.state === 'due_today'
                                    ? 'text-amber-700'
                                    : followUp.state === 'none'
                                    ? 'text-emerald-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {followUp.label}
                              </span>
                              {vetCase.nextFollowUpDate && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">
                                    ·
                                  </span>
                                  <span className="font-mono text-slate-500">
                                    {vetCase.nextFollowUpDate}
                                  </span>
                                </>
                              )}
                              {vetCase.linkedEmailThreadId && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">
                                    ·
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-teal-700">
                                    <Mail className="h-3 w-3" />
                                    Inbox
                                  </span>
                                </>
                              )}
                            </div>
                          </button>

                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            {stage.id === 'vet_ana_review' ? (
                              <button
                                type="button"
                                onClick={() => onNotifyVets(vetCase)}
                                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                              >
                                <Send className="h-3 w-3 text-teal-700" />
                                <span>Notify vets@</span>
                              </button>
                            ) : nextDefault ? (
                              <button
                                type="button"
                                onClick={() => onAdvanceStage(vetCase, nextDefault)}
                                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-900 whitespace-nowrap"
                              >
                                <span className="truncate">
                                  To {STAGE_MAP[nextDefault].shortLabel}
                                </span>
                                <ArrowRight className="h-3 w-3 shrink-0" />
                              </button>
                            ) : (
                              <span className="text-[11px] font-medium text-emerald-700">
                                Complete
                              </span>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 2 & 3: Dense Spreadsheet Grid / Due Queue */}
      {layoutMode !== 'kanban' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Case ID</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Patient &amp; Owner</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Referring Clinic</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Stage</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Pathway</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Next Follow-Up</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Assigned Vet</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCases.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      {layoutMode === 'due'
                        ? 'No cases are overdue or due today.'
                        : 'No cases match the current filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredCases.map((vetCase) => {
                    const stageDef = STAGE_MAP[vetCase.stage];
                    const followUp = getFollowUpStatus(
                      vetCase.nextFollowUpDate,
                      vetCase.stage
                    );
                    const nextDefault = stageDef.allowedNextStages[0];

                    return (
                      <tr
                        key={vetCase.id}
                        className="hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono font-medium text-slate-800 tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectCase(vetCase)}
                            className="hover:text-teal-700 hover:underline"
                          >
                            {vetCase.id}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => onSelectCase(vetCase)}
                            className="text-left"
                          >
                            <div className="font-semibold text-slate-900">
                              {vetCase.patientName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {vetCase.ownerName}
                              {vetCase.species ? ` · ${vetCase.species}` : ''}
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div>{vetCase.referringClinic || '—'}</div>
                          {vetCase.linkedEmailThreadId && (
                            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-teal-700">
                              <Mail className="h-3 w-3" />
                              <span>Linked thread</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                          {stageDef.label}
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {vetCase.pathway}
                        </td>
                        <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-mono text-slate-800">
                              {vetCase.nextFollowUpDate || '—'}
                            </span>
                            <span
                              className={`font-medium ${
                                followUp.state === 'overdue'
                                  ? 'text-red-700'
                                  : followUp.state === 'due_today'
                                  ? 'text-amber-700'
                                  : followUp.state === 'none'
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {followUp.label}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {vetCase.assignedVet || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {vetCase.stage === 'vet_ana_review' && (
                              <button
                                type="button"
                                onClick={() => onNotifyVets(vetCase)}
                                className="min-h-9 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                              >
                                Notify vets@
                              </button>
                            )}
                            {nextDefault && (
                              <button
                                type="button"
                                onClick={() => onAdvanceStage(vetCase, nextDefault)}
                                className="min-h-9 rounded border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-900 hover:bg-teal-100"
                              >
                                Advance
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectCase(vetCase)}
                              className="min-h-9 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
