// Invite links: each player gets a personal link (https://qbsense.com/landing.html?ref=CODE). When a
// friend signs up with it and buys a package, the player gets 25% off a month (see api/_referral.js).
//
// POST /api/referral  with the player's Firebase ID token (Authorization: Bearer ...) and a JSON body:
//   { action: 'status' }        the player's invite code (made on first use) and how their invites are going
//   { action: 'claim', code }   a new player records the code they signed up with: a friend's or an ambassador's
// Without a login, for the sign-up form (signup-code.js):
//   { action: 'check', code }   is this a code?
import { flooded, googleToken, verifyUser, readAttrs, accountCreatedAt, ownPlanOf, getDoc, createDoc, queryEqual, newCode, stripe } from './_firebase.js';
import { rewardCents, creditRewards, cleanCode, playerCode, codeOwner } from './_referral.js';

// An invite only counts for a new account, made within this many days.
const NEW_ACCOUNT_DAYS = 14;
// A few checks per visitor, so that nobody can try out codes (kept per server instance).
const checks = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (checks.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (checks.size > 5000) checks.clear();
  checks.set(ip, [...list, now]);
  return list.length >= 20;
}

// The player's own invite code, made the first time they ask for it.
async function ownCode(uid, token) {
  const mine = await getDoc(`referralOwners/${uid}`, token);
  if (mine) return mine.data.code;
  let code = null;
  for (let tries = 0; tries < 5 && !code; tries++) {
    const candidate = newCode();
    if (await createDoc('referralCodes', candidate, { uid, createdAt: Date.now() }, token)) code = candidate;
  }
  if (!code) throw new Error('Could not make a unique invite code');
  // Two first visits at once: keep whichever was saved first (the other code still points to this player).
  if (!(await createDoc('referralOwners', uid, { code, createdAt: Date.now() }, token))) return (await getDoc(`referralOwners/${uid}`, token)).data.code;
  return code;
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'Invites are not set up on the server yet.' });
  let body;
  try { body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {}; } catch (error) { body = {}; }
  if (flooded(request, response, 'referral')) return;
  if (body.action === 'check') {
    if (tooMany(String(request.headers['x-forwarded-for'] || '').split(',')[0])) return response.status(429).json({ error: 'Too many tries. Wait a few minutes.' });
    try {
      const raw = cleanCode(body.code), found = raw && await codeOwner(raw, await googleToken());
      return found ? response.status(200).json({ ok: true }) : response.status(404).json({ error: 'That code is not valid.' });
    } catch (error) {
      console.error('Referral check:', error.message);
      return response.status(500).json({ error: 'Something went wrong. Try again in a minute.' });
    }
  }
  const user = await verifyUser(request);
  if (!user) return response.status(401).json({ error: 'Sign in first.' });
  if (flooded(request, response, 'referral-account', 60, user.uid)) return;
  try {
    const token = await googleToken();
    const action = String(body.action || '');

    if (action === 'status') {
      const code = await ownCode(user.uid, token);
      // A reward that was waiting for this player's package goes on as soon as they have one.
      if (process.env.STRIPE_SECRET_KEY) await creditRewards(user.uid, token).catch((error) => console.error('Invite reward:', error.message));
      const friends = await queryEqual('referrals', 'inviter', user.uid, token);
      const count = (status) => friends.filter((d) => status.includes(d.data.status)).length;
      const attrs = (await readAttrs(user.uid, token)) || {};
      const plan = ownPlanOf(attrs);
      // Yearly players: their rewards add up and all come off the next yearly bill.
      let billing = null;
      if (attrs.subscription && process.env.STRIPE_SECRET_KEY) {
        try {
          const sub = await stripe(`subscriptions/${encodeURIComponent(attrs.subscription)}`);
          const price = sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].price;
          if (price && price.recurring) billing = { interval: price.recurring.interval, priceCents: price.unit_amount };
        } catch (error) { console.error('Invite billing:', error.message); }
      }
      return response.status(200).json({
        yearly: !!billing && billing.interval === 'year',
        billPriceCents: billing ? billing.priceCents : null,
        code,
        joined: friends.length,
        bought: count(['earned', 'credited']),
        credited: count(['credited']),
        waiting: count(['earned']),
        creditCents: friends.reduce((sum, d) => sum + (d.data.status === 'credited' ? Number(d.data.amount) || 0 : 0), 0),
        rewardCents: rewardCents(plan),
      });
    }

    if (action === 'claim') {
      const code = cleanCode(body.code);
      if (!code) return response.status(400).json({ error: 'That invite code is not valid.', reason: 'invalid' });
      const owner = await codeOwner(code, token);
      if (!owner) return response.status(404).json({ error: 'That invite code is not valid.', reason: 'unknown' });
      const inviter = owner.uid;
      if (inviter && inviter === user.uid) return response.status(400).json({ error: 'That is your own invite link.', reason: 'own' });
      const created = await accountCreatedAt(user.uid, token);
      if (!created || Date.now() - created > NEW_ACCOUNT_DAYS * 24 * 60 * 60 * 1000) {
        return response.status(409).json({ error: 'Invite links are for new accounts.', reason: 'not-new' });
      }
      const attrs = (await readAttrs(user.uid, token)) || {};
      if (attrs.subscription || ownPlanOf(attrs) !== 'none') {
        return response.status(409).json({ error: 'Invite links are for players who have not bought a package yet.', reason: 'has-package' });
      }
      const saved = await createDoc('referrals', user.uid, { ...(inviter ? { inviter, code: playerCode(code) } : { ambassador: owner.ambassador, code, ...(owner.discount ? {} : { discount: false }) }), status: 'joined', createdAt: Date.now() }, token);
      if (!saved) return response.status(409).json({ error: 'You already joined with an invite.', reason: 'already' });
      return response.status(200).json({ ok: true });
    }

    return response.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Referral:', error.message);
    return response.status(500).json({ error: 'Something went wrong. Try again in a minute.' });
  }
}
