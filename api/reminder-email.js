// Day-after reminder: one email to a new player with no package, about a day after they sign up, to bring
// them back for their free drills (plan-gate.js: 3 free drills, the first one 5 reps of Read & Throw).
//
// GET /api/reminder-email  runs once a day from Vercel's cron (vercel.json). It sends to every account made
//   20 to 68 hours ago that has an email, no package, is not an admin, has fewer than 3 drills in its saved
//   results (users/{uid}/results) and has not had this email. If the server has CRON_SECRET, only a request
//   with "Authorization: Bearer <CRON_SECRET>" (what Vercel's cron sends) runs it. Without it anyone can
//   start a run early, which only sends the emails that are due anyway.
// POST with an admin's Firebase ID token:
//   { action: 'preview' }  the email texts and how many players are due now (no addresses)
//   { action: 'test' }     sends both versions to the signed-in admin only
// Each player is noted in Firestore (reminderEmail/{uid}) before their email goes out, so nobody gets it twice.
// The free-drill count itself is kept in each browser, so the email does not say how many are left.
import { ADMIN_UIDS, PROJECT_ID, googleToken, verifyUser, createDoc, replaceDoc, deleteDoc, listDocs, esc } from './_firebase.js';

const COLLECTION = 'reminderEmail';
const HOUR = 3600 * 1000;
const MIN_AGE = 20 * HOUR, MAX_AGE = 68 * HOUR; // runs are a day apart, so each account is due in one or two of them
// Resend allows 2 emails a second; the function may run 60 seconds (vercel.json).
const BATCH = 40, PAUSE_MS = 550;

// What to suggest: the first free drill is Read & Throw, so a player with no saved drill starts there.
const DRILLS = {
  pocket: ['3D Pocket Pressure', 'Feel the rush, then slide, step up or escape before you get hit. On a phone you move with the joystick.', 'pocket-pressure-3d.html'],
  blitz3d: ['Blitz Recognition in 3D', 'Find the extra rusher before the snap and get the ball out to the hot route.', 'blitz-3d.html'],
  redzone: ['Red-Zone Decisions', 'Fast reads in tight spaces, in 2D or from the quarterback’s eyes in 3D.', 'redzone-sim.html'],
};
const ORDER = ['pocket', 'blitz3d', 'redzone'];

