export class WorkspaceAuthError extends Error {
  public readonly status: number;

  constructor(message: string, status: number = 401) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

export interface GoogleCalendarSummary {
  id: string;
  summary: string;
  description?: string;
  timeZone?: string;
  primary?: boolean;
  accessRole?: string;
  backgroundColor?: string;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  status?: string;
  start?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
}

export interface GoogleDriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  iconLink?: string;
  parents?: string[];
  trashed?: boolean;
}

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

async function workspaceFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(url, {...init, headers});

  if (response.status === 401) {
    throw new WorkspaceAuthError(
      'Your Google Workspace session expired. Please reconnect Google Calendar & Drive.',
      401,
    );
  }
  if (!response.ok) {
    let detail = `Google API request failed (${response.status}).`;
    try {
      const payload = (await response.json()) as {error?: {message?: string}};
      if (payload?.error?.message) {
        detail = payload.error.message;
      }
    } catch {
      // Ignore parse failure
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/* ==================== Google Calendar ==================== */

export async function listGoogleCalendars(
  accessToken: string,
): Promise<GoogleCalendarSummary[]> {
  const data = await workspaceFetch<{items?: GoogleCalendarSummary[]}>(
    `${CALENDAR_API}/users/me/calendarList?minAccessRole=reader`,
    accessToken,
  );
  return data.items ?? [];
}

export async function createGoogleCalendar(
  accessToken: string,
  summary: string,
  description: string,
  timeZone: string = 'Asia/Kolkata',
): Promise<GoogleCalendarSummary> {
  return workspaceFetch<GoogleCalendarSummary>(`${CALENDAR_API}/calendars`, accessToken, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({summary, description, timeZone}),
  });
}

export async function listCalendarEvents(
  accessToken: string,
  calendarId: string = 'primary',
  maxResults: number = 30,
): Promise<GoogleCalendarEventItem[]> {
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(maxResults),
    timeMin: new Date(Date.now() - 86400000).toISOString(),
  });
  const data = await workspaceFetch<{items?: GoogleCalendarEventItem[]}>(
    `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    accessToken,
  );
  return data.items ?? [];
}

export interface CreateCalendarEventInput {
  summary: string;
  description?: string;
  location?: string;
  startMs: number;
  durationMinutes?: number;
  timeZone?: string;
}

export async function createCalendarEvent(
  accessToken: string,
  calendarId: string,
  input: CreateCalendarEventInput,
): Promise<GoogleCalendarEventItem> {
  const timeZone = input.timeZone || 'Asia/Kolkata';
  const startDate = new Date(input.startMs);
  const endDate = new Date(input.startMs + (input.durationMinutes ?? 90) * 60000);
  return workspaceFetch<GoogleCalendarEventItem>(
    `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events`,
    accessToken,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        summary: input.summary,
        description: input.description || '',
        location: input.location || '',
        start: {dateTime: startDate.toISOString(), timeZone},
        end: {dateTime: endDate.toISOString(), timeZone},
      }),
    },
  );
}

export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
): Promise<void> {
  await workspaceFetch<void>(
    `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    accessToken,
    {method: 'DELETE'},
  );
}

/* ==================== Google Drive ==================== */

export async function listDriveFiles(
  accessToken: string,
  options: {searchQuery?: string; folderId?: string; pageSize?: number} = {},
): Promise<GoogleDriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];
  if (options.folderId) {
    const safeFolder = options.folderId.replace(/['\\]/g, '');
    clauses.push(`'${safeFolder}' in parents`);
  }
  const trimmed = options.searchQuery?.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/['\\]/g, '');
    clauses.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(options.pageSize ?? 40),
    orderBy: 'modifiedTime desc',
    fields:
      'files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,iconLink,parents,trashed)',
  });
  const data = await workspaceFetch<{files?: GoogleDriveFileItem[]}>(
    `${DRIVE_API}/files?${params.toString()}`,
    accessToken,
  );
  return data.files ?? [];
}

export async function listDriveFolders(accessToken: string): Promise<GoogleDriveFileItem[]> {
  const params = new URLSearchParams({
    q: "mimeType = 'application/vnd.google-apps.folder' and trashed = false",
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
  });
  const data = await workspaceFetch<{files?: GoogleDriveFileItem[]}>(
    `${DRIVE_API}/files?${params.toString()}`,
    accessToken,
  );
  return data.files ?? [];
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string,
): Promise<GoogleDriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: folderName.trim() || 'iSPORTS Meet Archive',
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  return workspaceFetch<GoogleDriveFileItem>(
    `${DRIVE_API}/files?fields=id,name,mimeType,modifiedTime,webViewLink`,
    accessToken,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(metadata),
    },
  );
}

export async function uploadFileToDrive(
  accessToken: string,
  input: {
    name: string;
    mimeType: string;
    content: Blob | string;
    folderId?: string;
  },
): Promise<GoogleDriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: input.name,
    mimeType: input.mimeType,
  };
  if (input.folderId) {
    metadata.parents = [input.folderId];
  }

  const blob =
    input.content instanceof Blob
      ? input.content
      : new Blob([input.content], {type: input.mimeType});

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'}),
  );
  form.append('file', blob, input.name);

  return workspaceFetch<GoogleDriveFileItem>(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,webContentLink`,
    accessToken,
    {
      method: 'POST',
      body: form,
    },
  );
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string,
): Promise<void> {
  await workspaceFetch<void>(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, accessToken, {
    method: 'DELETE',
  });
}

export async function downloadDriveFile(
  accessToken: string,
  file: GoogleDriveFileItem,
): Promise<void> {
  const isGoogleDoc = file.mimeType.startsWith('application/vnd.google-apps.');
  let url = `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media`;
  let fileName = file.name;

  if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    url = `${DRIVE_API}/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
    fileName = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  } else if (file.mimeType === 'application/vnd.google-apps.document') {
    url = `${DRIVE_API}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    fileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  } else if (isGoogleDoc) {
    throw new Error('Use the "Open" link to view this Google file directly in Google Drive.');
  }

  const res = await fetch(url, {
    headers: {Authorization: `Bearer ${accessToken}`},
  });
  if (res.status === 401) {
    throw new WorkspaceAuthError('Session expired. Please reconnect Google Drive.', 401);
  }
  if (!res.ok) {
    throw new Error(`Unable to download "${file.name}" (${res.status}).`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}
