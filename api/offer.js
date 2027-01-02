// The limited launch offer: 50% off the first month for 10 buyers, on the monthly packages only.
// Stripe does the counting: promotion code FIRST10, on a coupon limited to 10 uses. This tells the
// Pricing tab how many are left, so the offer disappears there once it is used up.
// A player who signed up with an ambassador's code gets 25% off instead, also while the launch offer
// has spots left (welcomeOffer in api/_referral.js), unless that code was made
// without a discount. The server decides which one it is.
//
// GET  /api/offer             ->  { offer: { code, percent, limit, left } }  or  { offer: null } when there is none.
// GET  /api/offer?ref=CODE    ->  the same for a visitor without an account who came with a code: with an ambassador's
//                                 code { own: true, offer: { percent } }. Only to show it, there is no code to pay with.
// POST /api/offer (signed in) ->  this player's own offer: { own: true, offer: { code, percent } or null } for a player
//                                 who came from an ambassador, otherwise the launch offer as above.
// STRIPE_SECRET_KEY must be allowed to read coupons, and to read and write promotion codes. To end the launch offer
// early, deactivate its promotion code in the Stripe dashboard; to end the ambassadors' discount, delete its coupon.
import { stripe, flooded, verifyUser, googleToken, readAttrs } from './_firebase.js';
import { cleanCode, codeOwner, welcomeOffer, welcomeReady, WELCOME_RATE } from './_referral.js';

const CODE = 'FIRST10', PERCENT = 50, LIMIT = 10;
// Stripe is asked at most once a minute, however many visitors come (after an error: every 10 seconds).
let asked = null, until = 0;
function launchOffer() {
  if (!asked || Date.now() > until) {
    const mine = asked = launch();
    until = Date.now() + 60 * 1000;
    mine.catch(() => { if (asked === mine) until = Math.min(until, Date.now() + 10 * 1000); });
  }
  return asked;
}
async function launch() {
  const promo = ((await stripe(`promotion_codes?code=${CODE}&active=true&limit=1`)).data || [])[0];
  const left = promo && promo.active ? Math.max(0, LIMIT - (Number(promo.times_redeemed) || 0)) : 0;
  return { offer: left ? { code: CODE, percent: PERCENT, limit: LIMIT, left } : null };
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  response.setHeader('Cache-Control', 'no-store');
  if (flooded(request, response, 'offer')) return;
  let unsure = request.method === 'POST'; // whether this player has a discount of their own is not known yet
  try {
    if (request.method === 'POST') {
      const user = await verifyUser(request);
      if (!user) return response.status(401).json({ error: 'Log in first.' });
      if (flooded(request, response, 'offer-player', 30, user.uid)) return;
      const token = await googleToken();
      const own = await welcomeOffer(user.uid, (await readAttrs(user.uid, token)) || {}, token);
      unsure = false;
      return response.status(200).json(own || (await launchOffer()));
    }
    const code = cleanCode(request.query && request.query.ref);
    const owner = code ? await codeOwner(code, await googleToken()) : null;
    const answer = owner && owner.ambassador && owner.discount && (await welcomeReady()) ? { own: true, offer: { percent: WELCOME_RATE } } : await launchOffer();
    response.setHeader('Vercel-CDN-Cache-Control', 'max-age=30'); // Vercel's network answers for 30 seconds without starting this function
    return response.status(200).json(answer);
  } catch (error) {
    // Without an answer from Stripe the offer is not shown, so nobody is promised a price they do not get.
    console.error('Offer:', error.message);
    return response.status(200).json({ offer: null, unavailable: true, ...(unsure ? { own: true } : {}) }); // own: the checkout button says so first
  }
}
