// Three things the law asks for, in one file (Vercel's free plan allows 12 functions, and this is the 12th).
//
// "Stop these emails", the link in every reminder email (api/reminder-email.js):
//   GET  /api/legal?stop=<uid>.<signature>   a page with one button
//   POST /api/legal?stop=<uid>.<signature>   stops them (the button, or the mail app's own "Unsubscribe")
// "Withdraw from contract" and "Cancel a subscription", the form on withdraw.html:
//   POST /api/legal  { what: 'withdraw' | 'cancel', name, email, plan }
//   Emails QB Sense (hello@qbsense.com) and sends the customer a confirmation with the date and time. It does not touch
//   Stripe: anyone can fill in the form, so a person checks it first.
// The age question for accounts made before sign-up asked for it (index.html, signup-age.js), with the player's ID token:
//   POST /api/legal  { what: 'age', answer: '' }        has this account answered? { ask, young }
//   POST /api/legal  { what: 'age', answer: 'ok' }      13 or older ('parent': 13 to 17, and a parent said yes)
//   POST /api/legal  { what: 'age', answer: 'young' }   under 13: the account and everything saved on it is deleted
//   The birth month never leaves the player's page. Saved in "ageCheck": the answer above and when it was given.
import { flooded, ADMIN_UIDS, googleToken, verifyUser, accountCreatedAt, getDoc, createDoc, replaceDoc, sendEmail, esc, stopSign, POSTAL_ADDRESS } from './_firebase.js';
import { removeAccount } from './delete-account.js';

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

// Accounts made from this moment on were asked when they signed up. The same time is in index.html and auth-guard.js.
const ASKED_FROM = Date.UTC(2026, 11, 31);

async function ageAnswer(request, response, answer) {
  const user = await verifyUser(request);
  if (!user || !/^[A-Za-z0-9]{1,128}$/.test(user.uid)) return response.status(401).json({ error: 'Sign in first.' });
  const token = await googleToken(), path = `ageCheck/${user.uid}`;
  const [made, saved] = await Promise.all([accountCreatedAt(user.uid, token), getDoc(path, token)]);
  const older = !ADMIN_UIDS.has(user.uid) && made !== null && made < ASKED_FROM;
  const status = saved ? saved.data.status : '';
  if (answer === '') return response.status(200).json({ ask: older && !status, young: older && status === 'young' });
  if (answer === 'ok' || answer === 'parent') {
    if (status === 'young') return response.status(409).json({ error: 'Already answered.' });
    if (older && !status) await createDoc('ageCheck', user.uid, { status: answer, at: Date.now() }, token);
    return response.status(200).json({ ok: true });
  }
  if (answer !== 'young') return response.status(400).json({ error: 'Something is missing.' });
  // Unlike "Delete my account" this asks for no password, so it only works for an account that still owes the answer.
  if (!older || (status && status !== 'young')) return response.status(409).json({ error: 'Already answered.' });
  if (!status) await createDoc('ageCheck', user.uid, { status: 'young', at: Date.now() }, token);
  try {
    await removeAccount(user, token, async (attrs) => {
      if (!attrs.subscription) return;
      const told = await sendEmail({ to: OWNER, subject: 'Under 13: refund a package',
        text: `A player said they are under 13. The account is being deleted and the package has ended.\n\nAccount email: ${user.email}\nSubscription in Stripe: ${attrs.subscription}\n\nWhat to do: open this subscription in Stripe and refund what was paid. Then delete this email.` });
      if (!told) throw new Error('The refund email could not be sent');
    });
  } catch (error) {
    // Tried again the next time the player opens QB Sense. They may never do that, so a person has to know.
    console.error('Under 13, deletion failed:', user.uid, error.message);
    await sendEmail({ to: OWNER, subject: 'Under 13: an account could not be deleted',
      text: `A player said they are under 13, but deleting the account did not work.\n\nAccount number (Firebase user ID): ${user.uid}\nAccount email: ${user.email}\nWhat happened: ${error.message}\n\nWhat to do: end the package in Stripe if there is one, and delete this account by hand.` });
    return response.status(500).json({ error: 'Not deleted yet.' });
  }
  return response.status(200).json({ ok: true });
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (flooded(request, response, 'legal')) return;
  try {
    if (request.query && request.query.stop && (request.method === 'GET' || request.method === 'POST')) return await stopEmails(request, response);
    if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
    const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
    if (body.what === 'age') return await ageAnswer(request, response, body.answer);
    return await endContract(request, response);
  } catch (error) {
    console.error('Legal form:', error.message);
    if (request.query && request.query.stop) return response.status(500).send(page('That did not work', `<p>Write to <a href="mailto:${OWNER}">${OWNER}</a> and we will stop the emails.</p>`));
    return response.status(500).json({ error: `It did not work. Please write to ${OWNER}: that counts too.` });
  }
}
