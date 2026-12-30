// Two things the law asks for, in one file (Vercel's free plan allows 12 functions, and this is the 12th).
//
// "Stop these emails", the link in every reminder email (api/reminder-email.js):
//   GET  /api/legal?stop=<uid>.<signature>   a page with one button
//   POST /api/legal?stop=<uid>.<signature>   stops them (the button, or the mail app's own "Unsubscribe")
// "Withdraw from contract" and "Cancel a subscription", the form on withdraw.html:
//   POST /api/legal  { what: 'withdraw' | 'cancel', name, email, plan }
//   Emails QB Sense (hello@qbsense.com) and sends the customer a confirmation with the date and time. It does not touch
//   Stripe: anyone can fill in the form, so a person checks it first.
import { googleToken, getDoc, createDoc, replaceDoc, sendEmail, esc, stopSign, POSTAL_ADDRESS } from './_firebase.js';

const OWNER = 'hello@qbsense.com';
const PLANS = ['Rookie', 'Varsity', 'All-Pro', 'Not sure'];
const validEmail = (e) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e) && e.length <= 200;

const recent = new Map();
function tooMany(key, max, minutes) {
  const now = Date.now(), list = (recent.get(key) || []).filter((t) => now - t < minutes * 60 * 1000);
  if (list.length >= max) return true;
  list.push(now); recent.set(key, list); return false;
}

const page = (title, inner) => `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} | QB Sense</title>`
  + '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0E1626;color:#F4F1EA;font:17px/1.5 system-ui,"Segoe UI",Arial,sans-serif}main{max-width:420px;padding:24px;text-align:center}h1{font-size:1.7rem;margin:0 0 .6rem}p{color:#B9C6D9;margin:0 0 1.4rem}button{padding:14px 26px;border:0;border-radius:10px;background:#F2A33A;color:#0E1626;font:700 1rem/1 inherit;cursor:pointer}a{color:#2EC4E6}</style>'
  + `</head><body><main><h1>${title}</h1>${inner}</main></body></html>`;

async function stopEmails(request, response) {
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  const [uid, sign] = String(request.query.stop).split('.');
  if (!/^[A-Za-z0-9]{1,128}$/.test(uid || '') || sign !== stopSign(uid)) {
    return response.status(400).send(page('This link does not work', `<p>Write to <a href="mailto:${OWNER}">${OWNER}</a> and we will stop the emails.</p>`));
  }
  if (request.method === 'GET') {
    return response.status(200).send(page('Stop these emails?', '<p>You will not get reminders from QB Sense any more.</p><form method="post"><button type="submit">Stop the emails</button></form>'));
  }
  // The same note that keeps a player from getting the reminder twice. It goes when the account is deleted.
  const token = await googleToken(), note = { status: 'stopped', at: Date.now() };
  if (!(await createDoc('reminderEmail', uid, note, token))) {
    const old = await getDoc(`reminderEmail/${uid}`, token);
    await replaceDoc(`reminderEmail/${uid}`, { ...note, at: (old && old.data.at) || note.at }, null, token); // "at" counts the day's emails
  }
  return response.status(200).send(page('Done', '<p>You will not get reminders from us any more.</p><p><a href="https://qbsense.com">Go to QB Sense</a></p>'));
}

async function endContract(request, response) {
  const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
  const what = body.what === 'cancel' ? 'cancel' : body.what === 'withdraw' ? 'withdraw' : '';
  const name = String(body.name || '').trim(), email = String(body.email || '').trim().toLowerCase(), plan = String(body.plan || '');
  if (!what || !PLANS.includes(plan)) return response.status(400).json({ error: 'Something is missing. Please fill in every box.' });
  // No links in the name: it is repeated in an email to an address that anyone can type in.
  if (!name || name.length > 80 || /[<>\/\\@]|www\.|http/i.test(name)) return response.status(400).json({ error: 'Enter your name.' });
  if (!validEmail(email)) return response.status(400).json({ error: 'Enter the email address you paid with.' });
  const from = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (tooMany(`ip:${from}`, 5, 60) || tooMany(`to:${email}`, 3, 60)) return response.status(429).json({ error: `You sent this a few times already. Write to ${OWNER} if something is wrong.` });
  const at = new Date(), when = `${at.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })} UTC`;
  const said = what === 'withdraw' ? `I withdraw from my contract for QB Sense (package: ${plan}).` : `I cancel my QB Sense subscription (package: ${plan}).`;
  const rows = `Name: ${name}\nEmail: ${email}\nPackage: ${plan}\nReceived: ${when}`;
  const due = new Date(at.getTime() + 14 * 864e5).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
  const told = await sendEmail({
    to: OWNER, replyTo: email,
    subject: what === 'withdraw' ? `Withdrawal: refund by ${due}` : 'Cancellation: stop a subscription',
    text: `${said}\n\n${rows}\n\nWhat to do:\n${what === 'withdraw'
      ? `1. Find this email address in Stripe. Check that it is a customer and that the payment is not older than 14 days.\n2. Cancel the subscription now and refund the payment. The money must be on its way by ${due}.`
      : '1. Find this email address in Stripe.\n2. Cancel the subscription at the end of the paid period.'}\n3. Reply to this email to tell the customer it is done.\n\nSent with the form on qbsense.com/withdraw.html.`,
  });
  if (!told) return response.status(502).json({ error: `It did not work. Please write to ${OWNER}: that counts too.` });
  const next = what === 'withdraw'
    ? 'We check it, end your package and send your money back the way you paid, within 14 days at the latest.'
    : 'We stop the renewal. You keep your package until the end of the time you already paid for.';
  const paragraphs = [`Hi ${name},`, what === 'withdraw' ? 'We got your withdrawal.' : 'We got your cancellation.', `"${said}"`, rows, next,
    'You did not send this? Just reply to this email.', `QB Sense${POSTAL_ADDRESS ? `\n${POSTAL_ADDRESS}` : ''}`];
  const confirmed = await sendEmail({
    to: email, replyTo: OWNER, subject: what === 'withdraw' ? 'We got your withdrawal' : 'We got your cancellation',
    text: paragraphs.join('\n\n'),
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#111827;max-width:560px">${paragraphs.map((p) => `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>`,
  });
  return response.status(200).json({ ok: true, at: at.toISOString(), confirmed });
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  try {
    if (request.query && request.query.stop && (request.method === 'GET' || request.method === 'POST')) return await stopEmails(request, response);
    if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
    return await endContract(request, response);
  } catch (error) {
    console.error('Legal form:', error.message);
    if (request.query && request.query.stop) return response.status(500).send(page('That did not work', `<p>Write to <a href="mailto:${OWNER}">${OWNER}</a> and we will stop the emails.</p>`));
    return response.status(500).json({ error: `It did not work. Please write to ${OWNER}: that counts too.` });
  }
}
