// Sign in with GitHub for the editor. Everything else on new.bonney.cc is
// static files: only /auth/* reaches this script (run_worker_first in
// wrangler.jsonc).
//
// A GitHub App's web flow, with PKCE:
//   GET  /auth/login     → GitHub's sign-in page, with a one-time state
//   GET  /auth/callback  → trades the code for tokens, checks the account,
//                          and keeps the tokens in an encrypted cookie
//   POST /auth/token     → gives the page a current access token,
//                          refreshing it when it's about to expire
//   POST /auth/logout    → revokes the token and drops the cookie
//
// Nothing is stored on the server. The client secret and the refresh token
// never reach the page; the cookie is HttpOnly, limited to /auth, and
// encrypted with a key derived from the client secret. The page holds only
// the access token, in memory: it lasts eight hours and can reach only the
// repositories the app is installed on.
//
// Settings: GITHUB_CLIENT_ID and ALLOWED_LOGINS (comma-separated GitHub
// usernames) in wrangler.jsonc; GITHUB_CLIENT_SECRET as a wrangler secret.

const SESSION_COOKIE = '__Secure-editor-session';
const LOGIN_COOKIE = '__Secure-editor-login';
const LOGIN_TTL = 10 * 60; // seconds to finish signing in
const REFRESH_EARLY_MS = 5 * 60 * 1000; // refresh this long before expiry
const USER_AGENT = 'bonney.cc editor';

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        try {
            if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
                return url.pathname === '/auth/callback' || url.pathname === '/auth/login'
                    ? back(url, 'auth-error=config')
                    : json({ error: 'not-configured' }, 503);
            }
            switch (`${request.method} ${url.pathname}`) {
                case 'GET /auth/login': return login(url, env);
                case 'GET /auth/callback': return callback(request, url, env);
                case 'POST /auth/token': return sameOrigin(request, url) ? token(request, env) : forbidden();
                case 'POST /auth/logout': return sameOrigin(request, url) ? logout(request, env) : forbidden();
                default: return json({ error: 'not-found' }, 404);
            }
        } catch (err) {
            console.error(err);
            return url.pathname === '/auth/callback' ? back(url, 'auth-error=github') : json({ error: 'server' }, 502);
        }
    },
};

// ---------------------------------------------------------------------------
// Routes

async function login(url, env) {
    const state = b64url(random(24));
    const verifier = b64url(random(32));
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc(verifier))));
    const authorize = new URL('https://github.com/login/oauth/authorize');
    authorize.search = new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        redirect_uri: `${url.origin}/auth/callback`,
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        allow_signup: 'false',
    });
    const sealed = await seal(env, 'login', { state, verifier, exp: Date.now() + LOGIN_TTL * 1000 });
    // Lax, not Strict: the callback is a navigation from github.com.
    return redirect(authorize.href, [cookie(LOGIN_COOKIE, sealed, { path: '/auth/callback', maxAge: LOGIN_TTL, sameSite: 'Lax' })]);
}

async function callback(request, url, env) {
    const clearLogin = cookie(LOGIN_COOKIE, '', { path: '/auth/callback', maxAge: 0, sameSite: 'Lax' });
    const fail = (code) => back(url, `auth-error=${code}`, [clearLogin]);

    if (url.searchParams.get('error') === 'access_denied') return fail('denied');
    const code = url.searchParams.get('code');
    const pending = await unseal(env, 'login', readCookie(request, LOGIN_COOKIE));
    if (!code || !pending || pending.exp < Date.now() || !equal(pending.state, url.searchParams.get('state') ?? '')) {
        return fail('expired');
    }

    const tokens = await githubToken(env, {
        code,
        redirect_uri: `${url.origin}/auth/callback`,
        code_verifier: pending.verifier,
    });
    if (!tokens) return fail('github');

    const user = await githubAPI('/user', { token: tokens.access_token });
    const allowed = String(env.ALLOWED_LOGINS ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
    if (!user?.login || !allowed.includes(user.login.toLowerCase())) {
        await revoke(env, tokens.access_token);
        return fail('account');
    }

    const session = sessionFrom(tokens, user.login);
    return back(url, 'signed-in', [clearLogin, await sessionCookie(env, session)]);
}

async function token(request, env) {
    let session = await unseal(env, 'session', readCookie(request, SESSION_COOKIE));
    if (!session) return json({ error: 'signed-out' }, 401);

    const headers = [];
    if (session.ae && session.ae - Date.now() < REFRESH_EARLY_MS) {
        if (!session.r || (session.re && session.re < Date.now())) return json({ error: 'signed-out' }, 401);
        const tokens = await githubToken(env, { grant_type: 'refresh_token', refresh_token: session.r });
        // A refresh token works once. If two tabs refresh together, one of
        // them loses: it reports signed-out but leaves the winner's cookie.
        if (!tokens) return json({ error: 'signed-out' }, 401);
        session = sessionFrom(tokens, session.l);
        headers.push(await sessionCookie(env, session));
    }
    return json({ token: session.a, expiresAt: session.ae, login: session.l }, 200, headers);
}

async function logout(request, env) {
    const session = await unseal(env, 'session', readCookie(request, SESSION_COOKIE));
    if (session) await revoke(env, session.a);
    return json({ ok: true }, 200, [cookie(SESSION_COOKIE, '', { path: '/auth', maxAge: 0 })]);
}

// ---------------------------------------------------------------------------
// GitHub

// Trades a code or a refresh token for tokens; null if GitHub says no.
async function githubToken(env, params) {
    const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, ...params }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.access_token) {
        console.warn('GitHub token request failed', res.status, data?.error);
        return null;
    }
    return data;
}

