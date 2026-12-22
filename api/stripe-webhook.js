// Stripe calls this after a checkout or any change to a subscription. It saves the player's package
// (starter, pro or team; "none" when the subscription ends or stops being paid) on their Firebase
// account as a custom claim. The pages and the AI conversion read it from there.
// It also handles paid Coach & Team invoices (sent from api/quote.js): "invoice.paid" for an invoice
// labelled metadata.kind = "team" creates the coach's team and emails the coach the team code.
//
// Settings needed on the server (never put these in the code):
//   STRIPE_WEBHOOK_SECRET     - the webhook's signing secret, from the Stripe dashboard (whsec_...)
//   STRIPE_SECRET_KEY         - a Stripe secret or restricted key that can update subscriptions
//   FIREBASE_SERVICE_ACCOUNT  - the Firebase service account key file, pasted whole (JSON)
//   RESEND_API_KEY            - for the team-code email (see api/team.js)
// Events the webhook needs: checkout.session.completed, customer.subscription.updated,
// customer.subscription.deleted and invoice.paid.
// A paid checkout also gives invite rewards (api/_referral.js): STRIPE_SECRET_KEY must be allowed to
// write customers (for the credit on the inviter's account).
import crypto from 'node:crypto';
import { googleToken as firebaseToken, getDoc, replaceDoc, createTeam, sendEmail, esc, PLANS } from './_firebase.js';
import { referralPurchase } from './_referral.js';

const PROJECT_ID = 'qb-sense';
// The monthly price of each package, in cents, as charged by the Stripe payment links: $20, $30, $75.
// The earlier test prices ($19, $39, $99) still map, for subscriptions started before the change.
// The yearly prices ($200 Rookie, $300 Varsity, two months free) map to the same packages.
const PLAN_BY_AMOUNT = { 2000: 'starter', 3000: 'pro', 7500: 'team', 1900: 'starter', 3900: 'pro', 9900: 'team', 20000: 'starter', 30000: 'pro' };
const PAYING = new Set(['active', 'trialing']);
// Stripe signs each call; calls older than this are refused, so a recorded call cannot be replayed.
const TOLERANCE_SECONDS = 300;

// Read the request exactly as sent: the signature is checked against the raw bytes.
export const config = { api: { bodyParser: false } };

async function rawBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

