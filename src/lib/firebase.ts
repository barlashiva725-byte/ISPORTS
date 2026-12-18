import {initializeApp} from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as {firestoreDatabaseId?: string}).firestoreDatabaseId ||
  'ai-studio-a5fcb547-c97b-4090-9ea0-13a2a7c1f4f1';

/**
 * Use forced HTTP long-polling and in-memory cache so Cloud Firestore connects
 * reliably inside sandboxed preview iframes, mobile browsers, and proxied
 * networks where WebChannel streaming or IndexedDB locks trigger
 * `[code=unavailable]` warnings.
 */
function createResilientFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: memoryLocalCache(),
      },
      firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firestoreDatabaseId);
  }
}

export const db = createResilientFirestore();

/**
 * Use localStorage/sessionStorage/in-memory persistence instead of IndexedDB default
 * to prevent `Firebase: An internal AuthError has occurred: DB_TIMEOUT (auth/internal-error)`
 * in sandboxed iframes, throttled browsers, or locked IndexedDB tabs.
 */
function createResilientAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createResilientAuth();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

/**
 * Complete Google Calendar & Google Drive OAuth scopes configured for this app.
 * Keep separate from basic login so everyday sign-in stays lightweight while
 * Google Calendar & Drive connect requests all approved Workspace scopes.
 */
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

export const workspaceGoogleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  workspaceGoogleProvider.addScope(scope);
}
workspaceGoogleProvider.setCustomParameters({prompt: 'select_account'});

// In-memory cache ONLY for Google Workspace OAuth access token (never localStorage/sessionStorage).
let cachedWorkspaceAccessToken: string | null = null;

export function setWorkspaceAccessToken(token: string | null): void {
  cachedWorkspaceAccessToken = token;
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export const BOOTSTRAP_ADMIN_EMAIL = 'barlashiva725@gmail.com';

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Firestore client is offline.');
    }
  }
}

void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractUserErrorMessage(
  error: unknown,
  fallback: string = 'Action could not be completed. Please try again.',
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as {error?: string};
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // Not a JSON string
  }

  const lower = inner.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Permission denied for this operation. Verify you are signed in with the required verified role (Admin, Sub-Admin, In-Charge, or Student).';
  }
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Firestore daily free-tier quota exceeded. Please try again after midnight Pacific or check billing quota.';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Network or Firestore connection unavailable. Check your internet connection and retry.';
  }
  if (lower.includes('deadline-exceeded') || lower.includes('timed out') || lower.includes('db_timeout')) {
    return 'Request timed out. Please retry in a moment.';
  }
  return inner.trim() || fallback;
}

export function reportFirestoreActionError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  fallback?: string,
): string {
  try {
    handleFirestoreError(error, operationType, path);
  } catch (structuredErr) {
    return extractUserErrorMessage(structuredErr, fallback);
  }
  return extractUserErrorMessage(error, fallback);
}
