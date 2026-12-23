import {getApp, getApps, initializeApp, type FirebaseOptions} from 'firebase/app';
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
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  Timestamp,
  type Firestore,
  type FirestoreSettings,
} from 'firebase/firestore';
import fallbackAppletConfig from 'virtual:firebase-applet-config';

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '';
const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '';
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
const envStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '';
const envMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '';
const envAppId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '';
const envMeasurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || '';
const envDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() || '';

const hasAnyEnvOverride = Boolean(envApiKey || envAuthDomain || envProjectId || envAppId);
const hasCompleteEnvConfig = Boolean(envApiKey && envAuthDomain && envProjectId && envAppId);

if (hasAnyEnvOverride && !hasCompleteEnvConfig) {
  console.warn(
    'Incomplete VITE_FIREBASE_* configuration; falling back to firebase-applet-config.json. Provide VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID together.',
  );
}

const activeFirebaseConfig: FirebaseOptions = hasCompleteEnvConfig
  ? {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      ...(envStorageBucket ? {storageBucket: envStorageBucket} : {}),
      ...(envMessagingSenderId ? {messagingSenderId: envMessagingSenderId} : {}),
      appId: envAppId,
      ...(envMeasurementId ? {measurementId: envMeasurementId} : {}),
    }
  : (fallbackAppletConfig ?? {});

const app = getApps().length > 0 ? getApp() : initializeApp(activeFirebaseConfig);

export const firebaseConfigSource = hasCompleteEnvConfig ? 'env' : 'applet-config';
export const firebaseProjectId = activeFirebaseConfig.projectId || '';
export const firebaseAuthDomain = activeFirebaseConfig.authDomain || '';
export const firebaseAppId = activeFirebaseConfig.appId || '';
export const firestoreProjectId = firebaseProjectId;
export const firebaseWebApiKey = activeFirebaseConfig.apiKey || '';
function normalizeFirestoreDatabaseId(raw?: string | null): string {
  const cleaned = (raw ?? '').trim().replace(/^['"]|['"]$/g, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'default') {
    return '(default)';
  }
  return cleaned;
}

export const firestoreDatabaseId = hasCompleteEnvConfig
  ? normalizeFirestoreDatabaseId(envDatabaseId)
  : normalizeFirestoreDatabaseId(fallbackAppletConfig?.firestoreDatabaseId);

/**
 * Configure Firestore transport for sandboxed preview iframes, mobile browsers,
 * and proxied networks:
 * - `experimentalAutoDetectLongPolling: true` keeps normal WebChannel when it
 *   works and falls back to long-polling automatically behind buffering proxies.
 * - `useFetchStreams: false` uses XMLHttpRequest instead of Fetch ReadableStream
 *   so proxies/extensions do not buffer chunks until the 10s backend timeout fires.
 * - `memoryLocalCache()` avoids IndexedDB lock/timeout errors inside iframes.
 */
function createResilientFirestore(): Firestore {
  try {
    const settings: FirestoreSettings & {useFetchStreams?: boolean} = {
      experimentalAutoDetectLongPolling: true,
      experimentalLongPollingOptions: {
        timeoutSeconds: 25,
      },
      useFetchStreams: false,
      localCache: memoryLocalCache(),
    };
    return initializeFirestore(app, settings, firestoreDatabaseId);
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

export function isOfflineOrUnavailableError(error: unknown): boolean {
  const raw = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    raw.includes('the client is offline') ||
    raw.includes('client is offline') ||
    raw.includes('code=unavailable') ||
    raw.includes('unavailable') ||
    raw.includes('the operation could not be completed')
  );
}

export function isNetworkOrTimeoutError(error: unknown): boolean {
  const raw = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    isOfflineOrUnavailableError(error) ||
    raw.includes('failed to fetch') ||
    raw.includes('networkerror') ||
    raw.includes('load failed') ||
    raw.includes('signal timed out') ||
    raw.includes('timed out') ||
    raw.includes('timeout') ||
    raw.includes('aborted')
  );
}

export function canUseSameOriginReadProxy(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  // Static GitHub Pages deployments have no Express /api backend.
  return !host.endsWith('.github.io');
}

export async function withFirestoreRetry<T>(
  operation: () => Promise<T>,
  delayMs: number = 900,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isOfflineOrUnavailableError(error)) {
      throw error;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw error;
    }
    try {
      await enableNetwork(db);
    } catch {
      // Ignore if already enabled
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return operation();
  }
}

type ReadTransportMode = 'sdk' | 'rest' | 'proxy';
let readTransportMode: ReadTransportMode = 'sdk';

export function resetRestReadPreference(): void {
  readTransportMode = 'sdk';
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    readTransportMode = 'sdk';
    void enableNetwork(db).catch(() => {});
  });
}

class ReadTimeoutSentinelError extends Error {
  constructor() {
    super('firestore-sdk-read-timeout');
    this.name = 'ReadTimeoutSentinelError';
  }
}

