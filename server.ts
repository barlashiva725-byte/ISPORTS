import express from 'express';
import type {Request, Response} from 'express';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {fileURLToPath} from 'url';
import {collectWorkspaceFiles} from './server/workspaceFiles.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads', 'certificates');
fs.mkdirSync(UPLOADS_DIR, {recursive: true});

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

const BOOTSTRAP_MAIN_ADMIN_EMAIL = 'barlashiva725@gmail.com';

// OAuth state and session stores anchored on globalThis across HMR/reloads
interface PendingOAuthState {
  nonceHash: string;
  redirectUri: string;
  createdAt: number;
}

interface GitHubSession {
  accessToken: string;
  login: string;
  avatarUrl: string;
  htmlUrl: string;
  expiresAt: number;
}

const MAX_PENDING_STATES = 1000;
const PENDING_STATE_TTL_MS = 10 * 60 * 1000;
const MAX_SESSIONS = 5000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const g = globalThis as typeof globalThis & {
  __isportsPendingStates?: Map<string, PendingOAuthState>;
  __isportsGitHubSessions?: Map<string, GitHubSession>;
};

const pendingStates: Map<string, PendingOAuthState> =
  g.__isportsPendingStates ?? (g.__isportsPendingStates = new Map());
const githubSessions: Map<string, GitHubSession> =
  g.__isportsGitHubSessions ?? (g.__isportsGitHubSessions = new Map());

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function purgeExpiredOAuthMaps(): void {
  const now = Date.now();
  for (const [key, val] of pendingStates) {
    if (now - val.createdAt > PENDING_STATE_TTL_MS) {
      pendingStates.delete(key);
    }
  }
  for (const [key, val] of githubSessions) {
    if (now > val.expiresAt) {
      githubSessions.delete(key);
    }
  }
}

function getAppOriginAndUrl(req?: Request): {appUrl: string; origin: string} {
  const envAppUrl = (process.env['APP_URL'] || '').trim().replace(/\/+$/, '');
  if (envAppUrl) {
    try {
      return {appUrl: envAppUrl, origin: new URL(envAppUrl).origin};
    } catch {
      // Fallback to request headers if env var is malformed
    }
  }
  if (req) {
    const xfHost = req.get('x-forwarded-host') || req.get('host');
    const xfProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    if (xfHost) {
      const origin = `${xfProto}://${xfHost}`;
      return {appUrl: origin, origin};
    }
  }
  return {appUrl: '', origin: ''};
}

function isSameOriginMutation(req: Request): boolean {
  const originHeader = req.get('origin');
  const {origin: appOrigin} = getAppOriginAndUrl(req);
  if (!originHeader || !appOrigin) {
    return false;
  }
  try {
    return new URL(originHeader).origin === appOrigin;
  } catch {
    return false;
  }
}

function renderOAuthCallbackHtml(params: {
  ok: boolean;
  errorMessage?: string;
}): string {
  const payload = params.ok
    ? JSON.stringify({type: 'OAUTH_AUTH_SUCCESS'})
    : JSON.stringify({
        type: 'OAUTH_AUTH_ERROR',
        error: params.errorMessage || 'GitHub authentication failed.',
      });

  const safeText = (params.errorMessage || 'GitHub authentication completed.')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>iSPORTS GitHub Authorization</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:420px;background:#1e293b;border:1px solid #334155;border-radius:12px;padding:24px;text-align:center;">
    <h1 style="margin:0 0 8px;font-size:18px;">${
      params.ok ? 'GitHub Connected to iSPORTS' : 'GitHub Connection Error'
    }</h1>
    <p style="margin:0 0 16px;font-size:13px;color:#cbd5e1;">${
      params.ok
        ? 'You can close this window and return to the iSPORTS Admin Settings tab.'
        : safeText
    }</p>
    <button onclick="window.close()" style="padding:8px 16px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">Close Window</button>
  </div>
  <script>
    (function () {
      var data = ${payload};
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage(data, window.location.origin);
        } catch (e) {}
      }
      setTimeout(function () {
        try { window.close(); } catch (e) {}
      }, ${params.ok ? 400 : 2500});
    })();
  </script>
