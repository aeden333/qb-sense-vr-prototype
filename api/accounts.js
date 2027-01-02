// The list of every account and its package, for the page accounts.html. Admin accounts only.
//
// POST /api/accounts  with the admin's Firebase ID token (Authorization: Bearer ...) and a JSON body:
//   { action: 'list' }                        every account and every ambassador's code (only reads)
//   { action: 'add', name, code, discount }   a new code for somebody who promotes QB Sense (api/_referral.js);
//                                             discount false: its players get no 25% off
//   { action: 'switch', code, active }        switch a code off, or on again
//   { action: 'discount', code, discount }    25% off for the players who join with the code from now on, or not
//   { action: 'challenge', week }             who finished the weekly challenge, and the score (this week without "week")
//
// The package comes from the account itself (what the drills check). Stripe adds how it is paid: trial, dates, failed
// payments. If Stripe does not answer, the list still comes, with "stripe: false".
//
// Settings needed on the server: FIREBASE_SERVICE_ACCOUNT, STRIPE_SECRET_KEY.
import { flooded, ADMIN_UIDS, PROJECT_ID, googleToken, verifyUser, ownPlanOf, getDoc, createDoc, replaceDoc, listDocs, queryIdRange, stripe } from './_firebase.js';
import { cleanCode, playerCode } from './_referral.js';

const RUNNING = new Set(['trialing', 'active', 'past_due', 'unpaid']), PAID = new Set(['trialing', 'active']);
const NEVER = new Set(['incomplete', 'incomplete_expired']); // the first payment never went through
const ms = (seconds) => (seconds ? seconds * 1000 : null);

async function allUsers(token) {
  const out = [];
  let page = '';
  do {
    const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchGet?maxResults=500${page ? `&nextPageToken=${encodeURIComponent(page)}` : ''}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!result.ok) throw new Error(`Listing accounts failed (${result.status})`);
    const body = await result.json();
    out.push(...(body.users || []));
    page = (body.users || []).length ? body.nextPageToken || '' : '';
  } while (page);
  return out;
}

async function allSubscriptions() {
  const out = [];
  for (let more = true; more;) {
    const last = out[out.length - 1];
    const body = await stripe(`subscriptions?status=all&limit=100${last ? `&starting_after=${encodeURIComponent(last.id)}` : ''}`);
    out.push(...body.data);
    more = Boolean(body.has_more && body.data.length);
  }
  return out.filter((s) => !NEVER.has(s.status));
}

// What the page needs of a subscription: no names, no card, no amounts.
function short(s) {
  const item = s.items?.data?.[0] || {}, price = item.price || {};
  return {
    status: RUNNING.has(s.status) ? s.status : 'ended',
    until: ms(s.status === 'trialing' ? s.trial_end : RUNNING.has(s.status) ? s.current_period_end || item.current_period_end : s.ended_at || s.canceled_at),
    stops: Boolean(s.cancel_at_period_end || s.cancel_at),
    yearly: price.recurring?.interval === 'year',
  };
}

// Who signed up with which ambassador's code: { uid: CODE }.
async function ambassadorsOf(token) {
  const [codes, friends] = await Promise.all([listDocs('ambassadors', token), listDocs('referrals', token)]);
  return { codes: codes.map((d) => ({ code: d.id, name: d.data.name, active: Boolean(d.data.active), discount: d.data.discount !== false, made: d.data.createdAt || 0 })),
    from: new Map(friends.filter((d) => d.data.ambassador).map((d) => [d.id, d.data.ambassador])) };
}

// The weekly challenge: the same START and WEEK as in weekly-challenge.js, which must never move.
const START = Date.UTC(2026, 11, 21, 8), WEEK = 7 * 864e5, DAY = 864e5, KEY = 'qbsense_readthrow_results';
const attrsOf = (u) => { try { return JSON.parse(u.customAttributes || '{}'); } catch (error) { return {}; } };

// A finished challenge is a Read & Throw result with the week in it, on the player's own account. Nobody else can read those.
async function finished(uid, week, from, to, token) {
  const at = (t) => `${KEY}_${new Date(t).toISOString()}`;
  return (await queryIdRange(`users/${uid}`, 'results', at(from), at(to), token))
    .map((d) => { try { return JSON.parse(d.data.data); } catch (error) { return null; } })
    // Played on two devices: the first one counts, as on the player's Home tab.
    .filter((r) => r && r.challenge === week).sort((a, b) => new Date(a.date) - new Date(b.date))[0] || null;
}