/**
 * Races a Firestore SDK read against a balanced timeout so the UI never hangs
 * when WebChannel/Listen streams stall behind proxies or sandboxed iframes.
 * Automatically cascades SDK -> direct HTTPS REST -> same-origin /api proxy.
 * Non-network errors (such as permission-denied) are rethrown immediately.
 */
export async function executeReadWithRestFallback<T>(
  sdkLoader: () => Promise<T>,
  restLoader: () => Promise<T>,
  timeoutMs: number = 7500,
): Promise<T> {
  if (readTransportMode !== 'sdk') {
    try {
      return await restLoader();
    } catch (restErr) {
      if (!isNetworkOrTimeoutError(restErr)) {
        throw restErr;
      }
      readTransportMode = 'sdk';
      return await withFirestoreRetry(sdkLoader);
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race<T>([
      sdkLoader(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ReadTimeoutSentinelError()), timeoutMs);
      }),
    ]);
    return result;
  } catch (err) {
    const shouldFallback =
      err instanceof ReadTimeoutSentinelError || isNetworkOrTimeoutError(err);
    if (!shouldFallback) {
      throw err;
    }
    const restResult = await restLoader();
    if (readTransportMode === 'sdk') {
      readTransportMode = 'rest';
    }
    return restResult;
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

interface FirestoreRestValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  arrayValue?: {values?: FirestoreRestValue[]};
  mapValue?: {fields?: Record<string, FirestoreRestValue>};
}

interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

function decodeFirestoreValue(value: FirestoreRestValue): unknown {
  if ('nullValue' in value) return null;
  if (typeof value.booleanValue === 'boolean') return value.booleanValue;
  if (typeof value.integerValue === 'string') return Number(value.integerValue);
  if (typeof value.doubleValue === 'number') return value.doubleValue;
  if (typeof value.timestampValue === 'string') {
    const parsed = new Date(value.timestampValue);
    return Number.isNaN(parsed.getTime()) ? value.timestampValue : Timestamp.fromDate(parsed);
  }
  if (typeof value.stringValue === 'string') return value.stringValue;
  if (value.arrayValue) {
    return (value.arrayValue.values ?? []).map(decodeFirestoreValue);
  }
  if (value.mapValue) {
    return decodeFirestoreFields(value.mapValue.fields);
  }
  return null;
}

function decodeFirestoreFields(
  fields?: Record<string, FirestoreRestValue>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [key, val] of Object.entries(fields)) {
    out[key] = decodeFirestoreValue(val);
  }
  return out;
}

function firestoreRestBase(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firestoreProjectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents`;
}

async function getOptionalAuthHeader(explicitToken?: string | null): Promise<Record<string, string>> {
  const token =
    explicitToken ??
    (auth.currentUser
      ? await auth.currentUser.getIdToken().catch(() => null)
      : null);
  return token ? {Authorization: `Bearer ${token}`} : {};
}

/**
 * Authenticated HTTPS REST read fallback used when Firestore's WebChannel
 * stream stalls or fails (for example behind strict proxies or sandboxed
 * iframes). If direct browser calls to firestore.googleapis.com also fail
 * with network/timeout errors on the Express-hosted app, transparently falls
 * back to the same-origin `/api/firestore-read/*` route. All paths enforce
 * the exact same Firestore Security Rules via the caller's Firebase ID token.
 */
export async function fetchFirestoreDocRest<T>(
  documentPath: string,
  idToken?: string | null,
): Promise<T | null> {
  const segments = documentPath.split('/').filter(Boolean);
  const cleanPath = segments.map((segment) => encodeURIComponent(segment)).join('/');
  const headers = await getOptionalAuthHeader(idToken);

  const tryProxy = async (): Promise<T | null> => {
    if (segments.length !== 2) {
      throw new Error(`Invalid document path for proxy: ${documentPath}`);
    }
    const resp = await fetch(
      `/api/firestore-read/doc/${encodeURIComponent(segments[0])}/${encodeURIComponent(segments[1])}`,
      {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(12000),
      },
    );
    if (resp.status === 404) {
      return null;
    }
    if (!resp.ok) {
      const bodyText = await resp.text().catch(() => '');
      throw new Error(`Firestore proxy GET ${documentPath} failed (${resp.status}): ${bodyText}`);
    }
    const docJson = (await resp.json()) as FirestoreRestDocument;
    return decodeFirestoreFields(docJson.fields) as T;
  };

  if (readTransportMode === 'proxy' && canUseSameOriginReadProxy()) {
    try {
      return await tryProxy();
    } catch (proxyErr) {
      if (!isNetworkOrTimeoutError(proxyErr)) {
        throw proxyErr;
      }
      // Fall through and retry direct HTTPS once.
    }
  }

  try {
    const url = `${firestoreRestBase()}/${cleanPath}?key=${encodeURIComponent(firebaseWebApiKey)}`;
    const resp = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(10000),
    });
    if (resp.status === 404) {
      return null;
    }
    if (!resp.ok) {
      const bodyText = await resp.text().catch(() => '');
      throw new Error(`Firestore REST GET ${documentPath} failed (${resp.status}): ${bodyText}`);
    }
    const docJson = (await resp.json()) as FirestoreRestDocument;
    return decodeFirestoreFields(docJson.fields) as T;
  } catch (directErr) {
    if (canUseSameOriginReadProxy() && isNetworkOrTimeoutError(directErr) && segments.length === 2) {
      const proxied = await tryProxy();
      readTransportMode = 'proxy';
      return proxied;
    }
    throw directErr;
  }
}

