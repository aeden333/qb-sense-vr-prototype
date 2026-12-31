// The limited launch offer: 50% off the first month for 10 buyers, on the monthly packages only.
// Stripe does the counting: promotion code FIRST10, on a coupon limited to 10 uses. This tells the
// Pricing tab how many are left, so the offer disappears there once it is used up.
//
// GET /api/offer  ->  { offer: { code, percent, limit, left } }  or  { offer: null } when there is none.
// STRIPE_SECRET_KEY must be allowed to read promotion codes. To end the offer early, deactivate the
// promotion code in the Stripe dashboard.
import { stripe, flooded } from './_firebase.js';

const CODE = 'FIRST10', PERCENT = 50, LIMIT = 10;
// Stripe is asked at most once a minute, however many visitors come (after an error: every 10 seconds).
let asked = null, until = 0;
async function offer() {
  const promo = ((await stripe(`promotion_codes?code=${CODE}&active=true&limit=1`)).data || [])[0];
  const left = promo && promo.active ? Math.max(0, LIMIT - (Number(promo.times_redeemed) || 0)) : 0;
  return { offer: left ? { code: CODE, percent: PERCENT, limit: LIMIT, left } : null };
}

export default async function handler(request, response) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Method not allowed' });
  response.setHeader('Cache-Control', 'no-store');
  if (flooded(request, response, 'offer')) return;
  if (!asked || Date.now() > until) { asked = offer(); until = Date.now() + 60 * 1000; }
  const mine = asked;
  try {
    const answer = await mine;
    response.setHeader('Vercel-CDN-Cache-Control', 'max-age=30'); // Vercel's network answers for 30 seconds without starting this function
    return response.status(200).json(answer);
  } catch (error) {
    // Without an answer from Stripe the offer is not shown, so nobody is promised a price they do not get.
    if (asked === mine) until = Math.min(until, Date.now() + 10 * 1000);
    console.error('Offer:', error.message);
    return response.status(200).json({ offer: null, unavailable: true });
  }
}
