// Coach & Team quotes. A coach asks for a quote on the Pricing page; this saves it, emails QB Sense
// (hello@qbsense.com, replies go to the coach) and sends the coach a confirmation. An admin then sends
// the coach a Stripe invoice for the agreed price from the site; when it is paid, the Stripe webhook
// (api/stripe-webhook.js) creates the team and emails the coach the team code.
//
// POST /api/quote  with the user's Firebase ID token (Authorization: Bearer ...) and a JSON body:
//   { action: 'request', name, email, organization, quarterbacks, message }   a coach asks for a quote
//   { action: 'list' }                                                       admin: every quote
//   { action: 'invoice', id, amount, seats, teamName, plan, months, note }  admin: email the coach an invoice
//   { action: 'close', id } / { action: 'reopen', id }                       admin: file a quote away (or back)
//
// Settings needed on the server: FIREBASE_SERVICE_ACCOUNT, RESEND_API_KEY (emails) and STRIPE_SECRET_KEY
// (invoices; the key needs write access to Customers, Invoices and Invoice items).
import { ADMIN_UIDS, PLANS, flooded, visitor, googleToken, verifyUser, getDoc, createDoc, replaceDoc, listDocs, newId, sendEmail, esc, stripe } from './_firebase.js';

const OWNER_EMAIL = 'hello@qbsense.com';
const LIMITS = { name: 100, email: 200, organization: 150, message: 2000 };
const NAMES = { starter: 'Rookie', pro: 'Varsity', team: 'All-Pro' };
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

// A few requests per account, so the form cannot be used to flood the inbox (kept per server instance).
const recent = new Map();
function tooMany(key, max, minutes) {
  const now = Date.now(), list = (recent.get(key) || []).filter((t) => now - t < minutes * 60 * 1000);
  if (list.length >= max) return true;
  list.push(now); recent.set(key, list); return false;
}

