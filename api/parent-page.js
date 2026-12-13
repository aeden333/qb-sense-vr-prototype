// The parent page (parents.html) asks this before it lets a parent pay, and again after paying.
//
// POST /api/parent-page  { player }  ->  { found, plan }
//   player  the player's account id, carried by the link the player shared ("Show my parent")
//   found   whether that account exists, so nobody pays for an account that does not
//   plan    the account's package (none, starter, pro or team), so nobody pays for one it already has
// Nothing else about the account (no name, no email) is ever returned.
import { googleToken, readAttrs, ADMIN_UIDS, LEVEL } from './_firebase.js';

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  response.setHeader('Cache-Control', 'no-store');
  let body;
  try { body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {}; } catch (error) { body = {}; }
  const player = body && body.player;
  // Firebase account ids are letters and digits (the same check as api/stripe-webhook.js).
  if (typeof player !== 'string' || !/^[A-Za-z0-9]{10,128}$/.test(player)) return response.status(200).json({ found: false, plan: 'none' });
  try {
    const attrs = await readAttrs(player, await googleToken());
    if (!attrs) return response.status(200).json({ found: false, plan: 'none' });
    const plan = ADMIN_UIDS.has(player) ? 'team' : Object.hasOwn(LEVEL, attrs.plan) ? attrs.plan : 'none';
    return response.status(200).json({ found: true, plan });
  } catch (error) {
    console.error('Parent page:', error.message);
    return response.status(500).json({ error: 'The account could not be checked. Try again in a minute.' });
  }
}