function signedByStripe(raw, header, secret) {
  const parts = String(header || '').split(',').map((part) => part.split('='));
  const time = Number((parts.find(([key]) => key === 't') || [])[1]);
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!time || !signatures.length) return false;
  if (Math.abs(Date.now() / 1000 - time) > TOLERANCE_SECONDS) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${time}.`).update(raw).digest();
  return signatures.some((value) => {
    const given = Buffer.from(value, 'hex');
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
}

// A short-lived Google access token for the Firebase service account.
async function googleToken() {
  const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/identitytoolkit',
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

// The package currently saved on the account, if any; null if there is no such account.
async function savedPlan(uid, token) {
  const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: [uid] }),
  });
  if (!result.ok) throw new Error(`Reading the account failed (${result.status})`);
  const user = ((await result.json()).users || [])[0];
  if (!user) return null;
  try {
    return user.customAttributes ? JSON.parse(user.customAttributes) : {};
  } catch (error) {
    return {};
  }
}

// Saves the package on the Firebase account. The player's pages pick it up on their next token refresh.
// A change to an old subscription (one the player already replaced) does not touch the current package.
// A player on a team (api/team.js) keeps the team's package: "ownPlan" is the player's own
// subscription, "teamPlan" the team's, and "plan" (what the pages read) the better of the two.
const LEVEL = { none: 0, starter: 1, pro: 2, team: 3 };
async function savePlan(uid, plan, subscription, onlyIfCurrent = false) {
  const token = await googleToken();
  const saved = await savedPlan(uid, token);
  // A player who deleted their account (api/delete-account.js): Stripe still reports the subscription that ended with it.
  // A new checkout for an account that is not there must keep failing, so that somebody notices.
  if (!saved) { if (onlyIfCurrent) return; throw new Error(`No account ${uid} for subscription ${subscription}`); }
  if (onlyIfCurrent && saved.subscription && saved.subscription !== subscription) return;
  const teamPlan = saved.team ? saved.teamPlan || 'none' : 'none';
  const best = (LEVEL[teamPlan] || 0) > (LEVEL[plan] || 0) ? teamPlan : plan;
  const attrs = { ...saved, ownPlan: plan, subscription, plan: best };
  const result = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(attrs) }),
  });
  if (!result.ok) throw new Error(`Saving the package failed (${result.status})`);
}

// Labels the subscription with the player's account, so later changes (upgrade, cancel, failed
// payment) can be matched back to that player.
async function labelSubscription(id, uid, plan) {
  const result = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ 'metadata[uid]': uid, 'metadata[plan]': plan }),
  });
  if (!result.ok) throw new Error(`Labelling the subscription failed (${result.status})`);
}

// The package of a subscription, from its price (for a checkout that cost $0 because of a free trial).
async function subscriptionPlan(id) {
  const result = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
  });
  if (!result.ok) throw new Error(`Reading the subscription failed (${result.status})`);
  const sub = await result.json();
  const price = sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].price;
  return PLAN_BY_AMOUNT[price && price.unit_amount] || null;
}

// Firebase account ids are letters and digits.
const validUid = (uid) => typeof uid === 'string' && /^[A-Za-z0-9]{1,128}$/.test(uid);

// A paid Coach & Team invoice: create the team (once, even if Stripe sends the event twice) and email
// the coach the code.
const TEAM_NAMES = { starter: 'Rookie', pro: 'Varsity', team: 'All-Pro' };
async function teamInvoicePaid(invoice) {
  const meta = invoice.metadata || {};
  const quoteId = String(meta.quoteId || '');
  if (!/^[A-Za-z0-9]{1,64}$/.test(quoteId) || !validUid(meta.uid)) return;
  const token = await firebaseToken();
  const doc = await getDoc(`quoteRequests/${quoteId}`, token);
  if (!doc) throw new Error(`Paid invoice ${invoice.id} has no quote ${quoteId}`);
  const q = doc.data;
  if (q.status === 'paid' && q.teamCode) return;
  // Claim it, so a second delivery of the same event does not make a second team. A claim older than
  // two minutes is a failed attempt, which is tried again.
  if (q.status === 'creating' && Date.now() - (q.creatingAt || 0) < 2 * 60 * 1000) throw new Error('Team is being created; retry later');
  if (!(await replaceDoc(`quoteRequests/${quoteId}`, { ...q, status: 'creating', creatingAt: Date.now() }, doc.updateTime, token))) throw new Error('Quote changed; retry');
  const seats = Math.max(1, Math.min(500, Math.floor(Number(meta.seats)) || q.seats || 1));
  const plan = PLANS.includes(meta.plan) ? meta.plan : 'team';
  const months = Math.max(1, Math.min(36, Math.floor(Number(meta.months)) || 12));
  const name = String(meta.teamName || q.teamName || q.organization || 'Team').slice(0, 80);
  const paidUntil = Date.now() + Math.round(months * 30.44 * 24 * 60 * 60 * 1000);
  const coachEmail = q.accountEmail || q.email;
  const code = await createTeam({ coachUid: meta.uid, coachEmail, name, seats, plan, createdBy: 'stripe',
    extra: { quoteId, invoiceId: invoice.id, paidUntil, amountPaid: invoice.amount_paid || 0 } }, token);
  const fresh = await getDoc(`quoteRequests/${quoteId}`, token);
  await replaceDoc(`quoteRequests/${quoteId}`, { ...fresh.data, status: 'paid', teamCode: code, paidAt: Date.now() }, fresh.updateTime, token);
  const until = new Date(paidUntil).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const link = 'https://qbsense.com/index.html#players';
  await sendEmail({
    to: q.email, replyTo: 'hello@qbsense.com',
    subject: `Your QB Sense team is ready: ${name}`,
    text: `Hi ${q.name},\n\nThanks for your payment. Your team ${name} is ready.\n\nTeam code: ${code}\nSeats: ${seats} players (plus you)\nPackage: ${TEAM_NAMES[plan]}\nAccess until: ${until}\n\nAdd your players:\n1. Log in at ${link} with ${coachEmail}\n2. On the Players tab, under Team stats, add each player's email. They get an invite and join as soon as they sign in.\n   Or share the team code: they enter it under Pricing > Coach & Team.\n\nEach player trains on their own account, at practice or at home, and you see their drill stats on the Players tab.\n\nQuestions? Reply to this email.\n\nQB Sense`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111827;max-width:560px"><p>Hi ${esc(q.name)},</p><p>Thanks for your payment. Your team <b>${esc(name)}</b> is ready.</p>`
      + `<p style="font-size:22px;letter-spacing:.08em;background:#F3F4F6;border-radius:8px;padding:12px 16px;display:inline-block;margin:4px 0"><b>${esc(code)}</b></p>`
      + `<p>Seats: <b>${seats}</b> players (plus you)<br>Package: <b>${esc(TEAM_NAMES[plan])}</b><br>Access until: <b>${esc(until)}</b></p>`
      + `<p><a href="${link}" style="display:inline-block;background:#14532D;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Add your players</a></p>`
      + `<p>Log in with <b>${esc(coachEmail)}</b>. On the <b>Players</b> tab, under Team stats, add each player's email: they get an invite and join as soon as they sign in. Or share the team code; they enter it under Pricing &gt; Coach &amp; Team.</p>`
      + `<p>Each player trains on their own account, at practice or at home, and you see their drill stats on the Players tab.</p><p style="color:#6B7280;font-size:13px">Questions? Reply to this email.</p></div>`,
  });
  await sendEmail({
    to: 'hello@qbsense.com',
    subject: `Paid: ${name} (${seats} seats) — team ${code} created`,
    text: `${q.organization}: invoice ${invoice.id} paid (${(invoice.amount_paid / 100).toFixed(2)} ${String(invoice.currency).toUpperCase()}). Team ${code} was created for ${coachEmail}, ${seats} seats, ${TEAM_NAMES[plan]}, until ${until}. The coach was emailed the code.`,
  });
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY || !process.env.FIREBASE_SERVICE_ACCOUNT) {
    return response.status(500).json({ error: 'The webhook is not configured on the server.' });
  }

  const raw = await rawBody(request);
  if (!signedByStripe(raw, request.headers['stripe-signature'], secret)) {
    return response.status(400).json({ error: 'Signature check failed.' });
  }

  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch (error) {
    return response.status(400).json({ error: 'Not valid JSON.' });
  }

  try {
    const item = event.data && event.data.object;
    if (event.type === 'checkout.session.completed') {
      // The checkout link carries the player's account id as client_reference_id.
      const uid = item.client_reference_id;
      // A Varsity checkout starts with a 3-day free trial (since 2026-12-18), where the checkout's amount
      // can be $0: then the package is read from the subscription's price.
      const plan = PLAN_BY_AMOUNT[item.amount_subtotal] || (item.subscription ? await subscriptionPlan(item.subscription) : null);
      if (item.mode === 'subscription' && item.subscription && validUid(uid) && plan) {
        await labelSubscription(item.subscription, uid, plan);
        await savePlan(uid, plan, item.subscription);
        // Invite rewards, only once the package is saved. If this fails, Stripe retries the whole
        // event; the steps above are safe to repeat, and so is the reward (it is never given twice).
        if (item.payment_status === 'paid') await referralPurchase(uid, await firebaseToken());
      }
    } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const uid = item.metadata && item.metadata.uid;
      if (validUid(uid)) {
        const price = item.items && item.items.data && item.items.data[0] && item.items.data[0].price;
        const paying = event.type === 'customer.subscription.updated' && PAYING.has(item.status);
        const plan = paying ? PLAN_BY_AMOUNT[price && price.unit_amount] || 'none' : 'none';
        await savePlan(uid, plan, item.id, true);
      }
    } else if (event.type === 'invoice.paid' && item.metadata && item.metadata.kind === 'team') {
      await teamInvoicePaid(item);
    } else if (event.type === 'invoice.paid' && item.amount_paid > 0) {
      // The first real payment after a free trial: invite rewards were not given at the $0 checkout, so
      // they are given now (referralPurchase never gives one twice, so later renewals change nothing).
      const sub = (item.parent && item.parent.subscription_details) || item.subscription_details || {};
      const uid = sub.metadata && sub.metadata.uid;
      if (validUid(uid)) await referralPurchase(uid, await firebaseToken());
    }
    // Other events are acknowledged and ignored.
    return response.status(200).json({ received: true });
  } catch (error) {
    // A failure answers 500, so Stripe tries again later.
    console.error('Stripe webhook:', error.message);
    return response.status(500).json({ error: 'Could not update the package. Stripe will retry.' });
  }
}
