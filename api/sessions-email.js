// One-time email (December 2026): tells players on a free account that their 3 free sessions are back.
// Used by send-email.html. Remove both files once the email has gone out.
//
// POST /api/sessions-email with an admin's Firebase ID token and a JSON body:
//   { action: 'status' }              the email text and how many players would get it (no addresses)
//   { action: 'test' }                sends the email to the signed-in admin only
//   { action: 'send', confirm: true } sends it to the next few players, one email each
// Each player is noted in Firestore (sessionsEmail/{uid}) before their email goes out, so nobody gets it
// twice, even if Send is pressed again or from two windows.
import { ADMIN_UIDS, PROJECT_ID, googleToken, verifyUser, createDoc, replaceDoc, deleteDoc, listDocs, esc } from './_firebase.js';

const COLLECTION = 'sessionsEmail';
// Accounts made after the free sessions were reset never had the problem.
const RESET_AT = Date.parse('2026-12-13T00:42:53+01:00');
// Few enough to finish within the server's time limit, at Resend's pace of 2 emails a second.
const BATCH = 5, PAUSE_MS = 600;

const SUBJECT = 'You have 3 free QB Sense sessions again';
const PARAGRAPHS = [
  'Hi,',
  'We found a bug on QB Sense. Some drills used up two free sessions instead of one, so your free sessions may have run out too soon.',
  "It's fixed, and everyone on a free account has 3 free sessions again. Each drill now uses just one.",
  'Log in and pick any drill, 2D or 3D: https://qbsense.com',
  'Read & Throw is a good place to start.',
  'Sorry about that, and thanks for trying QB Sense.',
  'Aeden and Rron\nQB Sense',
  "You're getting this one-time message because you have a QB Sense account. Questions? Just reply.",
];
const TEXT = PARAGRAPHS.join('\n\n');
const HTML = `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:560px">${PARAGRAPHS.map((p, i) => {
  const last = i === PARAGRAPHS.length - 1;
  const body = esc(p).replace(/\n/g, '<br>').replace('https://qbsense.com', '<a href="https://qbsense.com">https://qbsense.com</a>');
  return `<p style="margin:0 0 16px${last ? ';font-size:13px;color:#64748B' : ''}">${body}</p>`;
}).join('')}</div>`;

// "key" makes a repeated request for the same email do nothing (Resend remembers it for 24 hours).
async function send(to, subject, key) {
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from: 'QB Sense <hello@qbsense.com>', to: [to], reply_to: 'hello@qbsense.com', subject, text: TEXT, html: HTML }),
  });
  if (result.ok) return { ok: true };
  const body = await result.json().catch(() => ({}));
  console.error('Sessions email refused:', result.status, body.name || '');
  return { ok: false, status: result.status, reason: String(body.name || `status ${result.status}`) };
}

// Every account with an email, no package, not an admin, not disabled, made before the reset.
async function freePlayers(token) {
  const out = [];
  let page = '';
  do {
    const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchGet?maxResults=500${page ? `&nextPageToken=${encodeURIComponent(page)}` : ''}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!result.ok) throw new Error(`Listing accounts failed (${result.status})`);
    const body = await result.json();
    for (const user of body.users || []) {
      if (!user.email || user.disabled || ADMIN_UIDS.has(user.localId) || !(Number(user.createdAt) < RESET_AT)) continue;
      let attrs = {};
      // An account whose package cannot be read is left out.
      try { attrs = user.customAttributes ? JSON.parse(user.customAttributes) : {}; } catch (error) { continue; }
      if (attrs.plan && attrs.plan !== 'none') continue;
      out.push({ uid: user.localId, email: user.email });
    }
    page = (body.users || []).length ? body.nextPageToken || '' : '';
  } while (page);
  return out;
}

async function progress(token) {
  const [players, noted] = await Promise.all([freePlayers(token), listDocs(COLLECTION, token)]);
  const done = new Set(noted.map((d) => d.id));
  return { left: players.filter((p) => !done.has(p.uid)), sent: noted.filter((d) => d.data.status === 'sent').length, refused: noted.filter((d) => d.data.status === 'refused').length, unclear: noted.filter((d) => d.data.status === 'sending').length };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  const admin = await verifyUser(request);
  if (!admin) return response.status(401).json({ error: 'Sign in first.' });
  if (!ADMIN_UIDS.has(admin.uid)) return response.status(403).json({ error: 'Admins only.' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.RESEND_API_KEY) return response.status(500).json({ error: 'Email is not set up on the server (RESEND_API_KEY or FIREBASE_SERVICE_ACCOUNT is missing).' });
  try {
    const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
    if (body.action === 'test') {
      if (!admin.email) return response.status(400).json({ error: 'Your account has no email address.' });
      const result = await send(admin.email, `[Test] ${SUBJECT}`, `sessions-test-${admin.uid}-${Date.now()}`);
      return result.ok ? response.status(200).json({ ok: true, to: admin.email }) : response.status(502).json({ error: `The email service refused it (${result.reason}).` });
    }
    const token = await googleToken();
    const { left, sent, refused, unclear } = await progress(token);
    if (body.action === 'status') return response.status(200).json({ subject: SUBJECT, text: TEXT, left: left.length, sent, refused, unclear });
    if (body.action === 'send' && body.confirm === true) {
      let count = 0, skipped = 0, failed = 0, stopped = '';
      for (const player of left.slice(0, BATCH)) {
        // Noted first: if this fails, or another window has this player, no email goes out.
        if (!(await createDoc(COLLECTION, player.uid, { status: 'sending', at: Date.now() }, token))) continue;
        const result = await send(player.email, SUBJECT, `sessions-back-${player.uid}`);
        if (result.ok) {
          count++;
          await replaceDoc(`${COLLECTION}/${player.uid}`, { status: 'sent', at: Date.now() }, null, token);
        } else if (result.status === 400 || result.status === 422) {
          // Not a usable address: note it and go on with the others.
          skipped++;
          await replaceDoc(`${COLLECTION}/${player.uid}`, { status: 'refused', at: Date.now() }, null, token);
        } else {
          // Refused, so not sent: forget the note, and stop here so the reason can be looked at.
          failed++;
          stopped = result.reason;
          await deleteDoc(`${COLLECTION}/${player.uid}`, token);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      }
      return response.status(200).json({ sentNow: count, skipped, failed, stopped, left: left.length - count - skipped, sent: sent + count });
    }
    return response.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Sessions email failed:', error.message);
    return response.status(500).json({ error: 'Something went wrong on the server. Check the numbers before sending again.' });
  }
}
