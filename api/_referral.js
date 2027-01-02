// Invite rewards and the ambassadors' discount, shared by several files in api/ (Vercel does not turn files
// starting with "_" into endpoints).
//
// The deal: a player shares their invite link. When a friend who signed up with it buys a package,
// the player gets 25% off a month: a quarter of their own package's monthly price ($5 on Rookie,
// $7.50 on Varsity, $18.75 on All-Pro), as a credit on their Stripe account that comes off their next
// bill. Rewards add up. A player with no package of their own yet keeps the reward until they buy one.
// Each reward keeps the rate it was earned at ("rate" on the referral): rewards earned before the
// change to 25% have no rate and still pay 50%.
//
// Stored in Firestore, written only by this server (the Firebase service account):
//   referralCodes/{CODE}    { uid, createdAt }           whose invite code this is
//   referralOwners/{uid}    { code, createdAt }          a player's own invite code
//   ambassadors/{CODE}      { name, active, createdAt, discount }   a code made by an admin for someone who promotes QB Sense
//                                                         (api/accounts.js). It earns no reward: it shows who came from them.
//                                                         "discount" false: its players get no 25% off (below).
//   referrals/{friendUid}   { inviter, code, createdAt, status, ... }   one per invited friend
//                           (with an ambassador's code: "ambassador" instead of "inviter", "promo", "promoCount" for the
//                           discount below, and "discount" false when the code gave none on the day they joined):
//     status "joined"    the friend signed up with the link
//            "earned"    the friend bought a package: the inviter's reward is waiting
//            "credited"  the reward is on the inviter's Stripe account ("amount" in cents)
import { readAttrs, ownPlanOf, getDoc, replaceDoc, queryEqual, stripe } from './_firebase.js';

// Each package's monthly price, in cents, and the share of it an invite reward takes off (percent).
export const MONTH_PRICE = { starter: 2000, pro: 3000, team: 7500 };
export const REWARD_RATE = 25;
// Rewards earned before REWARD_RATE was set have no "rate" and keep the old 50%.
const OLD_RATE = 50;
export const rewardCents = (plan, rate = REWARD_RATE) => (MONTH_PRICE[plan] ? Math.round(MONTH_PRICE[plan] * rate / 100) : null);
// A code as it was typed or came with a link: capitals and digits only. A player's code has 8 of them.
export const cleanCode = (code) => { const raw = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return raw.length >= 3 && raw.length <= 20 ? raw : null; };
export const playerCode = (raw) => (raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : null);
// Whose code this is: { ambassador: CODE, discount: true or false }, { uid } of a player, or null.
export async function codeOwner(raw, token) {
  const [ambassador, player] = await Promise.all([getDoc(`ambassadors/${raw}`, token), playerCode(raw) ? getDoc(`referralCodes/${playerCode(raw)}`, token) : null]);
  if (ambassador) return ambassador.data.active ? { ambassador: raw, discount: ambassador.data.discount !== false } : null;
  return player ? { uid: player.data.uid } : null;
}
// A new player who signed up with an ambassador's code gets 25% off the first month they pay for, once, on the
// monthly packages. Each of these players gets a promotion code of their own in Stripe that works one time
// ("promo" on the referral), so the discount cannot be used twice or passed around. All of them belong to one
// coupon: deleting it in Stripe switches the discount off on every page. A single code can be made without the discount
// (accounts.html): its players are then treated like everyone else. Changing a code later counts for new players only.
export const WELCOME_RATE = 25;
const WELCOME_COUPON = 'AMBASSADOR25';
// When the coupon was made (0: there is none, or it is not 25% off once). Stripe is asked at most once a minute.
let coupon = null, couponUntil = 0;
export function welcomeReady() {
  if (!coupon || Date.now() > couponUntil) {
    const mine = coupon = readCoupon();
    couponUntil = Date.now() + 60 * 1000;
    mine.catch(() => { if (coupon === mine) coupon = null; });
  }
  return coupon;
}
async function readCoupon() {
  try {
    const c = await stripe(`coupons/${WELCOME_COUPON}`);
    return c.valid && Number(c.percent_off) === WELCOME_RATE && c.duration === 'once' ? c.created : 0;
  } catch (error) {
    if (error.status === 404) return 0;
    throw error;
  }
}