async function githubAPI(path, { token, method = 'GET', body, basic } = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
        method,
        headers: {
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': USER_AGENT,
            Authorization: basic ? `Basic ${btoa(basic)}` : `Bearer ${token}`,
            ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    return res.status === 204 ? {} : res.json().catch(() => null);
}

async function revoke(env, accessToken) {
    if (!accessToken) return;
    await githubAPI(`/applications/${env.GITHUB_CLIENT_ID}/token`, {
        method: 'DELETE',
        body: { access_token: accessToken },
        basic: `${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`,
    }).catch(() => {});
}

// a/ae: access token and when it expires (null if it doesn't);
// r/re: refresh token and when it expires; l: GitHub username.
function sessionFrom(tokens, login) {
    const now = Date.now();
    return {
        a: tokens.access_token,
        ae: tokens.expires_in ? now + tokens.expires_in * 1000 : null,
        r: tokens.refresh_token ?? null,
        re: tokens.refresh_token_expires_in ? now + tokens.refresh_token_expires_in * 1000 : null,
        l: login,
    };
}

async function sessionCookie(env, session) {
    const maxAge = session.re ? Math.floor((session.re - Date.now()) / 1000) : 180 * 24 * 60 * 60;
    return cookie(SESSION_COOKIE, await seal(env, 'session', session), { path: '/auth', maxAge });
}

// ---------------------------------------------------------------------------
// Cookies, sealed with AES-GCM under a key derived from the client secret.
// The purpose is bound in as associated data, so a login cookie can't stand
// in for a session cookie.

const keys = new Map();
function cookieKey(secret) {
    if (!keys.has(secret)) {
        keys.set(secret, crypto.subtle.importKey('raw', enc(secret), 'HKDF', false, ['deriveKey']).then((base) =>
            crypto.subtle.deriveKey(
                { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc('new.bonney.cc editor cookies v1') },
                base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])));
    }
    return keys.get(secret);
}

async function seal(env, purpose, value) {
    const iv = random(12);
    const data = new Uint8Array(await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: enc(purpose) },
        await cookieKey(env.GITHUB_CLIENT_SECRET), enc(JSON.stringify(value))));
    const joined = new Uint8Array(iv.length + data.length);
    joined.set(iv);
    joined.set(data, iv.length);
    return b64url(joined);
}

async function unseal(env, purpose, sealed) {
    if (!sealed) return null;
    try {
        const joined = fromB64url(sealed);
        const plain = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: joined.slice(0, 12), additionalData: enc(purpose) },
            await cookieKey(env.GITHUB_CLIENT_SECRET), joined.slice(12));
        return JSON.parse(new TextDecoder().decode(plain));
    } catch {
        return null;
    }
}

function cookie(name, value, { path, maxAge, sameSite = 'Strict' }) {
    return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=${sameSite}`;
}

function readCookie(request, name) {
    for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
        const i = part.indexOf('=');
        if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
    }
    return null;
}

// ---------------------------------------------------------------------------
// Responses

const SECURITY_HEADERS = {
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Strict-Transport-Security': 'max-age=63072000',
};

function respond(body, status, extra, cookies = []) {
    const headers = new Headers({ ...SECURITY_HEADERS, ...extra });
    for (const c of cookies) headers.append('Set-Cookie', c);
    return new Response(body, { status, headers });
}

const json = (data, status, cookies) => respond(JSON.stringify(data), status, { 'Content-Type': 'application/json' }, cookies);
const redirect = (location, cookies) => respond(null, 303, { Location: location }, cookies);
const back = (url, query, cookies) => redirect(`${url.origin}/?${query}`, cookies);
const forbidden = () => json({ error: 'forbidden' }, 403);

// The token and logout routes answer only the editor's own page.
function sameOrigin(request, url) {
    const site = request.headers.get('Sec-Fetch-Site');
    return request.headers.get('Origin') === url.origin && (!site || site === 'same-origin');
}

// ---------------------------------------------------------------------------
// Bytes

const enc = (s) => new TextEncoder().encode(s);
const random = (n) => crypto.getRandomValues(new Uint8Array(n));

function equal(a, b) {
    const x = enc(a);
    const y = enc(b);
    if (x.length !== y.length) return false;
    let diff = 0;
    for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
    return diff === 0;
}

function b64url(bytes) {
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s) {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
