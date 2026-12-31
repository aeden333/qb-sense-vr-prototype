// Keeps drill results on the signed-in player's account, so they follow the player across devices.
// Results are still stored in the browser first; this copies them both ways when a page opens, and every
// drill calls window.qbSyncResults() when it saves a result, so coaches and parents see it right away.
// Firestore rules allow a player to read and create (never change) users/{uid}/results/{id}.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, getDocs, setDoc } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore-lite.js';

const KEYS = [
  'qbsense_progression_results',
  'qbsense_blitz_results',
  'qbsense_redzone_results',
  'qbsense_twominute_results',
  'qbsense_game_results',
  'qbsense_readthrow_results',
  // Last, so that if the account refuses them, the other drills have already synced.
  'qbsense_pocket_results',
  'qbsense_blitz3d_results',
  'qbsense_rpo_results'
];

const app = getApps().length ? getApp() : initializeApp({
  apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0',
  authDomain: 'qb-sense.firebaseapp.com',
  projectId: 'qb-sense',
  storageBucket: 'qb-sense.firebasestorage.app',
  messagingSenderId: '304842558509',
  appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4',
  measurementId: 'G-SM1FMT6EXH'
});
const auth = getAuth(app);
const database = getFirestore(app);

function load(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
}

// Early Game Situations sessions (before Nov 28, 2026) saved the decision time divided by 1000 twice,
// so 1.9 s was stored as 0.0019 s. No real decision is under 0.05 s, so such times are put right here,
// in the browser and in results downloaded from the account.
function fixTime(record) {
  const t = Number(record && record.avgTime);
  if (t > 0 && t < 0.05) record.avgTime = Math.round(t * 1000 * 100) / 100;
  return record;
}
function repairStored() {
  for (const key of KEYS) {
    const list = load(key);
    let changed = false;
    list.forEach((record) => { const before = record.avgTime; fixTime(record); if (record.avgTime !== before) changed = true; });
    if (changed) localStorage.setItem(key, JSON.stringify(list));
  }
}
repairStored();

// The same result gets the same id on every device.
const idFor = (key, record) => `${key}_${record.date}`.replace(/\//g, '-');

// The results already on this player's account. Read once per visit: some drills save after every rep,
// and reading the whole history each time would be slow and costly.
let onAccount = { uid: null, ids: null };

// Upload this player's results that the account does not have yet.
async function upload(user, results, ids) {
  for (const key of KEYS) {
    for (const record of load(key)) {
      if (record.email !== user.email || !record.date) continue;
      const id = idFor(key, record);
      if (ids.has(id)) continue;
      // One refused upload (for example a drill the account's rules do not know yet) must not stop the rest.
      try {
        await setDoc(doc(results, id), { key, data: JSON.stringify(record) });
        ids.add(id);
      } catch (error) {
        // Refused by the rules: don't ask again on this visit. Anything else (no connection) is tried again.
        if (error.code === 'permission-denied') ids.add(id);
        console.warn('Result not synced:', key, error.code || error.message);
      }
    }
  }
}

async function sync(user) {
  const results = collection(database, 'users', user.uid, 'results');
  if (onAccount.uid === user.uid) { await upload(user, results, onAccount.ids); return; }
  const remote = new Map((await getDocs(results)).docs.map((item) => [item.id, item.data()]));
  onAccount = { uid: user.uid, ids: new Set(remote.keys()) };
  await upload(user, results, onAccount.ids);

  // Download results saved from other devices.
  let added = false;
  for (const key of KEYS) {
    const local = load(key);
    const known = new Set(local.filter((record) => record.email === user.email).map((record) => idFor(key, record)));
    let changed = false;
    for (const [id, item] of remote) {
      if (item.key !== key || known.has(id)) continue;
      try {
        local.push(fixTime({ ...JSON.parse(item.data), email: user.email }));
        changed = true;
      } catch (error) {
        // Skip a damaged entry rather than losing the others.
      }
    }
    if (!changed) continue;
    local.sort((a, b) => new Date(a.date) - new Date(b.date));
    localStorage.setItem(key, JSON.stringify(local));
    added = true;
  }
  // The Results and Progress scripts redraw on this event.
  if (added) window.dispatchEvent(new Event('storage'));
}

// One sync at a time; a failure leaves the results in the browser for the next try.
let running = Promise.resolve();
function queue() {
  running = running.then(async () => {
    const user = auth.currentUser;
    if (!user) return true;
    try {
      await sync(user);
      return true;
    } catch (error) {
      console.warn('Results not synced:', error.code || error.message);
      return false;
    }
  });
  return running;
}

window.qbSyncResults = queue;
onAuthStateChanged(auth, (user) => {
  if (user) queue();
});