</body>
</html>`;
}

function normalizeFirestoreDatabaseId(raw?: string | null): string {
  const cleaned = (raw ?? '').trim().replace(/^['"]|['"]$/g, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'default') {
    return '(default)';
  }
  return cleaned;
}

function readFirebaseConfig(): {apiKey: string; projectId: string; databaseId: string} {
  const envApiKey = (process.env.VITE_FIREBASE_API_KEY || '').trim();
  const envAuthDomain = (process.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const envProjectId = (process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const envAppId = (process.env.VITE_FIREBASE_APP_ID || '').trim();
  if (envApiKey && envAuthDomain && envProjectId && envAppId) {
    return {
      apiKey: envApiKey,
      projectId: envProjectId,
      databaseId: normalizeFirestoreDatabaseId(process.env.VITE_FIREBASE_DATABASE_ID),
    };
  }
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
      return {
        apiKey: parsed.apiKey || '',
        projectId: parsed.projectId || '',
        databaseId: normalizeFirestoreDatabaseId(
          parsed.firestoreDatabaseId || 'ai-studio-a5fcb547-c97b-4090-9ea0-13a2a7c1f4f1',
        ),
      };
    }
  } catch {
    // Ignore read error
  }
  return {apiKey: '', projectId: '', databaseId: 'ai-studio-a5fcb547-c97b-4090-9ea0-13a2a7c1f4f1'};
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

async function verifyFirebaseBearerToken(
  authHeader: string | undefined,
): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  const {apiKey} = readFirebaseConfig();
  if (!idToken || !apiKey) {
    return null;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken}),
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!resp.ok) {
      return null;
    }
    const data = (await resp.json()) as {
      users?: Array<{localId?: string; email?: string; emailVerified?: boolean}>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) {
      return null;
    }
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      idToken,
    };
  } catch {
    return null;
  }
}

interface FirestoreDocResponse {
  fields?: Record<
    string,
    {
      stringValue?: string;
      booleanValue?: boolean;
      mapValue?: {fields?: Record<string, {booleanValue?: boolean}>};
    }
  >;
}

async function fetchFirestoreDocAsCaller(
  collectionPath: string,
  docId: string,
  idToken: string,
): Promise<FirestoreDocResponse | null> {
  const {projectId, databaseId} = readFirebaseConfig();
  if (!projectId || !/^[a-zA-Z0-9_\-]+$/.test(docId)) {
    return null;
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${collectionPath}/${encodeURIComponent(docId)}`;
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {Authorization: `Bearer ${idToken}`},
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      return null;
    }
    return (await resp.json()) as FirestoreDocResponse;
  } catch {
    return null;
  }
}

async function authorizeMainAdmin(user: VerifiedFirebaseUser): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email.toLowerCase() === BOOTSTRAP_MAIN_ADMIN_EMAIL) {
    return true;
  }
  const adminDoc = await fetchFirestoreDocAsCaller('admins', user.uid, user.idToken);
  return Boolean(adminDoc);
}

async function authorizeCertificateUploader(user: VerifiedFirebaseUser): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (await authorizeMainAdmin(user)) {
    return true;
  }

  const bindingDoc = await fetchFirestoreDocAsCaller('sub_admin_bindings', user.uid, user.idToken);
  const accountId = bindingDoc?.fields?.accountId?.stringValue;
  if (!accountId) {
    return false;
  }

  const subAdminDoc = await fetchFirestoreDocAsCaller('sub_admin_accounts', accountId, user.idToken);
  if (!subAdminDoc?.fields) {
    return false;
  }

  const isActive = subAdminDoc.fields.isActive?.booleanValue === true;
  const assignedEmail = (subAdminDoc.fields.assignedEmail?.stringValue || '').toLowerCase();
  const canUpload =
    subAdminDoc.fields.permissions?.mapValue?.fields?.canUploadCertificates?.booleanValue === true;

  return isActive && assignedEmail === user.email.toLowerCase() && canUpload;
}

function detectValidImageExtension(buffer: Buffer): '.jpg' | '.png' | '.webp' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return '.png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

