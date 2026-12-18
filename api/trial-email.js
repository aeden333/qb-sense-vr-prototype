// One-time email (December 2026): tells every account without a package about the 3-day free Varsity trial.
// Used by trial-email.html. Remove both files once the email has gone out.
//
// POST /api/trial-email with an admin's Firebase ID token and a JSON body:
//   { action: 'status' }              the email text and how many players would get it (no addresses)
//   { action: 'test' }                sends the email to the signed-in admin only
//   { action: 'send', confirm: true } sends it to the next few players, one email each
// Each player is noted in Firestore (trialEmail/{uid}) before their email goes out, so nobody gets it
// twice, even if Send is pressed again or from two windows.
import { ADMIN_UIDS, PROJECT_ID, googleToken, verifyUser, createDoc, replaceDoc, deleteDoc, listDocs, esc } from './_firebase.js';

const COLLECTION = 'trialEmail';
// Few enough to finish within the server's time limit, at Resend's pace of 2 emails a second.
const BATCH = 5, PAUSE_MS = 600;
const LINK = 'https://qbsense.com/index.html#pricing';

const SUBJECT = '🏈 3 days of QB Sense, free';
// Each block: [kind, text]. "**" marks bold; "- " lines are a list.
const BLOCKS = [
  ['head', 'Every drill. Every defense. 3 days. $0.'],
  ['p', 'Hi,'],
  ['p', 'We just unlocked something new: **a 3-day free trial of Varsity**, our full package.'],
  ['p', 'For 3 days you get everything, with no free-drill limit:'],
  ['list', [
    'Read & Throw and 3D Pocket Pressure: real reps from the pocket',
    'Blitz Recognition: spot the blitzer before the snap',
    'Red-Zone, the Two-Minute Drill and Game Situations, in 2D and 3D',
    '11v11, 7v7 and 5v5, against every coverage',
  ]],
  ['p', '**You pay nothing for 3 days.** Cancel any time before then and it stays free. Keep going and it\u2019s $30/month, or $15 for your first month while the 50% offer lasts (first 10 players only).'],
  ['button', 'Start my 3 free days'],
  ['p', 'Need a parent to set it up? Tap **\u201cShow my parent\u201d** on the Pricing page and send them the link. It takes them one minute.'],
  ['p', '3 days is enough to see the difference. Go get your reps.'],
  ['p', 'Aeden and Rron\nQB Sense'],
  ['small', 'You\u2019re getting this because you have a QB Sense account. Don\u2019t want emails like this? Just reply \u201cstop\u201d.'],
];
const plain = (s) => s.replace(/\*\*/g, '');
const TEXT = BLOCKS.map(([kind, v]) => kind === 'list' ? v.map((x) => `- ${x}`).join('\n')
  : kind === 'button' ? `\u2192 ${v}: ${LINK}` : plain(v)).join('\n\n');
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const HTML = `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:560px">${BLOCKS.map(([kind, v]) => {
  if (kind === 'head') return `<p style="margin:0 0 18px;font-size:24px;line-height:1.25;font-weight:900;color:#14532D">${rich(v)}</p>`;
  if (kind === 'list') return `<ul style="margin:0 0 16px;padding-left:22px">${v.map((x) => `<li style="margin:0 0 6px">${rich(x)}</li>`).join('')}</ul>`;
  if (kind === 'button') return `<p style="margin:22px 0 24px"><a href="${LINK}" style="display:inline-block;background:#16A34A;color:#fff;font-weight:900;font-size:18px;text-decoration:none;padding:14px 24px;border-radius:10px">${esc(v)} \u2192</a></p>`;
  if (kind === 'small') return `<p style="margin:24px 0 0;font-size:13px;color:#64748B">${rich(v)}</p>`;
  return `<p style="margin:0 0 16px">${rich(v)}</p>`;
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
  console.error('Trial email refused:', result.status, body.name || '');
  return { ok: false, status: result.status, reason: String(body.name || `status ${result.status}`) };
}

// Every account with an email, no package (not even through a team), not an admin, not disabled.
async function freePlayers(token) {
  const out = [];
  let page = '';
  do {
    const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchGet?maxResults=500${page ? `&nextPageToken=${encodeURIComponent(page)}` : ''}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!result.ok) throw new Error(`Listing accounts failed (${result.status})`);
    const body = await result.json();
    for (const user of body.users || []) {
      if (!user.email || user.disabled || ADMIN_UIDS.has(user.localId)) continue;
      let attrs = {};
      // An account whose package cannot be read is left out.
      try { attrs = user.customAttributes ? JSON.parse(user.customAttributes) : {}; } catch (error) { continue; }
      if ((attrs.plan && attrs.plan !== 'none') || attrs.team) continue;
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
      // A test goes to the admin's own address, or to one address the admin types in (one at a time).
      const to = typeof body.to === 'string' && /^[^\s@<>,;]{1,64}@[^\s@<>,;]{1,190}\.[a-z]{2,}$/i.test(body.to.trim()) ? body.to.trim() : admin.email;
      if (!to) return response.status(400).json({ error: 'Your account has no email address.' });
      const result = await send(to, `[Test] ${SUBJECT}`, `trial-test-${admin.uid}-${Date.now()}`);
      return result.ok ? response.status(200).json({ ok: true, to }) : response.status(502).json({ error: `The email service refused it (${result.reason}).` });
    }
    const token = await googleToken();
    const { left, sent, refused, unclear } = await progress(token);
    if (body.action === 'status') return response.status(200).json({ subject: SUBJECT, text: TEXT, html: HTML, left: left.length, sent, refused, unclear });
    if (body.action === 'send' && body.confirm === true) {
      let count = 0, skipped = 0, failed = 0, stopped = '';
      for (const player of left.slice(0, BATCH)) {
        // Noted first: if this fails, or another window has this player, no email goes out.
        if (!(await createDoc(COLLECTION, player.uid, { status: 'sending', at: Date.now() }, token))) continue;
        const result = await send(player.email, SUBJECT, `trial-email-${player.uid}`);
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
    console.error('Trial email failed:', error.message);
    return response.status(500).json({ error: 'Something went wrong on the server. Check the numbers before sending again.' });
  }
}
