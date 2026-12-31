// Shared server helpers for the API functions (Vercel does not turn files starting with "_" into
// endpoints). They act as the Firebase service account, so they can change a player's package and the
// team records; the pages never can.
//
// Settings needed on the server (never put these in the code):
//   FIREBASE_SERVICE_ACCOUNT  - the Firebase service account key file, pasted whole (JSON)
import crypto from 'node:crypto';

export const PROJECT_ID = 'qb-sense';
// Public Firebase web key, the same one the pages use (it only identifies the project).
export const FIREBASE_API_KEY = 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0';
// Admin accounts (Firebase user IDs), the same list as ADMIN_UIDS in plan-gate.js and api/convert-play.js.
export const ADMIN_UIDS = new Set(['cWFX3I95tQWpMtypBirblOtLSBg1', 'NFqR0Qul43bOG2xFbk57ZIBiBrg2']);

// Packages from lowest to highest.
export const LEVEL = { none: 0, starter: 1, pro: 2, team: 3 };
export const PLANS = ['starter', 'pro', 'team'];
export const better = (a, b) => ((LEVEL[a] || 0) >= (LEVEL[b] || 0) ? a || 'none' : b);

// Limits against spam. Counted in this server instance's memory: one visitor who floods the site mostly meets the same
// instance, but it is no exact count over all of them. The firewall and the spending limit in Vercel stand in front of it.
const counts = new Map();
export function tooMany(key, max, seconds) {
  const now = Date.now(), old = counts.get(key);
  if (old && now < old.until) return ++old.n > max;
  if (counts.size > 5000) { for (const [k, c] of counts) if (now >= c.until) counts.delete(k); if (counts.size > 5000) counts.clear(); }
  counts.set(key, { n: 1, until: now + seconds * 1000 });
  return false;
}
// The visitor's address (Vercel sets this header itself). A home with IPv6 has endless addresses, all with the same first half.
export function visitor(request) {
  const ip = String(request.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}
// Asked first, before anything costs money: true if this visitor sent too much, and the answer is already given.
// The numbers are far above normal use, because a whole team may sit behind one Wi-Fi address.
export function flooded(request, response, name, max = 120, who = visitor(request)) {
  if (!who || !tooMany(`${name}:${who}`, max, 60)) return false;
  response.setHeader('Retry-After', '60');
  response.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  return true;
}

// A short-lived Google access token for the Firebase service account.
export async function googleToken() {
  let account;
  try { account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT); } catch (error) { account = null; }
  if (!account || !account.private_key || !account.client_email) {
    throw new Error('SERVICE_ACCOUNT_INVALID: FIREBASE_SERVICE_ACCOUNT must be the whole JSON key file (Firebase console > Project settings > Service accounts > Generate new private key)');
  }
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), account.private_key).toString('base64url');
  const result = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  if (!result.ok) throw new Error(`Google token request failed (${result.status})`);
  return (await result.json()).access_token;
}

// The signed-in user making the request, from the Firebase ID token the page sends.
export async function verifyUser(request) {
  const header = request.headers?.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const result = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: header.slice(7) }),
  });
  if (!result.ok) return null;
  const user = ((await result.json()).users || [])[0];
  return user?.localId ? { uid: user.localId, email: user.email || '' } : null;
}

// Accounts, read and written with the service account.
async function lookup(body, token) {
  const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!result.ok) throw new Error(`Reading the account failed (${result.status})`);
  return (await result.json()).users || [];
}
export async function accountByEmail(email, token) {
  const user = (await lookup({ email: [String(email).trim().toLowerCase()] }, token))[0];
  return user ? { uid: user.localId, email: user.email || '' } : null;
}
// When the account was made (milliseconds), or null if there is no such account.
export async function accountCreatedAt(uid, token) {
  const user = (await lookup({ localId: [uid] }, token))[0];
  return user ? Number(user.createdAt) || null : null;
}
export async function readAttrs(uid, token) {
  const user = (await lookup({ localId: [uid] }, token))[0];
  if (!user) return null;
  try { return user.customAttributes ? JSON.parse(user.customAttributes) : {}; } catch (error) { return {}; }
}
export async function writeAttrs(uid, attrs, token) {
  const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(attrs) }),
  });
  if (!result.ok) throw new Error(`Saving the package failed (${result.status})`);
}

// Deletes the login itself. One that is already gone is fine.
export async function deleteAccount(uid, token) {
  const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:delete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: uid }),
  });
  if (!result.ok && !/USER_NOT_FOUND/.test(await result.text())) throw new Error(`Deleting the account failed (${result.status})`);
}

