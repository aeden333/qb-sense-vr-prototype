// Team codes for Coach & Team packages. A coach's group gets one code and a number of seats; each
// player signs in with their own account and enters the code once, which puts the team's package on
// that player's account (so they can train anywhere, and keep their own results). Teams are stored in
// Firestore under teams/{code}; only this server (the Firebase service account) reads or writes them.
//
// POST /api/team  with the player's Firebase ID token (Authorization: Bearer ...) and a JSON body:
//   { action: 'status' }                         what the signed-in user sees: their team, the teams
//                                                they coach, and (for admins) every team
//   { action: 'join', code }                     a player joins a team (if it is active and not full)
//   { action: 'leave' }                          a player leaves their team
//   { action: 'remove', code, uid }              the coach (or an admin) frees a player's seat
//   { action: 'invite' | 'uninvite', code, email } the coach invites a player by email (or takes it back)
//   { action: 'playerStats', code, uid }         the coach (or an admin) reads one player's drill results
//   { action: 'today', code, since, from }       the coach (or an admin) reads what the players did since
//                                                a time (the start of their day), 40 players at a time
//   { action: 'create', coachEmail, name, seats, plan }   admin: a new team for a coach who paid
//   { action: 'end', code } / { action: 'reopen', code }  admin: the team stops (or restarts): every
//                                                player on it loses (or gets back) the team's package
//   { action: 'seats', code, seats }             admin: change the number of seats
//   { action: 'delete', code }                   admin: delete an ended team with no players
import crypto from 'node:crypto';
import { ADMIN_UIDS, PLANS, googleToken, verifyUser, accountByEmail, readAttrs, writeAttrs, withTeam, withoutTeam,
  getDoc, createDoc, replaceDoc, deleteDoc, listDocs, queryEqual, queryArrayContains, queryIdRange } from './_firebase.js';

// Codes: 8 letters and digits in two groups (no 0/O or 1/I), e.g. "K7QF-2MXD".
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  const bytes = crypto.randomBytes(8);
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}
const cleanCode = (code) => {
  const raw = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : null;
};
// Invitation emails, sent with Resend (resend.com) from invites@qbsense.com when the server has
// RESEND_API_KEY. Replies go to the coach. Returns true if the email was accepted for delivery.
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function sendInvite({ to, team, code, coachEmail }) {
  if (!process.env.RESEND_API_KEY) return false;
  const link = `https://qbsense.com/index.html?team=${encodeURIComponent(code)}#pricing`;
  const name = String(team.name || 'your team');
  const text = `Hi,\n\n${coachEmail} added you to ${name} on QB Sense, the quarterback training app.\n\n`
    + `1. Open ${link}\n2. Create an account (or log in) with this email address: ${to}\n`
    + `That's it: you are on the team as soon as you sign in. (Or enter the team code ${code} under Coach & Team.)\n\n`
    + `Your account gets the team's package on any device, and your coach will be able to see your drill stats.\n\n`
    + `Reply to this email to reach your coach.\n\nQB Sense`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111827;max-width:520px">`
    + `<p>Hi,</p><p><b>${esc(coachEmail)}</b> added you to <b>${esc(name)}</b> on QB Sense, the quarterback training app.</p>`
    + `<p><a href="${esc(link)}" style="display:inline-block;background:#14532D;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Join ${esc(name)}</a></p>`
    + `<p>Create an account (or log in) with this email address: <b>${esc(to)}</b>, and you are on the team as soon as you sign in. Or enter the team code <b>${esc(code)}</b>.</p>`
    + `<p>Your account gets the team's package on any device, and your coach will be able to see your drill stats.</p>`
    + `<p style="color:#6B7280;font-size:13px">Reply to this email to reach your coach.</p></div>`;
  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'QB Sense <invites@qbsense.com>', to: [to], reply_to: coachEmail, subject: `Join ${name} on QB Sense`, text, html }),
    });
    if (!result.ok) console.error('Invite email failed:', result.status, (await result.text()).slice(0, 300));
    return result.ok;
  } catch (error) {
    console.error('Invite email failed:', error.message);
    return false;
  }
}
// One saved drill result, with only the fields a coach is shown.
const KEEP = ['date', 'accuracy', 'score', 'avgTime', 'total', 'plays', 'att', 'correct', 'level', 'view', 'style', 'coverage', 'concept', 'scenario',
  'pressureAtt', 'pressureComp', 'pressureResponse', 'completions', 'interceptions', 'sacks', 'result', 'win'];
