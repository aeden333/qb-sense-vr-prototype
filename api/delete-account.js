// "Delete my account" (account-delete.js, in Settings on the home page). Apple requires it inside the iPhone app.
//
// POST /api/delete-account  with the player's Firebase ID token (Authorization: Bearer ...) from a login of the last
// few minutes: the page asks for the password (or Google) again first.
//
// Every step can be repeated, and the login goes last: if something fails half way, the player can log in and try
// again. The subscription goes first, because nobody may be billed for an account that is gone.
// api/legal.js uses removeAccount too, for an older account whose player says they are under 13.
// Kept, as privacy.html says: Stripe's payment records, quote requests, and "referrals" where this player's purchase
// earned a friend a reward (that is the friend's reward; it holds no name or email).
import { flooded, ADMIN_UIDS, googleToken, verifyUser, readAttrs, getDoc, deleteDoc, deleteDocs, listDocs, queryEqual, queryArrayContains,
  deleteAccount, sendEmail, stripe } from './_firebase.js';
import { updateTeam } from './team.js';

const RECENT_SECONDS = 10 * 60;
const ENDED = new Set(['canceled', 'incomplete_expired']);

// When this login happened. verifyUser has already had Google check the token itself.
function loginTime(request) {
  try { return Number(JSON.parse(Buffer.from(request.headers.authorization.split('.')[1], 'base64url').toString()).auth_time) || 0; } catch (error) { return 0; }
}

// Ends every subscription bought for this player, at once and without a refund. The account only remembers the latest
// one, so Stripe is asked for others with this player's label (api/stripe-webhook.js). Not "all of this customer's":
// a parent may pay for two players.
async function endSubscriptions(uid, attrs) {
  if (!attrs.subscription) return; // never bought anything
  const labelled = (await stripe(`subscriptions/search?limit=100&query=${encodeURIComponent(`metadata['uid']:'${uid}'`)}`)).data || [];
  const ids = new Set([attrs.subscription, ...labelled.filter((s) => !ENDED.has(s.status)).map((s) => s.id)]);
  for (const id of ids) {
    try { await stripe(`subscriptions/${encodeURIComponent(id)}`, null, 'DELETE'); } catch (error) { if (error.status !== 404) throw error; } // 404: already ended
  }
}

async function leaveTeams({ uid, email }, attrs, token) {
  const change = async (code, edit) => {
    const done = await updateTeam(code, token, (team) => { edit(team); return {}; });
    if (done.error && !/does not exist/.test(done.error)) throw new Error(done.error);
  };
  if (attrs.team) await change(attrs.team, (team) => { team.members = (team.members || []).filter((m) => m.uid !== uid); });
  const address = email.toLowerCase();
  for (const { id } of address ? await queryArrayContains('teams', 'invitedEmails', address, token) : []) {
    await change(id, (team) => { team.invitedEmails = (team.invitedEmails || []).filter((e) => e !== address); });
  }
  // A coach's players keep the package that was paid for; QB Sense hears that the team needs a new coach.
  for (const { id, data } of await queryEqual('teams', 'coachUid', uid, token)) {
    const players = (data.members || []).length;
    await change(id, (team) => { team.coachUid = ''; team.coachEmail = ''; if (!(team.members || []).length) team.active = false; });
    if (players && data.active !== false) {
      await sendEmail({ to: 'hello@qbsense.com', subject: `A coach deleted their account: ${data.name}`,
        text: `The coach of ${data.name} (team ${id}) deleted their QB Sense account. The ${players} player(s) on it keep their package, but nobody can manage the team now.` });
    }
  }
}

const deleteResults = async (uid, token) => deleteDocs((await listDocs(`users/${uid}/results`, token)).map((d) => `users/${uid}/results/${d.id}`), token);

async function deleteRecords(uid, token) {
  const [codes, invited, invitedBy] = await Promise.all([
    queryEqual('referralCodes', 'uid', uid, token), queryEqual('referrals', 'inviter', uid, token), getDoc(`referrals/${uid}`, token)]);
  await Promise.all([
    deleteResults(uid, token),
    deleteDocs([...codes.map((d) => `referralCodes/${d.id}`), ...invited.map((d) => `referrals/${d.id}`)], token),
    ...[`users/${uid}`, `playbooks/${uid}`, `referralOwners/${uid}`, `reminderEmail/${uid}`].map((path) => deleteDoc(path, token)),
    invitedBy && invitedBy.data.status === 'joined' ? deleteDoc(`referrals/${uid}`, token) : null,
  ]);
}

// The whole deletion. An error with "subscription" set: Stripe said no, and nothing is deleted yet.
// beforeDeleting(attrs) runs when the subscription has ended and everything else is still there.
export async function removeAccount(user, token, beforeDeleting) {
  const attrs = (await readAttrs(user.uid, token)) || {};
  try { await endSubscriptions(user.uid, attrs); } catch (error) { error.subscription = true; throw error; }
  if (beforeDeleting) await beforeDeleting(attrs);
  await leaveTeams(user, attrs, token);
  await deleteRecords(user.uid, token);
  await deleteAccount(user.uid, token);
  // A drill open on another device may have saved a result in the meantime.
  await deleteResults(user.uid, token).catch((error) => console.error('Delete account, last look:', error.message));
  // The answer to the age question goes last: "under 13" has to stay known until the account is really gone.
  await deleteDoc(`ageCheck/${user.uid}`, token).catch((error) => console.error('Delete account, age answer:', error.message));
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  response.setHeader('Cache-Control', 'no-store');
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'Deleting accounts is not set up on the server yet. Email privacy@qbsense.com and we will do it.' });
  try {
    if (flooded(request, response, 'delete', 30)) return;
    const user = await verifyUser(request);
    if (!user || !/^[A-Za-z0-9]{1,128}$/.test(user.uid)) return response.status(401).json({ error: 'Sign in first.' });
    if (Date.now() / 1000 - loginTime(request) > RECENT_SECONDS) return response.status(401).json({ error: 'Confirm that it’s you, then try again.' });
    if (ADMIN_UIDS.has(user.uid)) return response.status(403).json({ error: 'This is an admin account. It cannot be deleted here.' });
    const token = await googleToken();
    await removeAccount(user, token);
    return response.status(200).json({ ok: true });
  } catch (error) {
    if (error.subscription) {
      console.error('Delete account, subscription:', error.message);
      return response.status(502).json({ error: 'Your subscription could not be cancelled, so nothing was deleted. Try again in a minute, or email hello@qbsense.com.' });
    }
    console.error('Delete account:', error.message);
    return response.status(500).json({ error: 'Something went wrong and your account is not fully deleted. Please try again, or email privacy@qbsense.com.' });
  }
}
