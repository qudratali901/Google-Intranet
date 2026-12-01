import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Bell, Calendar, GitBranch, Send } from 'lucide-react';
import { CASE_STAGES, getFollowUpStatus, STAGE_MAP } from '../data/workflow';
import { CaseStage, VetCase } from '../types/case';

interface WorkflowFlowchartViewProps {
  cases: VetCase[];
  vetsGroupEmail: string;
  onSelectCase: (vetCase: VetCase) => void;
  onSendDueDigest: (dueCases: VetCase[]) => void;
}

export const WorkflowFlowchartView: React.FC<WorkflowFlowchartViewProps> = ({
  cases,
  vetsGroupEmail,
  onSelectCase,
  onSendDueDigest,
}) => {
  const [focusedStage, setFocusedStage] = useState<CaseStage>('history_request');

  const dueCases = useMemo(() => {
    return cases
      .filter((c) => {
        const s = getFollowUpStatus(c.nextFollowUpDate, c.stage);
        return s.state === 'overdue' || s.state === 'due_today';
      })
      .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));
  }, [cases]);

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of CASE_STAGES) map[s.id] = 0;
    for (const c of cases) map[c.stage] = (map[c.stage] || 0) + 1;
    return map;
  }, [cases]);

  const focusedCases = cases.filter((c) => c.stage === focusedStage);
  const focusedDef = STAGE_MAP[focusedStage];

  return (
    <div className="space-y-6">
      {/* Interactive Flowchart Architecture */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              7-Stage Case Flowchart &amp; Daily Reminders
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Click any stage in the flowchart to inspect active cases, valid transitions, and follow-up timing.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <GitBranch className="h-4 w-4 text-teal-700" />
            <span>Next Follow-up dates replace snooze</span>
          </div>
        </div>

        {/* Linear + Branching Flowchart Diagram */}
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {(
              [
                'history_request',
                'follow_up_1',
                'follow_up_2',
                'follow_up_3_escalation',
              ] as CaseStage[]
            ).map((stageId, index) => {
              const def = STAGE_MAP[stageId];
              const isSelected = focusedStage === stageId;
              const isEscalation = stageId === 'follow_up_3_escalation';

              return (
                <div key={stageId} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setFocusedStage(stageId)}
                    className={`flex flex-1 flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/70'
                        : isEscalation
                        ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-500 tabular-nums">
                        Stage {def.order}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {stageCounts[stageId]} cases
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">
                      {def.label}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {def.description}
                    </p>
                  </button>
                  {index < 3 && (
                    <div className="hidden items-center text-slate-400 md:flex">
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-center text-slate-400">
            <ArrowDown className="h-4 w-4" />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(
              ['ana_case_path', 'vet_ana_review', 'case_ready'] as CaseStage[]
            ).map((stageId, index) => {
              const def = STAGE_MAP[stageId];
              const isSelected = focusedStage === stageId;

              return (
                <div key={stageId} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setFocusedStage(stageId)}
                    className={`flex flex-1 flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-500 tabular-nums">
                        Stage {def.order}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {stageCounts[stageId]} cases
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">
                      {def.label}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {stageId === 'vet_ana_review'
                        ? `Triggers email alert to ${vetsGroupEmail} when records are ready for clinical review.`
                        : def.description}
                    </p>
                  </button>
                  {index < 2 && (
                    <div className="hidden items-center text-slate-400 md:flex">
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Focused Stage Queue */}
        <div className="mt-6 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Cases in {focusedDef.label} ({focusedCases.length})
              </h2>
              <p className="text-xs text-slate-500">
                Allowed next transitions:{' '}
                {focusedDef.allowedNextStages
                  .map((s) => STAGE_MAP[s].label)
                  .join(' · ')}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {focusedCases.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                No cases currently in {focusedDef.label}.
              </div>
            ) : (
              focusedCases.map((c) => {
                const status = getFollowUpStatus(c.nextFollowUpDate, c.stage);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c)}
                    className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 text-left hover:border-teal-600 hover:bg-white"
                  >
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-mono font-semibold text-slate-800">
                        {c.id}
                      </span>
                      <span
                        className={
                          status.state === 'overdue'
                            ? 'font-medium text-red-700'
                            : status.state === 'due_today'
                            ? 'font-medium text-amber-700'
                            : 'text-slate-600'
                        }
                      >
                        {status.label}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">
                      {c.patientName}
                    </div>
                    <div className="text-xs text-slate-600">
                      {c.referringClinic} · {c.assignedVet || 'Unassigned'}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Daily Due Reminders Digest */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Daily Follow-Up Due Reminders ({dueCases.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Every active case uses an explicit Next Follow-Up date instead of snooze. Cases due today or overdue appear here each morning.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={dueCases.length === 0}
            onClick={() => onSendDueDigest(dueCases)}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send Daily Digest Email</span>
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
          {dueCases.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              All follow-up dates are up to date for today.
            </div>
          ) : (
            dueCases.map((c) => {
              const status = getFollowUpStatus(c.nextFollowUpDate, c.stage);
              return (
                <div
                  key={c.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="font-mono font-semibold text-slate-900">
                        {c.id}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {c.patientName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-600">
                        {STAGE_MAP[c.stage].label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span
                        className={`font-medium ${
                          status.state === 'overdue'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {c.referringClinic} — {c.notes}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums">
                      <Calendar className="h-3.5 w-3.5" />
                      {c.nextFollowUpDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCase(c)}
                      className="min-h-9 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Review Case
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
