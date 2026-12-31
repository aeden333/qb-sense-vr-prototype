// A player's own plays (Playbook page), kept on their account so they follow them to other devices. Off until
// the player turns it on. Stored in Firestore under playbooks/{uid}; only this server reads or writes them.
//
// POST /api/plays  with the player's Firebase ID token (Authorization: Bearer ...) and a JSON body:
//   { action: 'get' }                 the saved plays: { on, rev, plays: { '11v11', '7v7', '5v5' } }
//   { action: 'save', rev, plays }    saves them. rev is the version they are based on (none the first time);
//                                     if another device saved since, nothing is written and the answer is 409
//   { action: 'delete' }              deletes the copy on the account
// Every mode is the JSON text of its list of plays, '' for none.
import { flooded, verifyUser, googleToken, getDoc, createDoc, replaceDoc, deleteDoc } from './_firebase.js';

const MODES = ['11v11', '7v7', '5v5'];
const MAX = 250000; // characters a mode; all three together stay under Firestore's 1 MB a document

function cleanPlays(input) {
  const out = {};
  for (const mode of MODES) {
    const text = input && typeof input[mode] === 'string' ? input[mode] : '';
    if (text.length > MAX || Buffer.byteLength(text) > MAX * 1.2) return null;
    if (text) {
      let list;
      try { list = JSON.parse(text); } catch (error) { return null; }
      if (!Array.isArray(list) || list.length > 500 || list.some((p) => !p || typeof p !== 'object' || Array.isArray(p))) return null;
    }
    out[mode] = text;
  }
  return out;
}
const view = (doc) => ({ on: true, rev: doc.updateTime, plays: Object.fromEntries(MODES.map((m) => [m, String((doc.data.plays || {})[m] || '')])) });

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return response.status(500).json({ error: 'Saving plays is not set up on the server yet.' });
  try {
    // The page saves by itself every 1.5 seconds while a player draws: up to 80 requests a minute each, and a refused one stops it
    // until the player taps "Try again". So room for one busy player, and for a whole team that draws behind one Wi-Fi.
    if (flooded(request, response, 'plays', 2400)) return;
    const user = await verifyUser(request);
    if (!user || !/^[A-Za-z0-9]{1,128}$/.test(user.uid)) return response.status(401).json({ error: 'Sign in first.' });
    if (flooded(request, response, 'plays-account', 150, user.uid)) return;
    const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
    const token = await googleToken(), path = `playbooks/${user.uid}`;

    if (body.action === 'get') {
      const doc = await getDoc(path, token);
      return response.status(200).json(doc ? view(doc) : { on: false });
    }
    if (body.action === 'save') {
      const plays = cleanPlays(body.plays);
      if (!plays) return response.status(400).json({ error: 'These plays could not be saved.' });
      const data = { plays, savedAt: Date.now() };
      const done = body.rev ? await replaceDoc(path, data, String(body.rev), token) : await createDoc('playbooks', user.uid, data, token);
      const doc = await getDoc(path, token);
      if (!done) return response.status(409).json({ error: 'Another device saved first.' });
      return response.status(200).json(doc ? view(doc) : { on: false });
    }
    if (body.action === 'delete') {
      await deleteDoc(path, token);
      return response.status(200).json({ on: false });
    }
    return response.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Plays:', error.message);
    return response.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
