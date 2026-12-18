import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Calendar,
  CalendarPlus,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {GoogleSignInButton} from './GoogleSignInButton';
import {useAuth} from '../context/AuthContext';
import {
  createCalendarEvent,
  createDriveFolder,
  createGoogleCalendar,
  deleteCalendarEvent,
  deleteDriveFile,
  downloadDriveFile,
  listCalendarEvents,
  listDriveFiles,
  listDriveFolders,
  listGoogleCalendars,
  uploadFileToDrive,
  WorkspaceAuthError,
  type GoogleCalendarEventItem,
  type GoogleCalendarSummary,
  type GoogleDriveFileItem,
} from '../lib/googleWorkspace';
import {formatDateTime, type MeetDataState} from '../lib/useMeetData';
import type {SportEvent} from '../types/isports';

interface GoogleWorkspaceHubProps {
  meetData: MeetDataState;
  mode?: 'admin' | 'student' | 'public';
  defaultEvents?: SportEvent[];
}

interface PendingConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

function formatBytes(raw?: string): string {
  const bytes = Number(raw);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatCalendarEventTime(ev: GoogleCalendarEventItem): string {
  const raw = ev.start?.dateTime || ev.start?.date;
  if (!raw) return 'Unscheduled';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  if (ev.start?.date && !ev.start?.dateTime) {
    return d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'});
  }
  return formatDateTime(d.getTime());
}

function buildCsvContent(columns: string[], rows: Array<Array<string | number>>): string {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
}

export const GoogleWorkspaceHub: React.FC<GoogleWorkspaceHubProps> = ({
  meetData,
  mode = 'public',
  defaultEvents,
}) => {
  const {
    user,
    workspaceToken,
    workspaceConnecting,
    authError,
    connectGoogleWorkspace,
    clearWorkspaceToken,
  } = useAuth();

  const [activeService, setActiveService] = useState<'calendar' | 'drive'>('calendar');
  const [statusMsg, setStatusMsg] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction | null>(null);
  const [mutating, setMutating] = useState(false);

  // Calendar state
  const [calendars, setCalendars] = useState<GoogleCalendarSummary[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState('primary');
  const [calEvents, setCalEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [loadingCal, setLoadingCal] = useState(false);
  const [newCalName, setNewCalName] = useState('iSPORTS Meet Schedule');

  // Drive state
  const [folders, setFolders] = useState<GoogleDriveFileItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState('');
  const [driveFiles, setDriveFiles] = useState<GoogleDriveFileItem[]>([]);
  const [driveSearch, setDriveSearch] = useState('');
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [newFolderName, setNewFolderName] = useState('iSPORTS Meet Archive');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncableEvents = useMemo(
    () => defaultEvents ?? meetData.events,
    [defaultEvents, meetData.events],
  );

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof WorkspaceAuthError || (err instanceof Error && err.message.includes('401'))) {
        clearWorkspaceToken();
        setStatusMsg({
          type: 'err',
          text: 'Your Google session expired. Click "Sign in with Google" to reconnect Calendar & Drive.',
        });
        return;
      }
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : fallback,
      });
    },
    [clearWorkspaceToken],
  );

  const loadCalendarData = useCallback(
    async (token: string, targetCalId?: string) => {
      setLoadingCal(true);
      try {
        const list = await listGoogleCalendars(token);
        setCalendars(list);
        const resolvedId =
          targetCalId && list.some((c) => c.id === targetCalId)
            ? targetCalId
            : (list.find((c) => c.primary)?.id ?? list[0]?.id ?? 'primary');
        setSelectedCalendarId(resolvedId);
        const events = await listCalendarEvents(token, resolvedId);
        setCalEvents(events);
      } catch (err) {
        handleApiError(err, 'Could not load Google Calendar events.');
      } finally {
        setLoadingCal(false);
      }
    },
    [handleApiError],
  );

  const loadDriveData = useCallback(
    async (token: string, folderId: string, searchQuery: string) => {
      setLoadingDrive(true);
      try {
        const [folderList, fileList] = await Promise.all([
          listDriveFolders(token),
          listDriveFiles(token, {
            folderId: folderId || undefined,
            searchQuery: searchQuery || undefined,
          }),
        ]);
        setFolders(folderList);
        setDriveFiles(fileList);
      } catch (err) {
        handleApiError(err, 'Could not load Google Drive files.');
      } finally {
        setLoadingDrive(false);
      }
    },
    [handleApiError],
  );

  useEffect(() => {
    if (!workspaceToken) {
      setCalendars([]);
      setCalEvents([]);
      setFolders([]);
      setDriveFiles([]);
      return;
    }
    void loadCalendarData(workspaceToken, selectedCalendarId);
    void loadDriveData(workspaceToken, selectedFolderId, '');
    // Trigger only when token changes to avoid duplicate fetches on filter keystrokes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceToken]);

  const handleConnect = async () => {
    setStatusMsg(null);
    const token = await connectGoogleWorkspace();
    if (token) {
      setStatusMsg({type: 'ok', text: 'Connected to Google Calendar & Google Drive.'});
    }
  };

  const executeConfirmed = async () => {
    if (!confirmAction) return;
    setMutating(true);
    setStatusMsg(null);
    try {
      await confirmAction.onConfirm();
      setConfirmAction(null);
    } catch (err) {
      setConfirmAction(null);
      handleApiError(err, 'Operation could not be completed.');
    } finally {
      setMutating(false);
    }
  };

  const handleCalendarSwitch = async (nextId: string) => {
    setSelectedCalendarId(nextId);
    if (!workspaceToken) return;
    setLoadingCal(true);
    try {
      const events = await listCalendarEvents(workspaceToken, nextId);
      setCalEvents(events);
    } catch (err) {
      handleApiError(err, 'Failed to load events for the selected calendar.');
    } finally {
      setLoadingCal(false);
    }
  };

  const promptCreateCalendar = () => {
    const name = newCalName.trim();
    if (!name || !workspaceToken) return;
    setConfirmAction({
      title: 'Create Google Calendar',
      description: `Create a new secondary calendar named "${name}" in your Google Calendar account?`,
      confirmLabel: 'Create Calendar',
      onConfirm: async () => {
        const created = await createGoogleCalendar(
          workspaceToken,
          name,
          'Official iSPORTS schedules, fixtures, and reporting deadlines.',
        );
        setStatusMsg({type: 'ok', text: `Created Google Calendar "${created.summary}".`});
        await loadCalendarData(workspaceToken, created.id);
      },
    });
  };

  const promptSyncSingleEvent = (evt: SportEvent) => {
    if (!workspaceToken) return;
    const calName = calendars.find((c) => c.id === selectedCalendarId)?.summary || selectedCalendarId;
    setConfirmAction({
      title: 'Add Event to Google Calendar',
      description: `Add "${evt.name}" (${formatDateTime(evt.eventDate.toMillis())}, ${evt.venue}) to calendar "${calName}"?`,
      confirmLabel: 'Add Event',
      onConfirm: async () => {
        await createCalendarEvent(workspaceToken, selectedCalendarId, {
          summary: `iSPORTS: ${evt.name}`,
          location: evt.venue,
          description: `${evt.sportName} · ${evt.competitionLevel} (${evt.genderCategory}, ${evt.registrationType})\n${evt.rules || evt.description || ''}`.trim(),
          startMs: evt.eventDate.toMillis(),
          durationMinutes: 120,
        });
        setStatusMsg({type: 'ok', text: `Added "${evt.name}" to Google Calendar.`});
        const refreshed = await listCalendarEvents(workspaceToken, selectedCalendarId);
        setCalEvents(refreshed);
      },
    });
  };

  const promptSyncAllEvents = () => {
    if (!workspaceToken || syncableEvents.length === 0) return;
    const batch = syncableEvents.slice(0, 15);
    const calName = calendars.find((c) => c.id === selectedCalendarId)?.summary || selectedCalendarId;
    setConfirmAction({
      title: `Sync ${batch.length} iSPORTS Event(s) to Calendar`,
      description: `Create ${batch.length} event(s) in Google Calendar "${calName}" (starting with "${batch[0].name}")?`,
      confirmLabel: `Sync ${batch.length} Events`,
      onConfirm: async () => {
        let added = 0;
        for (const evt of batch) {
          await createCalendarEvent(workspaceToken, selectedCalendarId, {
            summary: `iSPORTS: ${evt.name}`,
            location: evt.venue,
            description: `${evt.sportName} · ${evt.competitionLevel} (${evt.genderCategory}, ${evt.registrationType})`,
            startMs: evt.eventDate.toMillis(),
            durationMinutes: 120,
          });
          added += 1;
        }
        setStatusMsg({type: 'ok', text: `Synced ${added} iSPORTS event(s) to "${calName}".`});
        const refreshed = await listCalendarEvents(workspaceToken, selectedCalendarId);
        setCalEvents(refreshed);
      },
    });
  };

  const promptDeleteCalendarEvent = (ev: GoogleCalendarEventItem) => {
    if (!workspaceToken) return;
    setConfirmAction({
      title: 'Delete Google Calendar Event',
      description: `Permanently delete "${ev.summary || 'Untitled event'}" (${formatCalendarEventTime(ev)}) from Google Calendar?`,
      confirmLabel: 'Delete Event',
      destructive: true,
      onConfirm: async () => {
        await deleteCalendarEvent(workspaceToken, selectedCalendarId, ev.id);
        setStatusMsg({type: 'ok', text: `Deleted "${ev.summary || 'event'}" from Google Calendar.`});
        setCalEvents((prev) => prev.filter((item) => item.id !== ev.id));
      },
    });
  };

  const promptCreateFolder = () => {
    const name = newFolderName.trim();
    if (!name || !workspaceToken) return;
    setConfirmAction({
      title: 'Create Google Drive Folder',
      description: `Create a new folder named "${name}" in your Google Drive?`,
      confirmLabel: 'Create Folder',
      onConfirm: async () => {
        const folder = await createDriveFolder(
          workspaceToken,
          name,
          selectedFolderId || undefined,
        );
        setSelectedFolderId(folder.id);
        setStatusMsg({type: 'ok', text: `Created Drive folder "${folder.name}".`});
        await loadDriveData(workspaceToken, folder.id, driveSearch);
      },
    });
  };

  const handleLocalFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !workspaceToken) return;
    const folderLabel = selectedFolderId
      ? folders.find((f) => f.id === selectedFolderId)?.name || 'selected folder'
      : 'My Drive root';
    setConfirmAction({
      title: 'Upload File to Google Drive',
      description: `Upload "${file.name}" (${formatBytes(String(file.size))}) to ${folderLabel}?`,
      confirmLabel: 'Upload File',
      onConfirm: async () => {
        await uploadFileToDrive(workspaceToken, {
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          content: file,
          folderId: selectedFolderId || undefined,
        });
        setStatusMsg({type: 'ok', text: `Uploaded "${file.name}" to Google Drive.`});
        await loadDriveData(workspaceToken, selectedFolderId, driveSearch);
      },
    });
  };

  const promptSaveMeetSnapshot = (format: 'csv' | 'json') => {
    if (!workspaceToken) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const fileName =
      format === 'csv'
        ? `iSPORTS_Meet_Schedule_${stamp}.csv`
        : `iSPORTS_Meet_Backup_${stamp}.json`;
    const folderLabel = selectedFolderId
      ? folders.find((f) => f.id === selectedFolderId)?.name || 'selected folder'
      : 'My Drive root';

    setConfirmAction({
      title: `Save ${format.toUpperCase()} Report to Google Drive`,
      description: `Create "${fileName}" containing ${syncableEvents.length} event(s) and ${meetData.matches.length} fixture(s) in ${folderLabel}?`,
      confirmLabel: 'Save to Drive',
      onConfirm: async () => {
        const content =
          format === 'csv'
            ? '\uFEFF' +
              buildCsvContent(
                ['Event', 'Sport', 'Level', 'Category', 'Date', 'Venue', 'Status'],
                syncableEvents.map((e) => [
                  e.name,
                  e.sportName,
                  e.competitionLevel,
                  e.genderCategory,
                  formatDateTime(e.eventDate.toMillis()),
                  e.venue,
                  e.status,
                ]),
              )
            : JSON.stringify(
                {
                  exportedAt: new Date().toISOString(),
                  meetTitle: meetData.appSettings?.meetTitle || 'iSPORTS Meet',
                  events: syncableEvents.map((e) => ({
                    id: e.id,
                    name: e.name,
                    sportName: e.sportName,
                    competitionLevel: e.competitionLevel,
                    genderCategory: e.genderCategory,
                    venue: e.venue,
                    status: e.status,
                    eventDateIso: new Date(e.eventDate.toMillis()).toISOString(),
                  })),
                  matchesCount: meetData.matches.length,
                  scoresCount: meetData.scores.length,
                },
                null,
                2,
              );

        await uploadFileToDrive(workspaceToken, {
          name: fileName,
          mimeType: format === 'csv' ? 'text/csv' : 'application/json',
          content,
          folderId: selectedFolderId || undefined,
        });
        setStatusMsg({type: 'ok', text: `Saved "${fileName}" to Google Drive.`});
        await loadDriveData(workspaceToken, selectedFolderId, driveSearch);
      },
    });
  };

  const promptDeleteDriveFile = (file: GoogleDriveFileItem) => {
    if (!workspaceToken) return;
    setConfirmAction({
      title: 'Delete Google Drive File',
      description: `Permanently delete "${file.name}" from your Google Drive? This action cannot be undone.`,
      confirmLabel: 'Delete File',
      destructive: true,
      onConfirm: async () => {
        await deleteDriveFile(workspaceToken, file.id);
        setStatusMsg({type: 'ok', text: `Deleted "${file.name}" from Google Drive.`});
        setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
      },
    });
  };

  const handleDownloadDriveFile = async (file: GoogleDriveFileItem) => {
    if (!workspaceToken) return;
    setStatusMsg(null);
    try {
      await downloadDriveFile(workspaceToken, file);
    } catch (err) {
      handleApiError(err, `Failed to download "${file.name}".`);
    }
  };

  // Signed-out / Workspace not connected screen (NO fake data!)
  if (!workspaceToken) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-blue-700 via-emerald-600 to-amber-500" />
        <div className="p-6 sm:p-10 max-w-3xl mx-auto text-center space-y-6">
          <div className="flex items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
              <Calendar className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <HardDrive className="w-6 h-6" aria-hidden="true" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Connect Google Calendar &amp; Google Drive
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              {mode === 'admin'
                ? 'Sync published meet schedules to Google Calendar and archive CSV/JSON reports or certificate files directly in your Google Drive.'
                : 'Add your sports events to Google Calendar and store or browse certificates and meet schedules in your Google Drive.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
              <p className="font-semibold text-blue-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> Google Calendar
              </p>
              <p className="text-slate-600">
                Browse upcoming schedules, create an iSPORTS calendar, add meet events, and manage synced entries.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
              <p className="font-semibold text-emerald-800 flex items-center gap-1.5">
                <HardDrive className="w-4 h-4" /> Google Drive
              </p>
              <p className="text-slate-600">
                Browse &amp; search Drive files, organize folders, upload certificate files, and save live CSV/JSON meet exports.
              </p>
            </div>
          </div>

          {(statusMsg?.text || authError) && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 text-left">
              {statusMsg?.text || authError}
            </div>
          )}

          <div className="flex flex-col items-center gap-2">
            <GoogleSignInButton
              label={
                workspaceConnecting
                  ? 'Connecting to Google...'
                  : 'Sign in with Google'
              }
              disabled={workspaceConnecting}
              onClick={() => void handleConnect()}
            />
            {user?.email && (
              <p className="text-[11px] text-slate-500">
                Currently signed in as {user.email}. Click above to authorize Calendar &amp; Drive for this session.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveService('calendar')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeService === 'calendar'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Google Calendar
            </button>
            <button
              type="button"
              onClick={() => setActiveService('drive')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeService === 'drive'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              Google Drive
            </button>
          </div>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Connected as <strong className="text-slate-800">{user?.email}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              activeService === 'calendar'
                ? void loadCalendarData(workspaceToken, selectedCalendarId)
                : void loadDriveData(workspaceToken, selectedFolderId, driveSearch)
            }
            disabled={loadingCal || loadingDrive}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              clearWorkspaceToken();
              setStatusMsg(null);
            }}
            className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            Disconnect
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-lg border p-3.5 text-xs font-medium flex items-center justify-between gap-3 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} aria-label="Dismiss message">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== GOOGLE CALENDAR TAB ==================== */}
      {activeService === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Sync iSPORTS Meet Events to Google Calendar */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">Sync iSPORTS Events</h3>
                {syncableEvents.length > 0 && (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={promptSyncAllEvents}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Sync All ({Math.min(syncableEvents.length, 15)})
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Target Google Calendar
                </label>
                <select
                  value={selectedCalendarId}
                  onChange={(e) => void handleCalendarSwitch(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                >
                  {calendars.length === 0 ? (
                    <option value="primary">Primary Calendar</option>
                  ) : (
                    calendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.summary}
                        {c.primary ? ' (Primary)' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCalName}
                  onChange={(e) => setNewCalName(e.target.value)}
                  placeholder="New calendar name"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  disabled={!newCalName.trim() || mutating}
                  onClick={promptCreateCalendar}
                  className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
                >
                  Create Calendar
                </button>
              </div>
            </div>

            {syncableEvents.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">
                No iSPORTS events published yet to sync to Calendar.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {syncableEvents.map((evt) => (
                  <li key={evt.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{evt.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {formatDateTime(evt.eventDate.toMillis())} · {evt.venue}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => promptSyncSingleEvent(evt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 shrink-0 disabled:opacity-50"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Right: Live Upcoming Google Calendar Events */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Upcoming Google Calendar Events</h3>
                <p className="text-xs text-slate-500">
                  {calendars.find((c) => c.id === selectedCalendarId)?.summary || 'Primary Calendar'}
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {calEvents.length} events
              </span>
            </div>

            {loadingCal ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : calEvents.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 space-y-1">
                <Calendar className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="font-semibold text-slate-700">No upcoming events on this calendar</p>
                <p>Use the panel on the left to add an iSPORTS meet event.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {calEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {ev.summary || '(No title)'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatCalendarEventTime(ev)}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => promptDeleteCalendarEvent(ev)}
                        aria-label={`Delete ${ev.summary || 'calendar event'}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ==================== GOOGLE DRIVE TAB ==================== */}
      {activeService === 'drive' && (
        <div className="space-y-5">
          {/* Drive Action Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Folder Filter
              </label>
              <select
                value={selectedFolderId}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedFolderId(next);
                  void loadDriveData(workspaceToken, next, driveSearch);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">All Drive Files</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Search Drive Files
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadDriveData(workspaceToken, selectedFolderId, driveSearch);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={driveSearch}
                    onChange={(e) => setDriveSearch(e.target.value)}
                    placeholder="Certificate, schedule, report..."
                    className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                >
                  Search
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 flex flex-wrap items-center justify-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleLocalFileSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={mutating}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload File
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => promptSaveMeetSnapshot('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 disabled:opacity-60"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Save CSV
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => promptSaveMeetSnapshot('json')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5" />
                Save JSON
              </button>
            </div>
          </div>

          {/* Create Folder Inline Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center gap-2">
            <FolderPlus className="w-4 h-4 text-emerald-700 shrink-0" />
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="New folder name"
              className="flex-1 min-w-[180px] max-w-xs px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              disabled={!newFolderName.trim() || mutating}
              onClick={promptCreateFolder}
              className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50"
            >
              Create Folder
            </button>
          </div>

          {/* Live Drive File Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {loadingDrive ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 space-y-1">
                <HardDrive className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="font-semibold text-slate-700">No Drive files found</p>
                <p>Upload a file or save a live iSPORTS CSV/JSON report above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Name</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Size</th>
                      <th className="px-5 py-3">Modified</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {driveFiles.map((file) => {
                      const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                      return (
                        <tr key={file.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-semibold text-slate-900">
                            <span className="inline-flex items-center gap-2">
                              {isFolder ? (
                                <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                              ) : (
                                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                              {isFolder ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedFolderId(file.id);
                                    void loadDriveData(workspaceToken, file.id, driveSearch);
                                  }}
                                  className="hover:underline text-left"
                                >
                                  {file.name}
                                </button>
                              ) : (
                                <span className="truncate max-w-xs">{file.name}</span>
                              )}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-slate-500">
                            {isFolder
                              ? 'Folder'
                              : file.mimeType.replace('application/vnd.google-apps.', 'Google ')}
                          </td>
                          <td className="px-5 py-3 font-mono text-slate-600 tabular-nums">
                            {isFolder ? '—' : formatBytes(file.size)}
                          </td>
                          <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                            {file.modifiedTime ? formatDateTime(new Date(file.modifiedTime).getTime()) : '—'}
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                            {!isFolder && (
                              <button
                                type="button"
                                onClick={() => void handleDownloadDriveFile(file)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                              >
                                <Download className="w-3 h-3" />
                                Download
                              </button>
                            )}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-blue-700 bg-blue-50 rounded hover:bg-blue-100"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Open
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() => promptDeleteDriveFile(file)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-red-700 bg-red-50 rounded hover:bg-red-100 disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal for ALL Mutating / Destructive Operations */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-confirm-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 id="workspace-confirm-title" className="text-lg font-bold text-slate-900">
              {confirmAction.title}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{confirmAction.description}</p>
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void executeConfirmed()}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg disabled:opacity-60 ${
                  confirmAction.destructive
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-blue-700 hover:bg-blue-800'
                }`}
              >
                {mutating ? 'Working...' : confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
