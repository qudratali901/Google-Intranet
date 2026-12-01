import { CASE_STAGES, getTodayIso } from '../data/workflow';
import { CasePathway, CaseStage, VetCase } from '../types/case';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const SHEET_HEADERS = [
  'Case ID',
  'Patient Name',
  'Species / Breed',
  'Owner Name',
  'Referring Clinic',
  'Clinic Email',
  'Stage',
  'Pathway',
  'Next Follow-Up',
  'Assigned Vet',
  'Linked Email Thread ID',
  'Linked Email Subject',
  'Notes',
  'Vet Notification Sent',
  'Created At',
  'Updated At',
];

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) {
    return match[1];
  }
  return trimmed;
}

function normalizeStage(value: string | undefined): CaseStage {
  const raw = (value || '').trim().toLowerCase();
  const matched = CASE_STAGES.find(
    (s) =>
      s.id === raw ||
      s.label.toLowerCase() === raw ||
      s.shortLabel.toLowerCase() === raw
  );
  return matched ? matched.id : 'history_request';
}

function normalizePathway(value: string | undefined): CasePathway {
  return (value || '').trim().toUpperCase() === 'ANA' ? 'ANA' : 'Standard';
}

export async function getSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetTitle: string;
}> {
  const res = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Unable to access Google Sheet');
  }

  const tabs: Array<{ properties?: { title?: string } }> = data.sheets || [];
  const preferredTab =
    tabs.find((t) => t.properties?.title === 'Case Board')?.properties?.title ||
    tabs[0]?.properties?.title;

  if (!preferredTab) {
    throw new Error('The spreadsheet has no readable sheet tabs.');
  }

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetTitle: data.properties?.title || 'Shared Case Board',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheetTitle: preferredTab,
  };
}

export async function createCaseBoardSpreadsheet(
  accessToken: string,
  title: string,
  cases: VetCase[]
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  sheetTitle: string;
}> {
  const createRes = await fetch(SHEETS_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: 'Case Board',
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: 'Workflow Reference',
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const created = await createRes.json();
  if (!createRes.ok) {
    throw new Error(
      created?.error?.message || 'Failed to create Google Sheet'
    );
  }

  const spreadsheetId: string = created.spreadsheetId;
  const spreadsheetUrl: string =
    created.spreadsheetUrl ||
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  await syncCasesToSheet(accessToken, spreadsheetId, 'Case Board', cases);

  const refRows = [
    ['Stage Order', 'Stage ID', 'Stage Label', 'Default Follow-Up Days', 'Gmail Sync Label', 'Workflow Description'],
    ...CASE_STAGES.map((s) => [
      String(s.order),
      s.id,
      s.label,
      s.defaultFollowUpDays !== null ? String(s.defaultFollowUpDays) : 'Cleared',
      s.gmailLabelName,
      s.description,
    ]),
  ];

  await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent('Workflow Reference!A1:F20')}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: refRows }),
    }
  );

  return {
    spreadsheetId,
    spreadsheetUrl,
    spreadsheetTitle: title,
    sheetTitle: 'Case Board',
  };
}

export async function readCasesFromSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<VetCase[]> {
  const range = `${sheetTitle}!A1:P500`;
  const res = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Failed to read cases from sheet');
  }

  const rows: string[][] = data.values || [];
  if (rows.length <= 1) {
    return [];
  }

  const today = getTodayIso();
  return rows
    .slice(1)
    .filter((row) => row.some((cell) => (cell || '').trim() !== ''))
    .map((row, idx) => ({
      id: (row[0] || `CASE-${1100 + idx}`).trim(),
      patientName: (row[1] || 'Unnamed Patient').trim(),
      species: (row[2] || '').trim(),
      ownerName: (row[3] || '').trim(),
      referringClinic: (row[4] || '').trim(),
      clinicEmail: (row[5] || '').trim(),
      stage: normalizeStage(row[6]),
      pathway: normalizePathway(row[7]),
      nextFollowUpDate: (row[8] || '').trim(),
      assignedVet: (row[9] || '').trim(),
      linkedEmailThreadId: (row[10] || '').trim(),
      linkedEmailSubject: (row[11] || '').trim(),
      notes: (row[12] || '').trim(),
      vetNotificationSentAt: (row[13] || '').trim(),
      createdAt: (row[14] || today).trim(),
      updatedAt: (row[15] || today).trim(),
    }));
}

export async function syncCasesToSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  cases: VetCase[]
): Promise<void> {
  const clearRange = `${sheetTitle}!A1:P500`;
  const clearRes = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );
  if (!clearRes.ok) {
    const err = await clearRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to prepare Google Sheet range');
  }

  const values = [
    SHEET_HEADERS,
    ...cases.map((c) => [
      c.id,
      c.patientName,
      c.species,
      c.ownerName,
      c.referringClinic,
      c.clinicEmail,
      c.stage,
      c.pathway,
      c.nextFollowUpDate,
      c.assignedVet,
      c.linkedEmailThreadId,
      c.linkedEmailSubject,
      c.notes,
      c.vetNotificationSentAt,
      c.createdAt,
      c.updatedAt,
    ]),
  ];

  const writeRange = `${sheetTitle}!A1:P${values.length}`;
  const writeRes = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values }),
    }
  );

  if (!writeRes.ok) {
    const err = await writeRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to write cases to Google Sheet');
  }
}
