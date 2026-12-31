// Day-after reminder: one email to a new player with no package, about a day after they sign up, to bring
// them back for their free drills (plan-gate.js: 3 free drills, the first one 5 reps of Read & Throw).
//
// GET /api/reminder-email  runs once a day from Vercel's cron (vercel.json). It sends to every account made
//   20 to 68 hours ago that has an email, no package, is not an admin, has fewer than 3 drills in its saved
//   results (users/{uid}/results) and has not had this email. If the server has CRON_SECRET, only a request
//   with "Authorization: Bearer <CRON_SECRET>" (what Vercel's cron sends) runs it. Without it anyone can
//   start a run, but only from 17:00 to 19:00 UTC, which only sends the emails that are due anyway.
// POST with an admin's Firebase ID token:
//   { action: 'preview' }  the email texts and how many players are due now (no addresses)
//   { action: 'test' }     sends both versions to the signed-in admin only
// Each player is noted in Firestore (reminderEmail/{uid}) before their email goes out, so nobody gets it twice.
// The free-drill count itself is kept in each browser, so the email does not say how many are left.
//
// PAUSED while POSTAL_ADDRESS (_firebase.js) is empty: the law asks for a postal address and a way to stop in every email like
// this one. The way to stop is the link at its end (api/legal.js), which leaves the same note as a sent email.
import { flooded, tooMany, ADMIN_UIDS, PROJECT_ID, POSTAL_ADDRESS, stopSign, googleToken, verifyUser, createDoc, replaceDoc, deleteDoc, listDocs, esc } from './_firebase.js';

const COLLECTION = 'reminderEmail';
const HOUR = 3600 * 1000;
const MIN_AGE = 20 * HOUR, MAX_AGE = 68 * HOUR; // runs are a day apart, so each account is due in one or two of them
// Resend's free plan allows 100 emails a day (midnight to midnight UTC), all kinds together: 80 reminders leave 20 for
// team codes and invitations. All runs of a day count together.
const DAY_MAX = 80;
// An email every 250 ms (Resend allows 10 requests a second), or every 600 ms once it says that is too fast.
const GAP_MS = 250, SLOW_GAP_MS = 600;
// The function may run 60 seconds (vercel.json), so no new email is started after 45. The rest is due in the next run.
const TIME_MS = 45 * 1000;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

// What to suggest: the first free drill is Read & Throw, so a player with no saved drill starts there.
const DRILLS = {
  pocket: ['3D Pocket Pressure', 'Feel the rush, then slide, step up or escape before you get hit. On a phone you move with the joystick.', 'pocket-pressure-3d.html'],
  blitz3d: ['Blitz Recognition in 3D', 'Find the extra rusher before the snap and get the ball out to the hot route.', 'blitz-3d.html'],
  redzone: ['Red-Zone Decisions', 'Fast reads in tight spaces, in 2D or from the quarterback’s eyes in 3D.', 'redzone-sim.html'],
};
const ORDER = ['pocket', 'blitz3d', 'redzone'];

const stopLink = (uid) => `https://qbsense.com/api/legal?stop=${uid}.${stopSign(uid)}`;

function email(played, uid) {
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
    `You're getting this one-time reminder because you signed up for QB Sense. Questions? Just reply.\nStop these emails: ${stopLink(uid)}${POSTAL_ADDRESS ? `\n${POSTAL_ADDRESS}` : ''}`,
  ];
  const text = paragraphs.join('\n\n');
  // The button link carries a campaign tag, so Google Analytics counts the visits this email brings back
  // (Acquisition > Traffic acquisition, session campaign "day_after_reminder"). The address shown stays plain.
  const tagged = `${link}?utm_source=reminder_email&utm_medium=email&utm_campaign=day_after_reminder&utm_content=${first ? 'read_throw' : pick}`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:560px">${paragraphs.map((p, i) => {
    const last = i === paragraphs.length - 1;
    const body = esc(p).replace(/\n/g, '<br>').replace(esc(link), `<a href="${esc(tagged)}">${esc(link)}</a>`)
      .replace(`Stop these emails: ${esc(stopLink(uid))}`, `<a href="${esc(stopLink(uid))}" style="color:#64748B">Stop these emails</a>`);
    return `<p style="margin:0 0 16px${last ? ';font-size:13px;color:#64748B' : ''}">${body}</p>`;
  }).join('')}</div>`;
  // The mail app's own "Unsubscribe" button.
  const headers = { 'List-Unsubscribe': `<${stopLink(uid)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
  return { subject, text, html, headers };
}