function resultOf(d) {
  let record = null;
  try { record = JSON.parse(d.data.data || '{}'); } catch (error) { return null; }
  if (!record || !record.date) return null;
  const out = { key: d.data.key };
  KEEP.forEach((k) => { if (record[k] !== undefined) out[k] = record[k]; });
  // Early Game Situations sessions stored the decision time divided by 1000 twice (see results-sync.js).
  const t = Number(out.avgTime);
  if (t > 0 && t < 0.05) out.avgTime = Math.round(t * 1000 * 100) / 100;
  return out;
}
// The drills that save results (the same keys as result-keys.js). A result's id is its key and its date.
const RESULT_KEYS = ['readthrow', 'progression', 'blitz', 'redzone', 'twominute', 'game', 'pocket', 'blitz3d'].map((k) => `qbsense_${k}_results`);
const TODAY_PAGE = 40;
const validUid = (uid) => typeof uid === 'string' && /^[A-Za-z0-9]{1,128}$/.test(uid);

// A few join attempts per account, so codes cannot be guessed (kept per server instance).
const attempts = new Map();
function tooMany(uid) {
  const now = Date.now(), recent = (attempts.get(uid) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 10) return true;
  recent.push(now); attempts.set(uid, recent); return false;
}

const summary = (doc, full) => {
  const t = doc.data, members = Array.isArray(t.members) ? t.members : [];
  const out = { code: doc.id, name: t.name, plan: t.plan, seats: t.seats, used: members.length, active: t.active !== false };
  if (full) Object.assign(out, { coachEmail: t.coachEmail, members: members.map((m) => ({ uid: m.uid, email: m.email, joinedAt: m.joinedAt })),
    invited: Array.isArray(t.invitedEmails) ? t.invitedEmails : [] });
  return out;
};

// Reads a team, changes it with "change" and saves it, retrying if someone changed it at the same time. Also used by api/delete-account.js.
export async function updateTeam(code, token, change) {
  for (let tries = 0; tries < 4; tries++) {
    const doc = await getDoc(`teams/${code}`, token);
    if (!doc) return { error: 'That team code does not exist.' };
    const result = change(doc.data);
    if (result && result.error) return result;
    if (await replaceDoc(`teams/${code}`, doc.data, doc.updateTime, token)) return { doc, ...result };
  }
  return { error: 'The team is busy. Please try again.' };
}

// Gives (or takes back) the team's package on a player's account, only if they are on this team.
async function grant(uid, code, plan, token) {
  const attrs = await readAttrs(uid, token);
  if (attrs) await writeAttrs(uid, withTeam(attrs, code, plan), token);
}
async function revoke(uid, code, token) {
  const attrs = await readAttrs(uid, token);
  if (attrs && attrs.team === code) await writeAttrs(uid, withoutTeam(attrs), token);
}