async function challenge(body, token, response) {
  const now = Math.max(1, Math.floor((Date.now() - START) / WEEK) + 1), week = body.week === undefined ? now : body.week;
  if (!Number.isInteger(week) || week < 1 || week > now) return response.status(400).json({ error: 'That week does not exist.' });
  const starts = START + (week - 1) * WEEK, ends = starts + WEEK;
  // Saving a result needs a fresh sign-in token, so somebody who was not here since the week began cannot have played it.
  // Two days of room: that time may be a day old.
  const users = (await allUsers(token)).filter((u) => !u.lastRefreshAt || Math.max(Date.parse(u.lastRefreshAt), Number(u.lastLoginAt) || 0) > starts - 2 * DAY);
  const number = (n) => Math.min(100, Math.max(0, Math.round(Number(n) || 0)));
  const players = [];
  let next = 0, missed = 0;
  // A day more on both sides: clocks that are wrong, and a try that ends up to 12 hours after its week.
  await Promise.all(Array.from({ length: 25 }, async () => {
    while (next < users.length) {
      const u = users[next++], look = () => finished(u.localId, week, starts - DAY, ends + DAY, token);
      const r = await look().catch(look).catch((error) => { console.error('Challenge result failed:', error.message); missed++; return null; });
      if (r) players.push({ name: u.displayName || '', email: u.email || '', made: Number(u.createdAt) || 0, admin: ADMIN_UIDS.has(u.localId), plan: attrsOf(u).plan || 'none',
        score: number(r.score), scores: (Array.isArray(r.scores) ? r.scores : []).slice(0, 5).map(number), at: Date.parse(r.date) || 0 });
    }
  }));
  players.sort((a, b) => b.score - a.score || a.at - b.at);
  return response.status(200).json({ week, now, starts, ends, players, missed });
}

async function addCode(body, token, response) {
  const name = String(body.name || '').trim().slice(0, 60), code = cleanCode(body.code);
  if (!name) return response.status(400).json({ error: 'Enter a name.' });
  if (!code) return response.status(400).json({ error: 'The code needs 3 to 20 letters or numbers.' });
  // A player's own invite code must stay theirs.
  const taken = playerCode(code) && await getDoc(`referralCodes/${playerCode(code)}`, token);
  if (taken || !(await createDoc('ambassadors', code, { name, active: true, discount: body.discount !== false, createdAt: Date.now() }, token))) return response.status(409).json({ error: 'That code is taken. Choose another one.' });
  return response.status(200).json({ ok: true, code });
}

async function changeCode(body, change, token, response) {
  const code = cleanCode(body.code), doc = code && await getDoc(`ambassadors/${code}`, token);
  if (!doc) return response.status(404).json({ error: 'That code does not exist.' });
  if (!(await replaceDoc(`ambassadors/${code}`, { ...doc.data, ...change }, doc.updateTime, token))) return response.status(409).json({ error: 'The code changed. Try again.' });
  return response.status(200).json({ ok: true });
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'The server is not set up for this yet.' });
  try {
    if (flooded(request, response, 'accounts', 60)) return;
    const user = await verifyUser(request);
    if (!user) return response.status(401).json({ error: 'Sign in first.' });
    if (!ADMIN_UIDS.has(user.uid)) return response.status(403).json({ error: 'Admins only.' });

    const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
    const token = await googleToken();
    if (body.action === 'add') return await addCode(body, token, response);
    if (body.action === 'switch') return await changeCode(body, { active: Boolean(body.active) }, token, response);
    if (body.action === 'discount') return await changeCode(body, { discount: Boolean(body.discount) }, token, response);
    if (body.action === 'challenge') return await challenge(body, token, response);

    const quiet = (what) => (error) => { console.error(what, error.message); return null; };
    const [users, subscriptions, ambassadors] = await Promise.all([allUsers(token), allSubscriptions().catch(quiet('Stripe list failed:')), ambassadorsOf(token).catch(quiet('Ambassador list failed:'))]);
    // The subscription carries the account's id (api/stripe-webhook.js), the account carries the subscription's.
    const byUid = new Map(), byId = new Map((subscriptions || []).map((s) => [s.id, s]));
    for (const s of subscriptions || []) if (s.metadata?.uid) byUid.set(s.metadata.uid, [...(byUid.get(s.metadata.uid) || []), s]);
    const matched = new Set();

    const accounts = users.map((u) => {
      const attrs = attrsOf(u); // unreadable: no package
      const own = [...new Set([byId.get(attrs.subscription), ...(byUid.get(u.localId) || [])])].filter(Boolean);
      own.forEach((s) => matched.add(s.id));
      // The one that runs now, or else the newest.
      const sub = own.sort((a, b) => RUNNING.has(b.status) - RUNNING.has(a.status) || b.created - a.created)[0];
      return {
        name: u.displayName || '', email: u.email || '', made: Number(u.createdAt) || 0,
        admin: ADMIN_UIDS.has(u.localId), plan: attrs.plan || 'none', own: ownPlanOf(attrs) || 'none', team: Boolean(attrs.team),
        sub: sub ? short(sub) : null, from: ambassadors?.from.get(u.localId) || null,
      };
    }).sort((a, b) => b.made - a.made);

    // Paid for, but tied to no account: somebody has to look at it. The id is for the link into Stripe.
    const noAccount = (subscriptions || []).filter((s) => PAID.has(s.status) && !matched.has(s.id))
      .map((s) => ({ id: s.id, cents: s.items?.data?.[0]?.price?.unit_amount || 0, began: ms(s.created), ...short(s) }));
    return response.status(200).json({ accounts, ambassadors: ambassadors && ambassadors.codes, stripe: Boolean(subscriptions), noAccount });
  } catch (error) {
    console.error('Accounts list failed:', error.message);
    return response.status(500).json({ error: 'Something went wrong. Try again in a minute.' });
  }
}