// "key" makes a repeated request for the same email do nothing (Resend remembers it for 24 hours).
async function send(to, { subject, text, html, headers }, key) {
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from: 'QB Sense <hello@qbsense.com>', to: [to], reply_to: 'hello@qbsense.com', subject, text, html, headers }),
  });
  if (result.ok) return { ok: true };
  const body = await result.json().catch(() => ({}));
  console.error('Reminder email refused:', result.status, body.name || '');
  return { ok: false, status: result.status, reason: String(body.name || `status ${result.status}`) };
}

// Accounts made 20 to 68 hours ago with an email, no package, not an admin, not disabled. Oldest first: for them this
// can be the last run.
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
      out.push({ uid: user.localId, email: user.email, age });
    }
    page = (body.users || []).length ? body.nextPageToken || '' : '';
  } while (page);
  return out.sort((a, b) => b.age - a.age);
}

// The drills in the player's saved results, by short name (readthrow, pocket, ...).
async function playedDrills(uid, token) {
  const docs = await listDocs(`users/${uid}/results`, token);
  return new Set(docs.map((d) => (d.id.match(/^qbsense_([a-z0-9]+)_results_/) || [])[1]).filter(Boolean));
}

// Players due now, each with the drills they played; those who played 3 or more drills are left out. "today" is how many
// players were already emailed since midnight UTC.
async function due(token, now) {
  const [players, noted] = await Promise.all([newFreePlayers(token, now), listDocs(COLLECTION, token)]);
  const done = new Set(noted.map((d) => d.id));
  const open = players.filter((p) => !done.has(p.uid)), out = [];
  for (let i = 0; i < open.length; i += 10) {
    const group = await Promise.all(open.slice(i, i + 10).map(async (player) => ({ ...player, played: await playedDrills(player.uid, token).catch(() => null) })));
    out.push(...group.filter(({ played }) => played && played.size < 3));
  }
  return { players: out, today: noted.filter((d) => d.data.at >= now - (now % (24 * HOUR))).length };
}

async function run(token) {
  if (!POSTAL_ADDRESS) return { paused: 'no postal address' };
  const start = Date.now();
  const { players, today } = await due(token, start);
  let sent = 0, skipped = 0, stopped = '', gap = GAP_MS;
  for (const player of players.slice(0, Math.max(0, DAY_MAX - today))) {
    if (Date.now() - start > TIME_MS) { stopped = 'time'; break; }
    // Noted first: if this fails, or another run has this player, no email goes out.
    if (!(await createDoc(COLLECTION, player.uid, { status: 'sending', at: Date.now() }, token))) continue;
    let last = Date.now();
    let result = await send(player.email, email(player.played, player.uid), `reminder-${player.uid}`);
    if (result.reason === 'rate_limit_exceeded') {
      gap = SLOW_GAP_MS;
      await pause(1500);
      last = Date.now();
      result = await send(player.email, email(player.played, player.uid), `reminder-${player.uid}`);
    }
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
    await pause(last + gap - Date.now());
  }
  return { due: players.length, sent, skipped, stopped };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.RESEND_API_KEY) return response.status(500).json({ error: 'Email is not set up on the server.' });
  if (flooded(request, response, 'reminder', 20)) return;
  try {
    if (request.method === 'GET') {
      const secret = process.env.CRON_SECRET;
      if (secret && request.headers.authorization !== `Bearer ${secret}`) return response.status(401).json({ error: 'Not allowed.' });
      // Without the secret: only around the time in vercel.json (17:00 UTC; it may start up to an hour late), and not twice in a row.
      if (!secret && (new Date().getUTCHours() < 17 || new Date().getUTCHours() > 18 || tooMany('reminder-run', 1, 10 * 60))) return response.status(403).json({ error: 'Not now.' });
      const result = await run(await googleToken());
      console.log('Reminder emails:', JSON.stringify(result));
      return response.status(200).json(result);
    }
    if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
    const admin = await verifyUser(request);
    if (!admin) return response.status(401).json({ error: 'Sign in first.' });
    if (!ADMIN_UIDS.has(admin.uid)) return response.status(403).json({ error: 'Admins only.' });
    const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
    const versions = [email(new Set(), admin.uid), email(new Set(['readthrow']), admin.uid)];
    if (body.action === 'preview') {
      const { players } = await due(await googleToken(), Date.now());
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
