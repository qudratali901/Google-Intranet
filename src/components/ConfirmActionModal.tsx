import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { ConfirmationRequest } from '../types/case';

interface ConfirmActionModalProps {
  request: ConfirmationRequest | null;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  request,
  onCancel,
}) => {
  const [submitting, setSubmitting] = useState(false);

  if (!request) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await request.onConfirm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            {request.tone === 'warning' ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-700" />
            )}
            <h2
              id="confirm-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {request.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm leading-relaxed text-slate-700">
            {request.description}
          </p>

          {request.details.length > 0 && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <ul className="space-y-1.5 text-xs text-slate-700">
                {request.details.map((detail, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {detail}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`min-h-10 rounded-md px-4 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 whitespace-nowrap shrink-0 ${
              request.tone === 'warning'
                ? 'bg-amber-700 hover:bg-amber-800 focus-visible:outline-amber-700'
                : 'bg-teal-700 hover:bg-teal-800 focus-visible:outline-teal-700'
            } disabled:opacity-60`}
          >
            {submitting ? 'Processing...' : request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