const rowsHtml = (rows) => `<table style="border-collapse:collapse;font-size:15px">${rows.map(([k, v]) => `<tr><td style="padding:4px 14px 4px 0;color:#6B7280">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join('')}</table>`;
const wrap = (inner) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111827;max-width:560px">${inner}</div>`;

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'Quotes are not set up on the server yet.' });
  if (flooded(request, response, 'quote')) return;
  const user = await verifyUser(request);
  if (!user) return response.status(401).json({ error: 'Sign in first, then send your request.' });
  if (flooded(request, response, 'quote-account', 30, user.uid)) return;
  const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
  const admin = ADMIN_UIDS.has(user.uid);
  const action = String(body.action || '');
  try {
    const token = await googleToken();

    if (action === 'request') {
      const q = {
        name: String(body.name || '').trim(), email: String(body.email || '').trim().toLowerCase(),
        organization: String(body.organization || '').trim(), quarterbacks: Math.floor(Number(body.quarterbacks)),
        message: String(body.message || '').trim(),
      };
      if (!q.name || !q.organization) return response.status(400).json({ error: 'Enter your name and your team, school, or organization.' });
      if (!validEmail(q.email)) return response.status(400).json({ error: 'Enter an email address we can reach you at.' });
      if (!(q.quarterbacks >= 1 && q.quarterbacks <= 1000)) return response.status(400).json({ error: 'Enter how many quarterbacks, from 1 to 1000.' });
      for (const [key, max] of Object.entries(LIMITS)) if (q[key].length > max) return response.status(400).json({ error: 'One of the answers is too long.' });
      // Also per visitor and per address: accounts are free, and this sends an email to an address anyone can type in.
      if (tooMany(`quote:${user.uid}`, 3, 60) || tooMany(`ip:${visitor(request)}`, 6, 60) || tooMany(`to:${q.email}`, 3, 60)) return response.status(429).json({ error: 'Your request was already sent. We will be in touch soon.' });
      const id = newId();
      await createDoc('quoteRequests', id, { ...q, uid: user.uid, accountEmail: user.email, status: 'new', createdAt: Date.now() }, token);
      const details = [['Name', q.name], ['Email', q.email], ['Team / school', q.organization], ['Quarterbacks', String(q.quarterbacks)], ['Account', user.email]];
      // To QB Sense: replying goes straight to the coach.
      const notified = await sendEmail({
        to: OWNER_EMAIL, replyTo: q.email,
        subject: `New Coach & Team quote: ${q.organization} (${q.quarterbacks} QBs)`,
        text: `${details.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nMessage:\n${q.message || '(none)'}\n\nReply to this email to reach the coach. To send the invoice: qbsense.com > Pricing > Coach & Team > Admin: quote requests.`,
        html: wrap(`<p><b>New Coach &amp; Team quote request</b></p>${rowsHtml(details)}<p style="white-space:pre-wrap;background:#F3F4F6;padding:10px 12px;border-radius:6px">${esc(q.message || '(no message)')}</p><p style="color:#6B7280;font-size:13px">Reply to this email to reach the coach. To send the invoice: qbsense.com &gt; Pricing &gt; Coach &amp; Team &gt; Admin: quote requests.</p>`),
      });
      // To the coach: a confirmation.
      await sendEmail({
        to: q.email, replyTo: OWNER_EMAIL,
        subject: 'We got your QB Sense quote request',
        text: `Hi ${q.name},\n\nThanks for your interest in QB Sense for ${q.organization}. We got your request for ${q.quarterbacks} quarterback${q.quarterbacks === 1 ? '' : 's'} and will reply with pricing soon, usually within one business day.\n\nYou can reply to this email with any questions.\n\nQB Sense`,
        html: wrap(`<p>Hi ${esc(q.name)},</p><p>Thanks for your interest in QB Sense for <b>${esc(q.organization)}</b>. We got your request for <b>${q.quarterbacks}</b> quarterback${q.quarterbacks === 1 ? '' : 's'} and will reply with pricing soon, usually within one business day.</p><p>You can reply to this email with any questions.</p><p>QB Sense</p>`),
      });
      if (!notified) console.error('Quote saved but the notification email was not sent:', id);
      return response.status(200).json({ ok: true });
    }

    // Everything below is for admins only.
    if (!admin) return response.status(403).json({ error: 'Admins only.' });

    if (action === 'list') {
      const quotes = (await listDocs('quoteRequests', token)).map((d) => {
        const q = d.data;
        // Requests sent before this server existed have a Firestore timestamp string.
        const created = typeof q.createdAt === 'number' ? q.createdAt : Date.parse(q.createdAt) || 0;
        return { id: d.id, name: q.name, email: q.email, organization: q.organization, quarterbacks: q.quarterbacks, message: q.message,
          status: q.status || 'new', createdAt: created, amount: q.amount || null, seats: q.seats || null, invoiceUrl: q.invoiceUrl || null,
          teamCode: q.teamCode || null, teamName: q.teamName || null };
      }).sort((a, b) => b.createdAt - a.createdAt);
      return response.status(200).json({ quotes });
    }

    if (action === 'close' || action === 'reopen') {
      const id = String(body.id || '');
      const doc = /^[A-Za-z0-9]{1,64}$/.test(id) && await getDoc(`quoteRequests/${id}`, token);
      if (!doc) return response.status(404).json({ error: 'That quote does not exist.' });
      if (doc.data.status === 'paid') return response.status(400).json({ error: 'This quote is paid; its team is managed under All teams.' });
      const status = action === 'close' ? 'closed' : (doc.data.invoiceId ? 'invoiced' : 'new');
      if (!(await replaceDoc(`quoteRequests/${id}`, { ...doc.data, status }, doc.updateTime, token))) return response.status(409).json({ error: 'The quote changed. Try again.' });
      return response.status(200).json({ ok: true });
    }

    if (action === 'invoice') {
      if (!process.env.STRIPE_SECRET_KEY) return response.status(500).json({ error: 'Stripe is not set up on the server.' });
      const id = String(body.id || '');
      const doc = /^[A-Za-z0-9]{1,64}$/.test(id) && await getDoc(`quoteRequests/${id}`, token);
      if (!doc) return response.status(404).json({ error: 'That quote does not exist.' });
      const q = doc.data;
      if (q.status === 'paid') return response.status(400).json({ error: 'This quote is already paid.' });
      if (q.status === 'invoiced' && q.invoiceId) return response.status(400).json({ error: 'An invoice was already sent for this quote. Void it in Stripe first, then reopen the quote.' });
      const amount = Math.round(Number(body.amount) * 100), seats = Math.floor(Number(body.seats)), months = Math.floor(Number(body.months) || 12);
      const plan = String(body.plan || 'team'), teamName = String(body.teamName || q.organization || '').trim().slice(0, 80), note = String(body.note || '').trim().slice(0, 500);
      if (!(amount >= 100 && amount <= 10000000)) return response.status(400).json({ error: 'Enter the price in dollars, from $1.' });
      if (!(seats >= 1 && seats <= 500)) return response.status(400).json({ error: 'Seats must be from 1 to 500.' });
      if (!PLANS.includes(plan)) return response.status(400).json({ error: 'Choose a package.' });
      if (!(months >= 1 && months <= 36)) return response.status(400).json({ error: 'Access length must be 1 to 36 months.' });
      if (!teamName) return response.status(400).json({ error: 'Enter a team name.' });
      // Lock the quote first, so two clicks cannot send two invoices.
      if (!(await replaceDoc(`quoteRequests/${id}`, { ...q, status: 'invoicing' }, doc.updateTime, token))) return response.status(409).json({ error: 'The quote changed. Try again.' });
      const fail = async (error) => {
        const fresh = await getDoc(`quoteRequests/${id}`, token);
        if (fresh) await replaceDoc(`quoteRequests/${id}`, { ...fresh.data, status: q.status || 'new' }, fresh.updateTime, token);
        throw error;
      };
      let invoice;
      try {
        // The coach's Stripe customer (found by email, or made new).
        const found = await stripe(`customers?email=${encodeURIComponent(q.email)}&limit=1`);
        const customer = found.data && found.data[0] ? found.data[0]
          : await stripe('customers', { email: q.email, name: q.name, description: q.organization, 'metadata[uid]': q.uid });
        const meta = { 'metadata[kind]': 'team', 'metadata[quoteId]': id, 'metadata[uid]': q.uid, 'metadata[seats]': String(seats),
          'metadata[plan]': plan, 'metadata[months]': String(months), 'metadata[teamName]': teamName };
        const draft = await stripe('invoices', {
          customer: customer.id, collection_method: 'send_invoice', days_until_due: '30', auto_advance: 'false',
          description: `QB Sense Coach & Team for ${teamName}: ${seats} player seat${seats === 1 ? '' : 's'} plus the coach, ${NAMES[plan]} package, ${months} months.${note ? ` ${note}` : ''}`,
          footer: 'After payment you will get an email with your team code. Questions: hello@qbsense.com', ...meta,
        });
        await stripe('invoiceitems', { customer: customer.id, invoice: draft.id, amount: String(amount), currency: 'usd',
          description: `Coach & Team: ${teamName} (${seats} seats, ${NAMES[plan]}, ${months} months)` });
        await stripe(`invoices/${draft.id}/finalize`, {});
        invoice = await stripe(`invoices/${draft.id}/send`, {});
      } catch (error) { await fail(error); }
      const fresh = await getDoc(`quoteRequests/${id}`, token);
      await replaceDoc(`quoteRequests/${id}`, { ...fresh.data, status: 'invoiced', invoiceId: invoice.id, invoiceUrl: invoice.hosted_invoice_url || '',
        amount, seats, plan, months, teamName, invoicedAt: Date.now(), invoicedBy: user.uid }, fresh.updateTime, token);
      return response.status(200).json({ ok: true, invoiceUrl: invoice.hosted_invoice_url || '' });
    }

    return response.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Quote:', error.message);
    if (error.stripe) {
      const permission = /permission|restricted|does not have the required/i.test(error.message);
      return response.status(502).json({ error: permission
        ? 'Stripe refused: the server’s Stripe key cannot create invoices yet. Give the restricted key Write access to Customers, Invoices and Invoice items.'
        : `Stripe: ${error.message}` });
    }
    return response.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