// A player's package comes from two places, kept side by side: their own subscription ("ownPlan",
// saved by the Stripe webhook) and a team they joined ("teamPlan"). "plan", which the pages and the
// server read, is the better of the two, so leaving a team never removes a player's own package and a
// change to their own subscription never removes their team access.
export const ownPlanOf = (attrs) => (attrs.ownPlan !== undefined ? attrs.ownPlan : attrs.team ? 'none' : attrs.plan || 'none');
export function withTeam(attrs, code, teamPlan) {
  const own = ownPlanOf(attrs);
  return { ...attrs, ownPlan: own, team: code, teamPlan, plan: better(own, teamPlan) };
}
export function withoutTeam(attrs) {
  const own = ownPlanOf(attrs);
  const rest = { ...attrs };
  delete rest.team; delete rest.teamPlan;
  return { ...rest, ownPlan: own, plan: own };
}

// Team codes: 8 letters and digits in two groups (no 0/O or 1/I), e.g. "K7QF-2MXD".
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode() {
  const chars = [...crypto.randomBytes(8)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}
// A random document id.
export const newId = () => crypto.randomBytes(10).toString('hex');

// A new team for a coach's account. The coach gets the team's package too, without using a seat.
// "extra" is saved on the team as well (for example the quote and invoice it came from).
export async function createTeam({ coachUid, coachEmail, name, seats, plan, createdBy, extra = {} }, token) {
  let code = null;
  for (let tries = 0; tries < 5 && !code; tries++) {
    const candidate = newCode();
    if (await createDoc('teams', candidate, { name, seats, plan, active: true, coachUid, coachEmail, members: [], invitedEmails: [],
      createdAt: Date.now(), createdBy, ...extra }, token)) code = candidate;
  }
  if (!code) throw new Error('Could not make a unique team code');
  const attrs = await readAttrs(coachUid, token);
  if (attrs) await writeAttrs(coachUid, withTeam(attrs, code, plan), token);
  return code;
}

// Email from QB Sense through Resend (resend.com), when the server has RESEND_API_KEY.
// Returns true if the email was accepted for delivery.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The law asks for a postal address in every email that advertises something (US: CAN-SPAM; Switzerland: UWG). It may be a
// PO box, for example 'QB Sense, PO Box 12, 1200 Geneva, Switzerland'. While it is empty, api/reminder-email.js sends nothing.
export const POSTAL_ADDRESS = process.env.POSTAL_ADDRESS || '';
// The signature in the "Stop these emails" link (api/legal.js), so nobody can stop the emails of somebody else.
export const stopSign = (uid) => crypto.createHmac('sha256', JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT).private_key).update(`stop:${uid}`).digest('hex').slice(0, 32);
export async function sendEmail({ to, subject, text, html, replyTo, from = 'QB Sense <hello@qbsense.com>' }) {
  if (!process.env.RESEND_API_KEY) return false;
  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [].concat(to), ...(replyTo ? { reply_to: replyTo } : {}), subject, text, html }),
    });
    if (!result.ok) console.error('Email failed:', result.status, (await result.text()).slice(0, 300));
    return result.ok;
  } catch (error) {
    console.error('Email failed:', error.message);
    return false;
  }
}

// The Stripe API with the server's key (STRIPE_SECRET_KEY). "params" is a flat object of form fields,
// such as { 'metadata[kind]': 'team' }. "idempotencyKey" makes a repeated call (a webhook retry) do
// nothing the second time.
export async function stripe(path, params = null, method = params ? 'POST' : 'GET', { idempotencyKey } = {}) {
  const result = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
    body: params ? new URLSearchParams(params) : undefined,
  });
  const body = await result.json().catch(() => ({}));
  if (!result.ok) {
    const message = (body.error && body.error.message) || `Stripe answered ${result.status}`;
    const error = new Error(message);
    error.stripe = true;
    error.status = result.status;
    throw error;
  }
  return body;
}

// Firestore, through its REST API.
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: toFields(v) } };
}
export function toFields(object) { return Object.fromEntries(Object.entries(object).map(([k, v]) => [k, toValue(v)])); }
function fromValue(x) {
  if ('stringValue' in x) return x.stringValue;
  if ('integerValue' in x) return Number(x.integerValue);
  if ('doubleValue' in x) return x.doubleValue;
  if ('booleanValue' in x) return x.booleanValue;
  if ('timestampValue' in x) return x.timestampValue;
  if ('arrayValue' in x) return (x.arrayValue.values || []).map(fromValue);
  if ('mapValue' in x) return fromFields(x.mapValue.fields || {});
  return null;
}
export function fromFields(fields) { return Object.fromEntries(Object.entries(fields || {}).map(([k, v]) => [k, fromValue(v)])); }
const auth = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
const docOf = (d) => ({ id: d.name.split('/').pop(), data: fromFields(d.fields), updateTime: d.updateTime });