function email(played) {
  const first = played.size === 0;
  const pick = ORDER.find((k) => !played.has(k));
  const [name, what, page] = first
    ? ['Read & Throw', 'Five quick reps: read the defense from the quarterback’s eyes, then throw.', 'read-throw.html']
    : DRILLS[pick];
  const link = `https://qbsense.com/${page}`;
  const subject = first ? 'Your free QB Sense drills are waiting 🏈' : `You still have free drills: try ${name} 🏈`;
  const paragraphs = [
    'Hi,',
    first
      ? 'Thanks for signing up for QB Sense. Your free drills are still waiting: start with Read & Throw.'
      : `Thanks for training with QB Sense. You still have free drills: try ${name}.`,
    what,
    `Play it here: ${link}`,
    'Aeden and Rron\nQB Sense',
    "You're getting this one-time reminder because you signed up for QB Sense. Questions? Just reply.",
  ];
  const text = paragraphs.join('\n\n');
  // The button link carries a campaign tag, so Google Analytics counts the visits this email brings back
  // (Acquisition > Traffic acquisition, session campaign "day_after_reminder"). The address shown stays plain.
  const tagged = `${link}?utm_source=reminder_email&utm_medium=email&utm_campaign=day_after_reminder&utm_content=${first ? 'read_throw' : pick}`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:560px">${paragraphs.map((p, i) => {
    const last = i === paragraphs.length - 1;
    const body = esc(p).replace(/\n/g, '<br>').replace(esc(link), `<a href="${esc(tagged)}">${esc(link)}</a>`);
    return `<p style="margin:0 0 16px${last ? ';font-size:13px;color:#64748B' : ''}">${body}</p>`;
  }).join('')}</div>`;
  return { subject, text, html };
}

// "key" makes a repeated request for the same email do nothing (Resend remembers it for 24 hours).
async function send(to, { subject, text, html }, key) {
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from: 'QB Sense <hello@qbsense.com>', to: [to], reply_to: 'hello@qbsense.com', subject, text, html }),
  });
  if (result.ok) return { ok: true };
  const body = await result.json().catch(() => ({}));
  console.error('Reminder email refused:', result.status, body.name || '');
  return { ok: false, status: result.status, reason: String(body.name || `status ${result.status}`) };
}

// Accounts made 20 to 68 hours ago with an email, no package, not an admin, not disabled.
async function newFreePlayers(token, now) {
  const out = [];
  let page = '';
  do {
    const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchGet?maxResults=500${page ? `&nextPageToken=${encodeURIComponent(page)}` : ''}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!result.ok) throw new Error(`Listing accounts failed (${result.status})`);
    const body = await result.json();
    for (const user of body.users || []) {
      const age = now - Number(user.createdAt);
      if (!user.email || user.disabled || ADMIN_UIDS.has(user.localId) || !(age >= MIN_AGE && age <= MAX_AGE)) continue;
      let attrs = {};
      try { attrs = user.customAttributes ? JSON.parse(user.customAttributes) : {}; } catch (error) { continue; }
      if (attrs.plan && attrs.plan !== 'none') continue;
      out.push({ uid: user.localId, email: user.email });
    }
    page = (body.users || []).length ? body.nextPageToken || '' : '';
  } while (page);
  return out;
}

// The drills in the player's saved results, by short name (readthrow, pocket, ...).
async function playedDrills(uid, token) {
  const docs = await listDocs(`users/${uid}/results`, token);
  return new Set(docs.map((d) => (d.id.match(/^qbsense_([a-z0-9]+)_results_/) || [])[1]).filter(Boolean));
}

// Players due now, each with the drills they played; those who played 3 or more drills are left out.
async function due(token, now) {
  const [players, noted] = await Promise.all([newFreePlayers(token, now), listDocs(COLLECTION, token)]);
  const done = new Set(noted.map((d) => d.id));
  const out = [];
  for (const player of players.filter((p) => !done.has(p.uid))) {
    const played = await playedDrills(player.uid, token).catch(() => null);
    if (played && played.size < 3) out.push({ ...player, played });
  }
  return out;
}

async function run(token) {
  const players = await due(token, Date.now());
  let sent = 0, skipped = 0, stopped = '';
  for (const player of players.slice(0, BATCH)) {
    // Noted first: if this fails, or another run has this player, no email goes out.
    if (!(await createDoc(COLLECTION, player.uid, { status: 'sending', at: Date.now() }, token))) continue;
    const result = await send(player.email, email(player.played), `reminder-${player.uid}`);
    if (result.ok) {
      sent++;
      await replaceDoc(`${COLLECTION}/${player.uid}`, { status: 'sent', at: Date.now() }, null, token);
    } else if (result.status === 400 || result.status === 422) {
      skipped++; // not a usable address
      await replaceDoc(`${COLLECTION}/${player.uid}`, { status: 'refused', at: Date.now() }, null, token);
    } else {
      // Not sent: forget the note so the next run tries again, and stop here.
      stopped = result.reason;
      await deleteDoc(`${COLLECTION}/${player.uid}`, token);
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }
  return { due: players.length, sent, skipped, stopped };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.RESEND_API_KEY) return response.status(500).json({ error: 'Email is not set up on the server.' });
  try {
    if (request.method === 'GET') {
      const secret = process.env.CRON_SECRET;
      if (secret && request.headers.authorization !== `Bearer ${secret}`) return response.status(401).json({ error: 'Not allowed.' });
      const result = await run(await googleToken());
      console.log('Reminder emails:', JSON.stringify(result));
      return response.status(200).json(result);
    }
    if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
    const admin = await verifyUser(request);
    if (!admin) return response.status(401).json({ error: 'Sign in first.' });
    if (!ADMIN_UIDS.has(admin.uid)) return response.status(403).json({ error: 'Admins only.' });
    const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
    const versions = [email(new Set()), email(new Set(['readthrow']))];
    if (body.action === 'preview') {
      const players = await due(await googleToken(), Date.now());
      return response.status(200).json({ versions: versions.map(({ subject, text }) => ({ subject, text })), dueNow: players.length });
    }
    if (body.action === 'test') {
      if (!admin.email) return response.status(400).json({ error: 'Your account has no email address.' });
      for (const [i, version] of versions.entries()) {
        const result = await send(admin.email, { ...version, subject: `[Test] ${version.subject}` }, `reminder-test-${admin.uid}-${i}-${Date.now()}`);
        if (!result.ok) return response.status(502).json({ error: `The email service refused it (${result.reason}).` });
      }
      return response.status(200).json({ ok: true, sent: versions.length, to: admin.email });
    }
    return response.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Reminder email failed:', error.message);
    return response.status(500).json({ error: 'Something went wrong on the server.' });
  }
}