// The first-month discount of this player: null when they did not come from an ambassador, or with a code that gives
// no discount (then the launch offer in api/offer.js is theirs), otherwise { own: true, offer: { code, percent } } or
// { own: true, offer: null }.
// "unavailable": Stripe or the database did not answer. Then no discount is promised, and the pages say so.
export async function welcomeOffer(uid, attrs, token) {
  const none = { own: true, offer: null };
  try {
    const ref = await getDoc(`referrals/${uid}`, token);
    if (!ref || !ref.data.ambassador || ref.data.discount === false) return null;
    const since = await welcomeReady();
    if (!since) return null;
    // Only until their first payment.
    if (ref.data.status !== 'joined' || ownPlanOf(attrs) !== 'none') return none;
    if (ref.data.promo) {
      const promo = await stripe(`promotion_codes/${encodeURIComponent(ref.data.promo)}`);
      if (promo.active && !promo.times_redeemed) return { own: true, offer: { code: promo.code, percent: WELCOME_RATE } };
      // Used, but the free trial ended without a payment: the first month they pay for is still to come.
      if (promo.times_redeemed && !(await endedUnpaid(attrs.subscription, promo.created))) return none;
      // Switched off by hand in Stripe, for this player alone.
      if (!promo.times_redeemed && promo.created >= since) return none;
    }
    const count = Number(ref.data.promoCount) || 0;
    // Two tabs at once: the same idempotency key, so both get the same code. It changes every 10 minutes, because
    // Stripe repeats its answer to a key for a day, also when that was an error.
    const made = await stripe('promotion_codes', {
      'promotion[type]': 'coupon', 'promotion[coupon]': WELCOME_COUPON, max_redemptions: '1',
      'metadata[ambassador]': ref.data.ambassador,
    }, 'POST', { idempotencyKey: `qbsense-ambassador-${uid}-${count}-${since}-${Math.floor(Date.now() / 600000)}` });
    if (!(await replaceDoc(`referrals/${uid}`, { ...ref.data, promo: made.id, promoCount: count + 1 }, ref.updateTime, token))) {
      const now = await getDoc(`referrals/${uid}`, token);
      if (!now || now.data.promo !== made.id) throw new Error('the referral changed meanwhile');
    }
    return { own: true, offer: { code: made.code, percent: WELCOME_RATE } };
  } catch (error) {
    console.error('Ambassador discount:', error.message);
    return { ...none, unavailable: true };
  }
}
// The subscription that used the code is over (the referral still says "joined", so nothing was ever paid).
async function endedUnpaid(subscription, since) {
  if (!subscription) return false;
  const s = await stripe(`subscriptions/${encodeURIComponent(subscription)}`);
  return s.created >= since && (s.status === 'canceled' || s.status === 'incomplete_expired');
}

const PAYING = new Set(['active', 'trialing', 'past_due']);

// A friend (uid) just paid for a package: if a player invited them, that player earns their reward.
// Then this buyer's own waiting rewards (as an inviter) are credited, now that they have a package.
// Safe to run more than once for the same purchase (Stripe retries webhooks).
export async function referralPurchase(uid, token) {
  const ref = await getDoc(`referrals/${uid}`, token);
  if (ref && ref.data.status === 'joined') {
    await replaceDoc(`referrals/${uid}`, { ...ref.data, status: 'earned', paidAt: Date.now(), rate: REWARD_RATE }, ref.updateTime, token);
  }
  const inviter = ref && ref.data.inviter;
  if (inviter) await creditRewards(inviter, token);
  await creditRewards(uid, token);
}

// Puts every waiting reward of this inviter on their Stripe account, if they have a paid package.
export async function creditRewards(inviter, token) {
  const waiting = (await queryEqual('referrals', 'inviter', inviter, token)).filter((d) => d.data.status === 'earned');
  if (!waiting.length) return 0;
  const attrs = (await readAttrs(inviter, token)) || {};
  const plan = ownPlanOf(attrs);
  // No package of their own (or only a team's): the reward waits until they buy one.
  if (!MONTH_PRICE[plan] || !attrs.subscription) return 0;
  const subscription = await stripe(`subscriptions/${encodeURIComponent(attrs.subscription)}`);
  if (!PAYING.has(subscription.status) || !subscription.customer) return 0;
  const customer = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const currency = subscription.currency || 'usd';
  // Credits already on the account (from an earlier try that stopped half way), by friend.
  const done = new Set(((await stripe(`customers/${encodeURIComponent(customer)}/balance_transactions?limit=100`)).data || [])
    .map((t) => t.metadata && t.metadata.referralFriend).filter(Boolean));
  let credited = 0;
  for (const d of waiting) {
    const rate = Number(d.data.rate) || OLD_RATE;
    const amount = rewardCents(plan, rate);
    if (!done.has(d.id)) {
      // A negative balance is a credit: Stripe takes it off the next bill.
      await stripe(`customers/${encodeURIComponent(customer)}/balance_transactions`, {
        amount: String(-amount), currency,
        description: `Invite reward: ${rate}% off a month (a friend you invited joined QB Sense)`,
        'metadata[referralFriend]': d.id,
      }, 'POST', { idempotencyKey: `qbsense-referral-${d.id}` });
    }
    await replaceDoc(`referrals/${d.id}`, { ...d.data, status: 'credited', amount, currency, creditedAt: Date.now() }, d.updateTime, token);
    credited++;
  }
  return credited;
}