export async function getDoc(path, token) {
  const result = await fetch(`${DOCS}/${path}`, { headers: auth(token) });
  if (result.status === 404) return null;
  if (!result.ok) throw new Error(`Reading ${path} failed (${result.status})`);
  return docOf(await result.json());
}
// Creates a document; fails (returns false) if one with that id already exists.
export async function createDoc(collection, id, data, token) {
  const result = await fetch(`${DOCS}/${collection}?documentId=${encodeURIComponent(id)}`, { method: 'POST', headers: auth(token), body: JSON.stringify({ fields: toFields(data) }) });
  if (result.status === 409) return false;
  if (!result.ok) throw new Error(`Creating ${collection}/${id} failed (${result.status})`);
  return true;
}
// Replaces a document, only if nobody changed it since it was read (returns false if they did).
export async function replaceDoc(path, data, updateTime, token) {
  const pre = updateTime ? `?currentDocument.updateTime=${encodeURIComponent(updateTime)}` : '';
  const result = await fetch(`${DOCS}/${path}${pre}`, { method: 'PATCH', headers: auth(token), body: JSON.stringify({ fields: toFields(data) }) });
  if (result.status === 400 || result.status === 409 || result.status === 412) return false;
  if (!result.ok) throw new Error(`Saving ${path} failed (${result.status})`);
  return true;
}
export async function deleteDoc(path, token) {
  const result = await fetch(`${DOCS}/${path}`, { method: 'DELETE', headers: auth(token) });
  if (!result.ok && result.status !== 404) throw new Error(`Deleting ${path} failed (${result.status})`);
}
// Deletes many documents, a few hundred at a time. Ones that are already gone do not matter.
export async function deleteDocs(paths, token) {
  for (let i = 0; i < paths.length; i += 400) {
    const writes = paths.slice(i, i + 400).map((path) => ({ delete: `projects/${PROJECT_ID}/databases/(default)/documents/${path}` }));
    const result = await fetch(`${DOCS}:commit`, { method: 'POST', headers: auth(token), body: JSON.stringify({ writes }) });
    if (!result.ok) throw new Error(`Deleting ${writes.length} documents failed (${result.status})`);
  }
}
export async function listDocs(collection, token) {
  const out = [];
  let page = '';
  do {
    const result = await fetch(`${DOCS}/${collection}?pageSize=300${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`, { headers: auth(token) });
    if (!result.ok) throw new Error(`Listing ${collection} failed (${result.status})`);
    const body = await result.json();
    (body.documents || []).forEach((d) => out.push(docOf(d)));
    page = body.nextPageToken || '';
  } while (page);
  return out;
}
// Documents whose array "field" contains "value".
export async function queryArrayContains(collection, field, value, token) {
  const result = await fetch(`${DOCS}:runQuery`, {
    method: 'POST', headers: auth(token),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: { fieldFilter: { field: { fieldPath: field }, op: 'ARRAY_CONTAINS', value: toValue(value) } } } }),
  });
  if (!result.ok) throw new Error(`Searching ${collection} failed (${result.status})`);
  return (await result.json()).filter((row) => row.document).map((row) => docOf(row.document));
}
// The records of one subcollection whose id lies between two ids. Only those are read, however long the
// rest of the collection is.
export async function queryIdRange(parent, collection, from, to, token) {
  const at = (id) => ({ referenceValue: `projects/${PROJECT_ID}/databases/(default)/documents/${parent}/${collection}/${id}` });
  const side = (op, id) => ({ fieldFilter: { field: { fieldPath: '__name__' }, op, value: at(id) } });
  const result = await fetch(`${DOCS}/${parent}:runQuery`, {
    method: 'POST', headers: auth(token),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], limit: 200,
      where: { compositeFilter: { op: 'AND', filters: [side('GREATER_THAN_OR_EQUAL', from), side('LESS_THAN', to)] } } } }),
  });
  if (!result.ok) throw new Error(`Querying ${parent}/${collection} failed (${result.status})`);
  return (await result.json()).filter((r) => r.document).map((r) => docOf(r.document));
}
export async function queryEqual(collection, field, value, token) {
  const result = await fetch(`${DOCS}:runQuery`, {
    method: 'POST', headers: auth(token),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: toValue(value) } } } }),
  });
  if (!result.ok) throw new Error(`Searching ${collection} failed (${result.status})`);
  return (await result.json()).filter((row) => row.document).map((row) => docOf(row.document));
}
