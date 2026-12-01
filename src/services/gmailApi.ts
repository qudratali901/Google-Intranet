import { CASE_STAGES } from '../data/workflow';
import { CaseStage, GmailMessageSummary } from '../types/case';

const GMAIL_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function extractEmailAddress(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  if (match?.[1]) return match[1].trim();
  const simple = fromHeader.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return simple?.[0] || '';
}

function extractBodyText(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const text = extractBodyText(part);
      if (text) return text;
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, ' ');
  }
  return '';
}

export async function listInboxMessages(
  accessToken: string,
  query = 'in:inbox',
  maxResults = 15
): Promise<GmailMessageSummary[]> {
  const listRes = await fetch(
    `${GMAIL_BASE}/messages?q=${encodeURIComponent(query)}&maxResults=${maxResults}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const listData = await listRes.json();
  if (!listRes.ok) {
    throw new Error(listData?.error?.message || 'Failed to read Gmail inbox');
  }

  const messageRefs: Array<{ id: string; threadId: string }> =
    listData.messages || [];
  if (messageRefs.length === 0) return [];

  const details = await Promise.all(
    messageRefs.map(async (ref) => {
      const msgRes = await fetch(
        `${GMAIL_BASE}/messages/${encodeURIComponent(ref.id)}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!msgRes.ok) return null;
      const msg = await msgRes.json();
      const headers: Array<{ name: string; value: string }> =
        msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())
          ?.value || '';

      const from = getHeader('From') || 'Unknown Sender';
      const subject = getHeader('Subject') || '(No Subject)';
      const date = getHeader('Date') || '';
      const bodyText = extractBodyText(msg.payload).trim();

      return {
        id: msg.id,
        threadId: msg.threadId,
        subject,
        from,
        fromEmail: extractEmailAddress(from),
        date,
        snippet: msg.snippet || '',
        bodyText: bodyText.slice(0, 1200),
        labelIds: msg.labelIds || [],
      } as GmailMessageSummary;
    })
  );

  return details.filter((m): m is GmailMessageSummary => m !== null);
}

export async function listGmailLabels(
  accessToken: string
): Promise<Array<{ id: string; name: string }>> {
  const res = await fetch(`${GMAIL_BASE}/labels`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Failed to load Gmail labels');
  }
  return (data.labels || []).map((l: any) => ({ id: l.id, name: l.name }));
}

async function ensureLabelId(
  accessToken: string,
  labelName: string,
  existingLabels: Array<{ id: string; name: string }>
): Promise<string> {
  const found = existingLabels.find(
    (l) => l.name.toLowerCase() === labelName.toLowerCase()
  );
  if (found) return found.id;

  const res = await fetch(`${GMAIL_BASE}/labels`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: labelName,
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show',
    }),
  });
  const created = await res.json();
  if (!res.ok) {
    throw new Error(
      created?.error?.message || `Failed to create Gmail label "${labelName}"`
    );
  }
  return created.id;
}

export async function syncThreadStageLabel(
  accessToken: string,
  threadId: string,
  targetStage: CaseStage
): Promise<string> {
  const existingLabels = await listGmailLabels(accessToken);
  const stageObj = CASE_STAGES.find((s) => s.id === targetStage);
  if (!stageObj) {
    throw new Error('Unknown target stage for Gmail label sync');
  }

  const targetLabelId = await ensureLabelId(
    accessToken,
    stageObj.gmailLabelName,
    existingLabels
  );

  const allVetOpsLabelIds = existingLabels
    .filter(
      (l) =>
        l.name.toLowerCase().startsWith('vetops/') && l.id !== targetLabelId
    )
    .map((l) => l.id);

  const modRes = await fetch(
    `${GMAIL_BASE}/threads/${encodeURIComponent(threadId)}/modify`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        addLabelIds: [targetLabelId],
        removeLabelIds: allVetOpsLabelIds,
      }),
    }
  );

  if (!modRes.ok) {
    const err = await modRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to update Gmail thread label');
  }

  return stageObj.gmailLabelName;
}

export async function sendEmailNotification(
  accessToken: string,
  params: { to: string; subject: string; body: string }
): Promise<{ id: string; threadId: string }> {
  const rawMessage = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  const res = await fetch(`${GMAIL_BASE}/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: encodeBase64Url(rawMessage),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Failed to send email via Gmail');
  }
  return { id: data.id, threadId: data.threadId };
}
