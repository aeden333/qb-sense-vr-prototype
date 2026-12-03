// Invite rewards, shared by api/referral.js and api/stripe-webhook.js (Vercel does not turn files
// starting with "_" into endpoints).
//
// The deal: a player shares their invite link. When a friend who signed up with it buys a package,
// the player gets 50% off a month: half of their own package's monthly price ($10 on Rookie, $15 on
// Varsity), as a credit on their Stripe account that comes off their next bill. Rewards add up.
// A player with no package of their own yet keeps the reward until they buy one.
//
// Stored in Firestore, written only by this server (the Firebase service account):
//   referralCodes/{CODE}    { uid, createdAt }           whose invite code this is
//   referralOwners/{uid}    { code, createdAt }          a player's own invite code
//   referrals/{friendUid}   { inviter, code, createdAt, status, ... }   one per invited friend:
//     status "joined"    the friend signed up with the link
//            "earned"    the friend bought a package: the inviter's reward is waiting
//            "credited"  the reward is on the inviter's Stripe account ("amount" in cents)
import { readAttrs, ownPlanOf, getDoc, replaceDoc, queryEqual, stripe } from './_firebase.js';

// Half of each package's monthly price, in cents.
export const HALF_MONTH = { starter: 1000, pro: 1500, team: 3750 };
const PAYING = new Set(['active', 'trialing', 'past_due']);

// A friend (uid) just paid for a package: if a player invited them, that player earns their reward.
// Then this buyer's own waiting rewards (as an inviter) are credited, now that they have a package.
// Safe to run more than once for the same purchase (Stripe retries webhooks).
export async function referralPurchase(uid, token) {
  const ref = await getDoc(`referrals/${uid}`, token);
  if (ref && ref.data.status === 'joined') {
    await replaceDoc(`referrals/${uid}`, { ...ref.data, status: 'earned', paidAt: Date.now() }, ref.updateTime, token);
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
  if (!HALF_MONTH[plan] || !attrs.subscription) return 0;
  const subscription = await stripe(`subscriptions/${encodeURIComponent(attrs.subscription)}`);
  if (!PAYING.has(subscription.status) || !subscription.customer) return 0;
  const customer = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const currency = subscription.currency || 'usd';
  const amount = HALF_MONTH[plan];
  // Credits already on the account (from an earlier try that stopped half way), by friend.
  const done = new Set(((await stripe(`customers/${encodeURIComponent(customer)}/balance_transactions?limit=100`)).data || [])
    .map((t) => t.metadata && t.metadata.referralFriend).filter(Boolean));
  let credited = 0;
  for (const d of waiting) {
    if (!done.has(d.id)) {
      // A negative balance is a credit: Stripe takes it off the next bill.
      await stripe(`customers/${encodeURIComponent(customer)}/balance_transactions`, {
        amount: String(-amount), currency,
        description: 'Invite reward: 50% off a month (a friend you invited joined QB Sense)',
        'metadata[referralFriend]': d.id,
      }, 'POST', { idempotencyKey: `qbsense-referral-${d.id}` });
    }
    await replaceDoc(`referrals/${d.id}`, { ...d.data, status: 'credited', amount, currency, creditedAt: Date.now() }, d.updateTime, token);
    credited++;
  }
  return credited;
}