async function githubApiRequest<T>(
  endpoint: string,
  accessToken: string,
  options: {method?: string; body?: unknown} = {},
): Promise<{ok: boolean; status: number; data: T}> {
  const resp = await fetch(`https://api.github.com${endpoint}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'iSPORTS-Platform',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? {'Content-Type': 'application/json'} : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const text = await resp.text();
  let parsed: unknown = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {message: text};
  }
  return {ok: resp.ok, status: resp.status, data: parsed as T};
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use(express.json({limit: '6mb'}));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok'});
  });

  // Trusted server clock endpoint for countdowns and 45-minute correction window
  app.get('/api/server-time', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({serverTimeMs: Date.now()});
  });

  // =========================================================================
  // Same-Origin Read-Only Firestore Fallback Proxy
  // Used ONLY when a browser cannot reach firestore.googleapis.com directly
  // (e.g., proxied preview iframes, mobile carrier drops, or browser shields).
  // Forwards the caller's Firebase ID token verbatim so Firestore Security
  // Rules are enforced identically on every request (no Admin SDK bypass).
  // =========================================================================
  const PROXY_PUBLIC_QUERY_COLLECTIONS = new Set([
    'sports',
    'events',
    'matches',
    'scores',
    'brackets',
    'institutions',
    'app_settings',
  ]);
  const PROXY_AUTH_QUERY_COLLECTIONS = new Set([
    'sub_admin_accounts',
    'incharge_accounts',
  ]);
  const PROXY_AUTH_DOC_COLLECTIONS = new Set([
    'users',
    'admins',
    'sub_admin_bindings',
    'incharge_bindings',
    'sub_admin_accounts',
    'incharge_accounts',
  ]);
  const SAFE_FIELD_RE = /^[a-zA-Z0-9_]{1,64}$/;
  const SAFE_DOC_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;

  function firestoreRestDocsBase(): {base: string; apiKey: string} | null {
    const {apiKey, projectId, databaseId} = readFirebaseConfig();
    if (!projectId || !databaseId || !apiKey) {
      return null;
    }
    return {
      base: `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`,
      apiKey,
    };
  }

  function extractBearerHeader(req: Request): Record<string, string> {
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ') && header.length > 10 && header.length < 4096) {
      return {Authorization: header};
    }
    return {};
  }

  app.get('/api/firestore-read/health', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = firestoreRestDocsBase();
    if (!cfg) {
      res.status(503).json({ok: false, error: 'Firebase configuration missing.'});
      return;
    }
    try {
      const resp = await fetch(
        `${cfg.base}/test/connection?key=${encodeURIComponent(cfg.apiKey)}`,
        {method: 'GET', signal: AbortSignal.timeout(8000)},
      );
      if (resp.ok || resp.status === 404) {
        res.json({ok: true});
        return;
      }
      res.status(502).json({ok: false, status: resp.status});
    } catch {
      res.status(502).json({ok: false, error: 'Firestore backend unreachable from server.'});
    }
  });

  app.get('/api/firestore-read/doc/:collection/:docId', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const collectionId = typeof req.params.collection === 'string' ? req.params.collection : '';
    const docId = typeof req.params.docId === 'string' ? req.params.docId : '';
    if (!PROXY_AUTH_DOC_COLLECTIONS.has(collectionId) || !SAFE_DOC_ID_RE.test(docId)) {
      res.status(400).json({error: 'Invalid collection or document identifier.'});
      return;
    }
    const authHeaders = extractBearerHeader(req);
    if (!authHeaders.Authorization) {
      res.status(401).json({error: 'Authentication token required.'});
      return;
    }
    const cfg = firestoreRestDocsBase();
    if (!cfg) {
      res.status(503).json({error: 'Firebase configuration missing.'});
      return;
    }
    try {
      const resp = await fetch(
        `${cfg.base}/${encodeURIComponent(collectionId)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: 'GET',
          headers: authHeaders,
          signal: AbortSignal.timeout(12000),
        },
      );
      const bodyText = await resp.text();
      res.status(resp.status).type('application/json').send(bodyText);
    } catch {
      res.status(502).json({error: 'Upstream Firestore read failed.'});
    }
  });

  app.post('/api/firestore-read/query', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as {
      collectionId?: unknown;
      orderByField?: unknown;
      orderByDirection?: unknown;
      limitCount?: unknown;
      equalFilter?: {field?: unknown; value?: unknown};
    };
    const collectionId = typeof body?.collectionId === 'string' ? body.collectionId : '';
    const isPublic = PROXY_PUBLIC_QUERY_COLLECTIONS.has(collectionId);
    const isAuthOnly = PROXY_AUTH_QUERY_COLLECTIONS.has(collectionId);
    if (!isPublic && !isAuthOnly) {
      res.status(400).json({error: 'Collection is not permitted via read proxy.'});
      return;
    }

    const authHeaders = extractBearerHeader(req);
    if (isAuthOnly && !authHeaders.Authorization) {
      res.status(401).json({error: 'Authentication token required.'});
      return;
    }

    const structuredQuery: Record<string, unknown> = {
      from: [{collectionId}],
    };
    if (body.equalFilter !== undefined) {
      const ef = body.equalFilter;
      if (
        !ef ||
        typeof ef !== 'object' ||
        typeof ef.field !== 'string' ||
        !SAFE_FIELD_RE.test(ef.field) ||
        typeof ef.value !== 'string' ||
        ef.value.length > 160
      ) {
        res.status(400).json({error: 'Invalid filter parameter.'});
        return;
      }
      structuredQuery.where = {
        fieldFilter: {
          field: {fieldPath: ef.field},
          op: 'EQUAL',
          value: {stringValue: ef.value},
        },
      };
    }
    if (body.orderByField !== undefined) {
      if (typeof body.orderByField !== 'string' || !SAFE_FIELD_RE.test(body.orderByField)) {
        res.status(400).json({error: 'Invalid orderBy field.'});
        return;
      }
      const dir = body.orderByDirection === 'DESCENDING' ? 'DESCENDING' : 'ASCENDING';
      structuredQuery.orderBy = [
        {
          field: {fieldPath: body.orderByField},
          direction: dir,
        },
      ];
    }
    if (body.limitCount !== undefined) {
      const lim = Number(body.limitCount);
      if (!Number.isInteger(lim) || lim < 1 || lim > 200) {
        res.status(400).json({error: 'Invalid limit value.'});
        return;
      }
      structuredQuery.limit = lim;
    } else {
      structuredQuery.limit = 150;
    }

    const cfg = firestoreRestDocsBase();
    if (!cfg) {
      res.status(503).json({error: 'Firebase configuration missing.'});
      return;
    }
    try {
      const resp = await fetch(`${cfg.base}:runQuery?key=${encodeURIComponent(cfg.apiKey)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({structuredQuery}),
        signal: AbortSignal.timeout(12000),
      });
      const bodyText = await resp.text();
      res.status(resp.status).type('application/json').send(bodyText);
    } catch {
      res.status(502).json({error: 'Upstream Firestore query failed.'});
    }
  });

  // =========================================================================
  // GitHub OAuth 2.0 & Private Repository Push Routes
  // =========================================================================
  app.get('/api/auth/status', (req: Request, res: Response) => {
    purgeExpiredOAuthMaps();
    const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['GITHUB_CLIENT_SECRET'] || '').trim();
    const {appUrl} = getAppOriginAndUrl(req);
    const sid = typeof req.cookies?.isports_gh_session === 'string' ? req.cookies.isports_gh_session : '';
    const session = sid ? githubSessions.get(sid) : undefined;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: Boolean(clientId && clientSecret),
      missingClientId: !clientId,
      missingClientSecret: !clientSecret,
      callbackUrl: appUrl ? `${appUrl}/auth/callback` : '/auth/callback',
      connected: Boolean(session),
      user: session
        ? {
            login: session.login,
            avatarUrl: session.avatarUrl,
            htmlUrl: session.htmlUrl,
          }
        : null,
    });
  });

  app.get('/api/auth/url', (req: Request, res: Response) => {
    purgeExpiredOAuthMaps();
    const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['GITHUB_CLIENT_SECRET'] || '').trim();
    if (!clientId || !clientSecret) {
      res.status(500).json({
        error:
          'GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET is not configured yet. Add both secrets in AI Studio Settings > Secrets first.',
      });
      return;
    }

    const {appUrl} = getAppOriginAndUrl(req);
    if (!appUrl) {
      res.status(500).json({error: 'APP_URL could not be resolved for OAuth callback.'});
      return;
    }

    if (pendingStates.size >= MAX_PENDING_STATES) {
      const oldestKey = pendingStates.keys().next().value;
      if (oldestKey) pendingStates.delete(oldestKey);
    }

    const state = crypto.randomBytes(32).toString('hex');
    const nonce = crypto.randomBytes(32).toString('hex');
    const redirectUri = `${appUrl}/auth/callback`;

    pendingStates.set(state, {
      nonceHash: sha256Hex(nonce),
      redirectUri,
      createdAt: Date.now(),
    });

    res.cookie('oauth_nonce', nonce, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/callback',
      maxAge: PENDING_STATE_TTL_MS,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'repo read:user',
      state,
    });

    res.json({url: `https://github.com/login/oauth/authorize?${params.toString()}`});
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    purgeExpiredOAuthMaps();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
    if (errorParam) {
      res
        .status(400)
        .send(renderOAuthCallbackHtml({ok: false, errorMessage: `GitHub denied access: ${errorParam}`}));
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const nonceCookie = typeof req.cookies?.oauth_nonce === 'string' ? req.cookies.oauth_nonce : '';

    res.clearCookie('oauth_nonce', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/callback',
    });

    if (!code || !state || !nonceCookie) {
      res
        .status(400)
        .send(renderOAuthCallbackHtml({ok: false, errorMessage: 'Missing OAuth state or verification cookie.'}));
      return;
    }

    const pending = pendingStates.get(state);
    pendingStates.delete(state);

    if (!pending || Date.now() - pending.createdAt > PENDING_STATE_TTL_MS) {
      res
        .status(403)
        .send(renderOAuthCallbackHtml({ok: false, errorMessage: 'OAuth state expired. Please retry.'}));
      return;
    }

    const incomingHashBuf = Buffer.from(sha256Hex(nonceCookie), 'utf8');
    const expectedHashBuf = Buffer.from(pending.nonceHash, 'utf8');
    if (
      incomingHashBuf.length !== expectedHashBuf.length ||
      !crypto.timingSafeEqual(incomingHashBuf, expectedHashBuf)
    ) {
      res
        .status(403)
        .send(renderOAuthCallbackHtml({ok: false, errorMessage: 'Invalid OAuth browser nonce.'}));
      return;
    }

    const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['GITHUB_CLIENT_SECRET'] || '').trim();
    if (!clientId || !clientSecret) {
      res
        .status(500)
        .send(renderOAuthCallbackHtml({ok: false, errorMessage: 'GitHub OAuth server secrets are missing.'}));
      return;
    }

    try {
      const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'iSPORTS-Platform',
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: pending.redirectUri,
        }).toString(),
        signal: AbortSignal.timeout(10000),
      });

      const tokenJson = (await tokenResp.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenJson.access_token) {
        res.status(400).send(
          renderOAuthCallbackHtml({
            ok: false,
            errorMessage: tokenJson.error_description || tokenJson.error || 'Token exchange failed.',
          }),
        );
        return;
      }

      const userRes = await githubApiRequest<{
        login?: string;
        avatar_url?: string;
        html_url?: string;
      }>('/user', tokenJson.access_token);

      if (!userRes.ok || !userRes.data.login) {
        res.status(400).send(
          renderOAuthCallbackHtml({
            ok: false,
            errorMessage: 'Connected token could not read GitHub profile.',
          }),
        );
        return;
      }

      if (githubSessions.size >= MAX_SESSIONS) {
        const oldest = githubSessions.keys().next().value;
        if (oldest) githubSessions.delete(oldest);
      }

      const sessionId = crypto.randomBytes(32).toString('hex');
      githubSessions.set(sessionId, {
        accessToken: tokenJson.access_token,
        login: userRes.data.login,
        avatarUrl: userRes.data.avatar_url || '',
        htmlUrl: userRes.data.html_url || '',
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      res.cookie('isports_gh_session', sessionId, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
        maxAge: SESSION_TTL_MS,
      });

      res.status(200).send(renderOAuthCallbackHtml({ok: true}));
    } catch (err) {
      console.error('GitHub OAuth callback error:', err);
      res
        .status(500)
        .send(renderOAuthCallbackHtml({ok: false, errorMessage: 'Failed to connect GitHub account.'}));
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Invalid request origin.'});
      return;
    }
    const sid = typeof req.cookies?.isports_gh_session === 'string' ? req.cookies.isports_gh_session : '';
    if (sid) {
      githubSessions.delete(sid);
    }
    res.clearCookie('isports_gh_session', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
    res.json({ok: true});
  });

  // Push complete iSPORTS source code to a strictly PRIVATE GitHub repository
  app.post('/api/github/push-private', async (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin push requests are blocked.'});
      return;
    }

    const verifiedAdmin = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedAdmin || !(await authorizeMainAdmin(verifiedAdmin))) {
      res.status(403).json({error: 'Main Administrator sign-in is required to push to GitHub.'});
      return;
    }

    purgeExpiredOAuthMaps();
    const sid = typeof req.cookies?.isports_gh_session === 'string' ? req.cookies.isports_gh_session : '';
    const session = sid ? githubSessions.get(sid) : undefined;
    if (!session) {
      res.status(401).json({error: 'Connect your GitHub account first before pushing.'});
      return;
    }

    const body = req.body as {repoName?: string; description?: string};
    const rawRepoName = typeof body?.repoName === 'string' ? body.repoName.trim() : 'isports-platform';
    const repoName = rawRepoName || 'isports-platform';
    if (!/^[a-zA-Z0-9._-]{1,100}$/.test(repoName)) {
      res.status(400).json({
        error: 'Repository name may only contain letters, numbers, dots, hyphens, and underscores.',
      });
      return;
    }
    const description =
      typeof body?.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 240)
        : 'iSPORTS — Sports Event Management, Registration & Live Scoring Platform';

    try {
      const owner = session.login;
      const checkRepo = await githubApiRequest<{
        full_name?: string;
        html_url?: string;
        private?: boolean;
        default_branch?: string;
        message?: string;
      }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`, session.accessToken);

      let defaultBranch = 'main';
      let repoHtmlUrl = '';
      let repoFullName = `${owner}/${repoName}`;

      if (checkRepo.status === 404) {
        const created = await githubApiRequest<{
          full_name?: string;
          html_url?: string;
          private?: boolean;
          default_branch?: string;
          message?: string;
        }>('/user/repos', session.accessToken, {
          method: 'POST',
          body: {
            name: repoName,
            description,
            private: true,
            auto_init: true,
          },
        });
        if (!created.ok || !created.data.html_url) {
          res.status(400).json({
            error: created.data.message || 'Could not create private repository on GitHub.',
          });
          return;
        }
        defaultBranch = created.data.default_branch || 'main';
        repoHtmlUrl = created.data.html_url;
        repoFullName = created.data.full_name || repoFullName;
      } else if (checkRepo.ok) {
        if (!checkRepo.data.private) {
          res.status(400).json({
            error: `Repository "${repoName}" already exists in Public mode. Choose a new repository name to guarantee Private mode.`,
          });
          return;
        }
        defaultBranch = checkRepo.data.default_branch || 'main';
        repoHtmlUrl = checkRepo.data.html_url || `https://github.com/${repoFullName}`;
        repoFullName = checkRepo.data.full_name || repoFullName;
      } else {
        res.status(400).json({
          error: checkRepo.data.message || 'Failed to inspect target GitHub repository.',
        });
        return;
      }

      // Ensure branch head exists (in case user pre-created an empty private repo without commits)
      let refRes = await githubApiRequest<{object?: {sha?: string}}>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/ref/heads/${encodeURIComponent(defaultBranch)}`,
        session.accessToken,
      );
      if (!refRes.ok || !refRes.data.object?.sha) {
        const initRes = await githubApiRequest<{commit?: {sha?: string}}>(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents/README.md`,
          session.accessToken,
          {
            method: 'PUT',
            body: {
              message: 'chore: initialize repository',
              content: Buffer.from(`# ${repoName}\n\n${description}\n`, 'utf8').toString('base64'),
              branch: defaultBranch,
            },
          },
        );
        if (!initRes.ok) {
          res.status(400).json({error: 'Unable to initialize branch on empty private repository.'});
          return;
        }
        refRes = await githubApiRequest<{object?: {sha?: string}}>(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/ref/heads/${encodeURIComponent(defaultBranch)}`,
          session.accessToken,
        );
      }

      const parentSha = refRes.data.object?.sha;
      if (!parentSha) {
        res.status(500).json({error: 'Could not resolve repository HEAD commit SHA.'});
        return;
      }

      const workspaceFiles = collectWorkspaceFiles(__dirname);
      if (workspaceFiles.length === 0) {
        res.status(400).json({error: 'No workspace source files found to push.'});
        return;
      }

      // Upload blobs in small concurrent batches to avoid rate throttling
      const treeEntries: Array<{path: string; mode: '100644'; type: 'blob'; sha: string}> = [];
      const BATCH_SIZE = 8;
      for (let i = 0; i < workspaceFiles.length; i += BATCH_SIZE) {
        const chunk = workspaceFiles.slice(i, i + BATCH_SIZE);
        const createdBlobs = await Promise.all(
          chunk.map(async (f) => {
            const blobRes = await githubApiRequest<{sha?: string; message?: string}>(
              `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/blobs`,
              session.accessToken,
              {
                method: 'POST',
                body: {
                  content: f.contentBase64,
                  encoding: 'base64',
                },
              },
            );
            if (!blobRes.ok || !blobRes.data.sha) {
              throw new Error(blobRes.data.message || `Failed uploading blob for ${f.repoPath}`);
            }
            return {
              path: f.repoPath,
              mode: '100644' as const,
              type: 'blob' as const,
              sha: blobRes.data.sha,
            };
          }),
        );
        treeEntries.push(...createdBlobs);
      }

      const treeRes = await githubApiRequest<{sha?: string; message?: string}>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/trees`,
        session.accessToken,
        {
          method: 'POST',
          body: {tree: treeEntries},
        },
      );
      if (!treeRes.ok || !treeRes.data.sha) {
        res.status(500).json({error: treeRes.data.message || 'Failed to create Git tree.'});
        return;
      }

      const commitRes = await githubApiRequest<{sha?: string; message?: string}>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/commits`,
        session.accessToken,
        {
          method: 'POST',
          body: {
            message: 'feat: push iSPORTS platform snapshot (private repository)',
            tree: treeRes.data.sha,
            parents: [parentSha],
          },
        },
      );
      if (!commitRes.ok || !commitRes.data.sha) {
        res.status(500).json({error: commitRes.data.message || 'Failed to create Git commit.'});
        return;
      }

      const updateRefRes = await githubApiRequest<{ref?: string; message?: string}>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/refs/heads/${encodeURIComponent(defaultBranch)}`,
        session.accessToken,
        {
          method: 'PATCH',
          body: {sha: commitRes.data.sha, force: true},
        },
      );
      if (!updateRefRes.ok) {
        res.status(500).json({error: updateRefRes.data.message || 'Failed to update branch ref.'});
        return;
      }

      res.json({
        ok: true,
        private: true,
        fullName: repoFullName,
        repoUrl: repoHtmlUrl,
        branch: defaultBranch,
        filesCount: treeEntries.length,
        commitSha: commitRes.data.sha,
      });
    } catch (err) {
      console.error('GitHub push error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to push iSPORTS to private repository.',
      });
    }
  });

  // Upload winner certificate photo (Main Admin or authorized Sub-Admin via Firebase ID token + Firestore RBAC)
  app.post('/api/certificates/upload', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!verified || !verified.emailVerified) {
        res.status(401).json({error: 'Valid verified authentication token is required.'});
        return;
      }

      const authorized = await authorizeCertificateUploader(verified);
      if (!authorized) {
        res.status(403).json({
          error: 'Only Main Admin or certificate-authorized Sub-Admin may upload certificates.',
        });
        return;
      }

      const body = req.body as {
        mimeType?: string;
        dataBase64?: string;
      };

      const mimeType = typeof body?.mimeType === 'string' ? body.mimeType : '';
      const rawBase64 = typeof body?.dataBase64 === 'string' ? body.dataBase64 : '';

      const extMap: Record<string, '.jpg' | '.png' | '.webp'> = {
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
      };
      const claimedExt = extMap[mimeType.toLowerCase()];
      if (!claimedExt) {
        res.status(400).json({error: 'Only JPEG, PNG, or WebP certificate images are supported.'});
        return;
      }

      const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({error: 'Certificate image must be between 1 byte and 4 MB.'});
        return;
      }

      const detectedExt = detectValidImageExtension(buffer);
      if (!detectedExt || detectedExt !== claimedExt) {
        res.status(400).json({error: 'Invalid or mismatched image binary payload.'});
        return;
      }

      const fileName = `cert_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${detectedExt}`;
      const targetPath = path.join(UPLOADS_DIR, fileName);
      fs.writeFileSync(targetPath, buffer);

      res.json({
        imageUrl: `/api/uploads/${fileName}`,
        sizeBytes: buffer.length,
      });
    } catch (err) {
      console.error('Certificate upload error:', err);
      res.status(500).json({error: 'Failed to store certificate image.'});
    }
  });

  // Serve stored certificate images safely
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const rawName = req.params.filename || '';
    if (!/^[a-zA-Z0-9_.\-]+$/.test(rawName)) {
      res.status(400).json({error: 'Invalid filename.'});
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, rawName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({error: 'Certificate file not found.'});
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    // HMR is disabled in this proxied runtime; serve /@vite/client without opening a WebSocket
    // while preserving CSS style injection and createHotContext exports.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
const { HTMLElement = class {} } = globalThis;
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`iSPORTS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
