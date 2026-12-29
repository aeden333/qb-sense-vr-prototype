// The list of every account and its package, for the page accounts.html. Admin accounts only.
//
// POST /api/accounts  with the admin's Firebase ID token (Authorization: Bearer ...). Only reads, changes nothing.
//
// The package comes from the account itself (what the drills check). Stripe adds how it is paid: trial, dates, failed
// payments. If Stripe does not answer, the list still comes, with "stripe: false".
//
// Settings needed on the server: FIREBASE_SERVICE_ACCOUNT, STRIPE_SECRET_KEY.
import { ADMIN_UIDS, PROJECT_ID, googleToken, verifyUser, ownPlanOf, stripe } from './_firebase.js';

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

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'The server is not set up for this yet.' });
  try {
    const user = await verifyUser(request);
    if (!user) return response.status(401).json({ error: 'Sign in first.' });
    if (!ADMIN_UIDS.has(user.uid)) return response.status(403).json({ error: 'Admins only.' });

    const [users, subscriptions] = await Promise.all([googleToken().then(allUsers), allSubscriptions().catch((error) => { console.error('Stripe list failed:', error.message); return null; })]);
    // The subscription carries the account's id (api/stripe-webhook.js), the account carries the subscription's.
    const byUid = new Map(), byId = new Map((subscriptions || []).map((s) => [s.id, s]));
    for (const s of subscriptions || []) if (s.metadata?.uid) byUid.set(s.metadata.uid, [...(byUid.get(s.metadata.uid) || []), s]);
    const matched = new Set();

    const accounts = users.map((u) => {
      let attrs = {};
      try { attrs = u.customAttributes ? JSON.parse(u.customAttributes) : {}; } catch (error) { /* unreadable: no package */ }
      const own = [...new Set([byId.get(attrs.subscription), ...(byUid.get(u.localId) || [])])].filter(Boolean);
      own.forEach((s) => matched.add(s.id));
      // The one that runs now, or else the newest.
      const sub = own.sort((a, b) => RUNNING.has(b.status) - RUNNING.has(a.status) || b.created - a.created)[0];
      return {
        name: u.displayName || '', email: u.email || '', made: Number(u.createdAt) || 0,
        admin: ADMIN_UIDS.has(u.localId), plan: attrs.plan || 'none', own: ownPlanOf(attrs) || 'none', team: Boolean(attrs.team),
        sub: sub ? short(sub) : null,
      };
    }).sort((a, b) => b.made - a.made);

    // Paid for, but tied to no account: somebody has to look at it.
    const loose = (subscriptions || []).filter((s) => PAID.has(s.status) && !matched.has(s.id)).length;
    return response.status(200).json({ accounts, stripe: Boolean(subscriptions), loose });
  } catch (error) {
    console.error('Accounts list failed:', error.message);
    return response.status(500).json({ error: 'The list could not be loaded. Try again.' });
  }
}