export interface RestCollectionQueryOptions {
  orderByField?: string;
  orderByDirection?: 'ASCENDING' | 'DESCENDING';
  limitCount?: number;
  equalFilter?: {field: string; value: string};
  idToken?: string | null;
}

function decodeRestQueryRows<T extends {id: string}>(
  rows: Array<{document?: FirestoreRestDocument}>,
): T[] {
  return rows
    .filter((row): row is {document: FirestoreRestDocument} => Boolean(row.document))
    .map((row) => {
      const fullName = row.document.name ?? '';
      const id = fullName.split('/').pop() ?? '';
      return {
        id,
        ...decodeFirestoreFields(row.document.fields),
      } as T;
    });
}

export async function queryFirestoreCollectionRest<T extends {id: string}>(
  collectionId: string,
  options: RestCollectionQueryOptions = {},
): Promise<T[]> {
  const structuredQuery: Record<string, unknown> = {
    from: [{collectionId}],
  };
  if (options.equalFilter) {
    structuredQuery.where = {
      fieldFilter: {
        field: {fieldPath: options.equalFilter.field},
        op: 'EQUAL',
        value: {stringValue: options.equalFilter.value},
      },
    };
  }
  if (options.orderByField) {
    structuredQuery.orderBy = [
      {
        field: {fieldPath: options.orderByField},
        direction: options.orderByDirection ?? 'ASCENDING',
      },
    ];
  }
  if (typeof options.limitCount === 'number') {
    structuredQuery.limit = options.limitCount;
  }

  const authHeaders = await getOptionalAuthHeader(options.idToken);

  const tryProxy = async (): Promise<T[]> => {
    const resp = await fetch('/api/firestore-read/query', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        collectionId,
        ...(options.orderByField ? {orderByField: options.orderByField} : {}),
        ...(options.orderByDirection ? {orderByDirection: options.orderByDirection} : {}),
        ...(typeof options.limitCount === 'number' ? {limitCount: options.limitCount} : {}),
        ...(options.equalFilter ? {equalFilter: options.equalFilter} : {}),
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) {
      const bodyText = await resp.text().catch(() => '');
      throw new Error(`Firestore proxy query ${collectionId} failed (${resp.status}): ${bodyText}`);
    }
    const rows = (await resp.json()) as Array<{document?: FirestoreRestDocument}>;
    return decodeRestQueryRows<T>(rows);
  };

  if (readTransportMode === 'proxy' && canUseSameOriginReadProxy()) {
    try {
      return await tryProxy();
    } catch (proxyErr) {
      if (!isNetworkOrTimeoutError(proxyErr)) {
        throw proxyErr;
      }
      // Fall through and retry direct HTTPS once.
    }
  }

  try {
    const url = `${firestoreRestBase()}:runQuery?key=${encodeURIComponent(firebaseWebApiKey)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({structuredQuery}),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      const bodyText = await resp.text().catch(() => '');
      throw new Error(`Firestore REST query ${collectionId} failed (${resp.status}): ${bodyText}`);
    }
    const rows = (await resp.json()) as Array<{document?: FirestoreRestDocument}>;
    return decodeRestQueryRows<T>(rows);
  } catch (directErr) {
    if (canUseSameOriginReadProxy() && isNetworkOrTimeoutError(directErr)) {
      const proxied = await tryProxy();
      readTransportMode = 'proxy';
      return proxied;
    }
    throw directErr;
  }
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ReadTimeoutSentinelError()), 8000);
      }),
    ]);
  } catch (error) {
    const offlineOrSlow =
      error instanceof ReadTimeoutSentinelError ||
      (error instanceof Error && isNetworkOrTimeoutError(error));
    if (offlineOrSlow) {
      // 1) Verify whether direct HTTPS REST is reachable.
      try {
        const resp = await fetch(
          `${firestoreRestBase()}/test/connection?key=${encodeURIComponent(firebaseWebApiKey)}`,
          {method: 'GET', signal: AbortSignal.timeout(6000)},
        );
        if (resp.ok || resp.status === 404) {
          readTransportMode = 'rest';
          return;
        }
      } catch {
        // Direct REST unreachable from browser
      }
      // 2) Verify whether the same-origin Express read proxy can reach Firestore.
      if (canUseSameOriginReadProxy()) {
        try {
          const proxyResp = await fetch('/api/firestore-read/health', {
            method: 'GET',
            signal: AbortSignal.timeout(6000),
          });
          if (proxyResp.ok) {
            readTransportMode = 'proxy';
            return;
          }
        } catch {
          // Proxy unreachable too
        }
      }
      console.error('Please check your Firebase configuration. Firestore client is offline.');
    }
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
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
  if (
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('load failed')
  ) {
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