// Puts a player on a team (if it is active and has a free seat) and gives them its package.
async function joinTeam(user, code, token) {
  const attrs = (await readAttrs(user.uid, token)) || {};
  if (attrs.team && attrs.team !== code) return { status: 409, error: 'You are already on a team. Leave it first, then join the new one.' };
  const done = await updateTeam(code, token, (team) => {
    if (team.active === false) return { error: 'This team is not active right now. Ask your coach.' };
    team.members = Array.isArray(team.members) ? team.members : [];
    if (team.coachUid === user.uid) return { error: 'You are the coach of this team; you already have its package.' };
    if (team.members.some((m) => m.uid === user.uid)) return { already: true };
    if (team.members.length >= team.seats) return { error: 'This team is full. Ask your coach to free a seat.' };
    team.members.push({ uid: user.uid, email: user.email, joinedAt: Date.now() });
    // Joining uses up the player's invite, if they had one.
    team.invitedEmails = (team.invitedEmails || []).filter((e) => e !== String(user.email || '').toLowerCase());
    return {};
  });
  if (done.error) return done;
  await grant(user.uid, code, done.doc.data.plan, token);
  return done;
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'Teams are not set up on the server yet.' });
  const user = await verifyUser(request);
  if (!user) return response.status(401).json({ error: 'Sign in first.' });
  const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
  const admin = ADMIN_UIDS.has(user.uid);
  try {
    const token = await googleToken();
    const action = String(body.action || '');

    if (action === 'status') {
      let attrs = (await readAttrs(user.uid, token)) || {};
      let member = null, joined = null;
      // A player the coach added by email joins that team as soon as they sign in with that email
      // (the coach adding them is the invitation; they can leave the team any time).
      const myEmail = String(user.email || '').toLowerCase();
      if (myEmail && !attrs.team) {
        const open = (await queryArrayContains('teams', 'invitedEmails', myEmail, token))
          .filter((d) => d.data.active !== false && d.data.coachUid !== user.uid);
        for (const d of open) {
          const done = await joinTeam(user, d.id, token);
          if (!done.error) { joined = d.data.name || d.id; attrs = (await readAttrs(user.uid, token)) || {}; break; }
        }
      }
      // A player sees their team and who their coach is.
      if (attrs.team) { const doc = await getDoc(`teams/${attrs.team}`, token); if (doc) member = { ...summary(doc, false), coachEmail: doc.data.coachEmail || '' }; }
      const coached = (await queryEqual('teams', 'coachUid', user.uid, token)).map((d) => summary(d, true));
      const all = admin ? (await listDocs('teams', token)).map((d) => summary(d, true)) : null;
      // Teams whose coach invited this account's email, so the player can join with one click.
      const email = String(user.email || '').toLowerCase();
      const invites = email && !attrs.team ? (await queryArrayContains('teams', 'invitedEmails', email, token))
        .filter((d) => d.data.active !== false && !(d.data.members || []).some((m) => m.uid === user.uid))
        .map((d) => ({ code: d.id, name: d.data.name, coachEmail: d.data.coachEmail || '' })) : [];
      return response.status(200).json({ member, coached, admin, all, invites, joined });
    }

    if (action === 'join') {
      if (tooMany(user.uid)) return response.status(429).json({ error: 'Too many tries. Wait a few minutes and try again.' });
      const code = cleanCode(body.code);
      if (!code) return response.status(400).json({ error: 'Enter the 8-character code from your coach, like K7QF-2MXD.' });
      const done = await joinTeam(user, code, token);
      if (done.error) return response.status(done.status || 400).json({ error: done.error });
      return response.status(200).json({ ok: true, team: summary(done.doc, false) });
    }

    if (action === 'leave') {
      const attrs = (await readAttrs(user.uid, token)) || {};
      if (!attrs.team) return response.status(400).json({ error: 'You are not on a team.' });
      const code = attrs.team;
      await updateTeam(code, token, (team) => { team.members = (team.members || []).filter((m) => m.uid !== user.uid); return {}; });
      await revoke(user.uid, code, token);
      return response.status(200).json({ ok: true });
    }

    if (action === 'remove') {
      const code = cleanCode(body.code), uid = body.uid;
      if (!code || !validUid(uid)) return response.status(400).json({ error: 'Missing team or player.' });
      const done = await updateTeam(code, token, (team) => {
        if (team.coachUid !== user.uid && !admin) return { error: 'Only the coach can remove players.' };
        team.members = (team.members || []).filter((m) => m.uid !== uid);
        return {};
      });
      if (done.error) return response.status(403).json({ error: done.error });
      await revoke(uid, code, token);
      return response.status(200).json({ ok: true });
    }

    if (action === 'invite' || action === 'uninvite') {
      // The coach (or an admin) adds a player's email to the team's invites, or takes it back. An
      // invited player joins the team as soon as they sign in with that email.
      const code = cleanCode(body.code), email = String(body.email || '').trim().toLowerCase();
      if (!code) return response.status(400).json({ error: 'Missing team.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return response.status(400).json({ error: 'Enter the player’s email address.' });
      const done = await updateTeam(code, token, (team) => {
        if (team.coachUid !== user.uid && !admin) return { error: 'Only the coach can invite players.' };
        team.invitedEmails = Array.isArray(team.invitedEmails) ? team.invitedEmails : [];
        if (action === 'uninvite') { team.invitedEmails = team.invitedEmails.filter((e) => e !== email); return {}; }
        if (team.active === false) return { error: 'This team is not active right now.' };
        if ((team.members || []).some((m) => String(m.email || '').toLowerCase() === email)) return { error: 'That player is already on your team.' };
        if (!team.invitedEmails.includes(email)) {
          if (team.invitedEmails.length >= Math.max(10, team.seats * 2)) return { error: 'Too many open invites. Remove some first.' };
          team.invitedEmails.push(email);
        }
        return {};
      });
      if (done.error) return response.status(400).json({ error: done.error });
      // Send the invitation from QB Sense (replies go to the coach). Without an email service set up,
      // "emailed" is false and the page opens the coach's own email app instead.
      let emailed = false;
      // At most 10 invitation emails per coach every 10 minutes (the invite is still saved past that).
      if (action === 'invite' && !tooMany(`mail:${user.uid}`)) emailed = await sendInvite({ to: email, team: done.doc.data, code, coachEmail: done.doc.data.coachEmail || user.email });
      return response.status(200).json({ ok: true, code, name: done.doc.data.name, emailed });
    }

    if (action === 'playerStats') {
      // A coach (or an admin) reads the drill results of one player on their team, to show the
      // player's stats. Players' results are otherwise only readable by the player.
      const code = cleanCode(body.code), uid = body.uid;
      if (!code || !validUid(uid)) return response.status(400).json({ error: 'Choose a player.' });
      const team = await getDoc(`teams/${code}`, token);
      if (!team) return response.status(404).json({ error: 'That team does not exist.' });
      if (team.data.coachUid !== user.uid && !admin) return response.status(403).json({ error: 'Only the coach can see this team’s stats.' });
      if (!(team.data.members || []).some((m) => m.uid === uid)) return response.status(404).json({ error: 'That player is not on this team.' });
      const results = (await listDocs(`users/${uid}/results`, token)).map(resultOf)
        .filter(Boolean).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 300);
      return response.status(200).json({ ok: true, results });
    }

    if (action === 'today') {
      // Who trained since a moment in the last two days: the page sends the start of the coach's own day.
      const code = cleanCode(body.code), since = new Date(body.since), from = Math.max(0, Math.floor(Number(body.from) || 0));
      const age = Date.now() - since.getTime();
      if (!code || !(age >= 0 && age <= 48 * 3600 * 1000)) return response.status(400).json({ error: 'Choose a team and a day.' });
      const team = await getDoc(`teams/${code}`, token);
      if (!team) return response.status(404).json({ error: 'That team does not exist.' });
      if (team.data.coachUid !== user.uid && !admin) return response.status(403).json({ error: 'Only the coach can see this team’s stats.' });
      const members = (team.data.members || []).filter((m) => validUid(m.uid)), page = members.slice(from, from + TODAY_PAGE);
      const players = (await Promise.all(page.map(async (m) => {
        const lists = await Promise.all(RESULT_KEYS.map((key) => queryIdRange(`users/${m.uid}`, 'results', `${key}_${since.toISOString()}`, `${key}_9`, token)));
        return { uid: m.uid, email: m.email, results: lists.flat().map(resultOf).filter(Boolean).sort((a, b) => new Date(b.date) - new Date(a.date)) };
      }))).filter((p) => p.results.length);
      return response.status(200).json({ ok: true, players, next: from + TODAY_PAGE < members.length ? from + TODAY_PAGE : null });
    }

    // Everything below is for admins only.
    if (!admin) return response.status(403).json({ error: 'Admins only.' });

    if (action === 'create') {
      const name = String(body.name || '').trim().slice(0, 80), seats = Math.floor(Number(body.seats)), plan = String(body.plan || 'team');
      if (!name) return response.status(400).json({ error: 'Enter a team name.' });
      if (!(seats >= 1 && seats <= 500)) return response.status(400).json({ error: 'Seats must be from 1 to 500.' });
      if (!PLANS.includes(plan)) return response.status(400).json({ error: 'Choose a package.' });
      const coach = await accountByEmail(body.coachEmail, token);
      if (!coach) return response.status(404).json({ error: 'No account with that email. The coach needs to create an account on the site first.' });
      let code = null;
      for (let tries = 0; tries < 5 && !code; tries++) {
        const candidate = newCode();
        if (await createDoc('teams', candidate, { name, seats, plan, active: true, coachUid: coach.uid, coachEmail: coach.email, members: [], createdAt: Date.now(), createdBy: user.uid }, token)) code = candidate;
      }
      if (!code) throw new Error('Could not make a unique code');
      // The coach gets the team's package too, without using a seat.
      await grant(coach.uid, code, plan, token);
      return response.status(200).json({ ok: true, code });
    }

    if (action === 'end' || action === 'reopen') {
      const code = cleanCode(body.code);
      if (!code) return response.status(400).json({ error: 'Missing team.' });
      const done = await updateTeam(code, token, (team) => { team.active = action === 'reopen'; return {}; });
      if (done.error) return response.status(404).json({ error: done.error });
      const team = done.doc.data, people = [team.coachUid, ...(team.members || []).map((m) => m.uid)].filter(validUid);
      for (const uid of people) {
        if (action === 'end') await revoke(uid, code, token);
        else await grant(uid, code, team.plan, token);
      }
      return response.status(200).json({ ok: true });
    }

    if (action === 'delete') {
      // Only an ended team with no players can be deleted (for test teams and old records).
      const code = cleanCode(body.code);
      const doc = code && await getDoc(`teams/${code}`, token);
      if (!doc) return response.status(404).json({ error: 'That team does not exist.' });
      if (doc.data.active !== false || (doc.data.members || []).length) return response.status(400).json({ error: 'End the team and remove its players first.' });
      await deleteDoc(`teams/${code}`, token);
      return response.status(200).json({ ok: true });
    }

    if (action === 'seats') {
      const code = cleanCode(body.code), seats = Math.floor(Number(body.seats));
      if (!code || !(seats >= 1 && seats <= 500)) return response.status(400).json({ error: 'Seats must be from 1 to 500.' });
      const done = await updateTeam(code, token, (team) => {
        if ((team.members || []).length > seats) return { error: `This team already has ${(team.members || []).length} players. Remove some first.` };
        team.seats = seats; return {};
      });
      if (done.error) return response.status(400).json({ error: done.error });
      return response.status(200).json({ ok: true });
    }

    return response.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Team:', error.message);
    if (/SERVICE_ACCOUNT_INVALID/.test(error.message)) {
      return response.status(500).json({ error: 'Teams are not set up on the server yet: its Firebase key setting is not the key file. (Admin: see Team codes in the setup guide.)' });
    }
    return response.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
