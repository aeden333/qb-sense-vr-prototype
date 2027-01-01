// The parent page (parents.html) asks this before it lets a parent pay, and again after paying.
//
// POST /api/parent-page  { player, stats, offer }  ->  { found, plan, failed, stats, own }
//   player  the player's account id, carried by the link the player shared ("Show my parent")
//   found   whether that account exists, so nobody pays for an account that does not
//   plan    the account's package (none, starter, pro or team), so nobody pays for one it already has
//   failed  whether the last payment for its package failed. Stripe tries again, and the package is off until then:
//           change the card, no second subscription (also asked by plan-gate.js for the player's own page)
//   stats   only when asked ({ stats: true }) and the account has no package: counts from the player's
//           saved results (see resultStats), or null
//   own     only when asked ({ offer: true }) and the player signed up with an ambassador's code: their first-month
//           discount as in api/offer.js, without whose code it was. Absent for everyone else.
// Nothing else about the account (no name, no email, no single result) is ever returned.
import { googleToken, readAttrs, listDocs, stripe, flooded, ADMIN_UIDS, LEVEL } from './_firebase.js';
import { welcomeOffer } from './_referral.js';

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  response.setHeader('Cache-Control', 'no-store');
  if (flooded(request, response, 'parent', 60)) return;
  let body;
  try { body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {}; } catch (error) { body = {}; }
  const player = body && body.player;
  // Firebase account ids are letters and digits (the same check as api/stripe-webhook.js).
  if (typeof player !== 'string' || !/^[A-Za-z0-9]{10,128}$/.test(player)) return response.status(200).json({ found: false, plan: 'none' });
  // Each answer may read all of a player's results, so also per player, whoever asks.
  if (flooded(request, response, 'parent-player', 30, player)) return;
  try {
    const token = await googleToken();
    const attrs = await readAttrs(player, token);
    if (!attrs) return response.status(200).json({ found: false, plan: 'none' });
    const plan = ADMIN_UIDS.has(player) ? 'team' : Object.hasOwn(LEVEL, attrs.plan) ? attrs.plan : 'none';
    // Results help a parent decide, so only while there is something to buy; a failed read just leaves them out.
    let stats = null, failed = false;
    if (plan === 'none' && attrs.subscription) {
      try { failed = ['past_due', 'unpaid'].includes((await stripe(`subscriptions/${encodeURIComponent(attrs.subscription)}`)).status); } catch (error) { console.error('Parent page payment:', error.message); }
    }
    if (plan === 'none' && body.stats) {
      try { stats = await resultStats(player, token); } catch (error) { console.error('Parent page results:', error.message); }
    }
    const own = plan === 'none' && !failed && body.offer ? await welcomeOffer(player, attrs, token) : null;
    return response.status(200).json({ found: true, plan, failed, stats, ...(own ? { own } : {}) });
  } catch (error) {
    console.error('Parent page:', error.message);
    return response.status(500).json({ error: 'The account could not be checked. Try again in a minute.' });
  }
}

// The player's results in short, for the parent page: how many sessions and plays, and how many were the
// right read, overall and per drill. Counts only: the saved results also hold the player's email, which
// never leaves the server.
const DRILL_NAMES = {
  readthrow: 'Read & Throw', twominute: 'Two-Minute Drill', game: 'Game Situations', redzone: 'Red-Zone',
  progression: 'Progression Reads', blitz: 'Blitz Recognition', pocket: 'Pocket Pressure 3D', blitz3d: 'Blitz 3D', rpo: 'RPO 3D',
};
export async function resultStats(uid, token) {
  const per = {};
  for (const d of await listDocs(`users/${uid}/results`, token)) {
    const name = DRILL_NAMES[String(d.data.key || '').replace(/^qbsense_|_results$/g, '')];
    let r = null;
    try { r = JSON.parse(d.data.data || '{}'); } catch (error) { continue; }
    const total = Math.max(0, Math.floor(Number(r && r.total) || 0));
    if (!name || !total) continue;
    let correct = Number(r.correct);
    if (!Number.isFinite(correct)) correct = Math.round((Number(r.accuracy) || 0) * total / 100);
    const row = per[name] || (per[name] = { sessions: 0, plays: 0, good: 0 });
    row.sessions += 1; row.plays += total; row.good += Math.min(total, Math.max(0, Math.round(correct)));
  }
  const rows = Object.entries(per).sort((a, b) => b[1].plays - a[1].plays);
  const plays = rows.reduce((s, [, r]) => s + r.plays, 0);
  if (!plays) return null;
  const good = rows.reduce((s, [, r]) => s + r.good, 0);
  return {
    sessions: rows.reduce((s, [, r]) => s + r.sessions, 0), plays, good: Math.round(good / plays * 100),
    drills: rows.slice(0, 5).map(([name, r]) => ({ name, plays: r.plays, good: Math.round(r.good / r.plays * 100) })),
  };
}
