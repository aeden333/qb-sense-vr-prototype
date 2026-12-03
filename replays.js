// Saved 3D reps for the Replays tab. The last 10 reps of each account are kept in this browser
// (IndexedDB), so they can be watched again in Read & Throw's replay mode (read-throw.html?replay=<id>).
(function () {
  var DB = 'qbsense_replays', STORE = 'reps', KEEP = 10;
  function user() {
    try { return localStorage.getItem('qbsense_user') || 'guest'; } catch (e) { return 'guest'; }
  }
  function open() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('No IndexedDB')); return; }
      var rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = function () {
        var store = rq.result.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('user', 'user', { unique: false });
      };
      rq.onsuccess = function () { resolve(rq.result); };
      rq.onerror = function () { reject(rq.error); };
    });
  }
  function done(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = tx.onabort = function () { reject(tx.error); };
    });
  }
  // Saves a rep for the signed-in account and drops that account's older reps beyond the last 10.
  function save(rec) {
    rec.user = user();
    return open().then(function (db) {
      var tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE);
      store.put(rec);
      var all = store.index('user').getAll(rec.user);
      all.onsuccess = function () {
        all.result.sort(function (a, b) { return b.date - a.date; }).slice(KEEP).forEach(function (old) { store.delete(old.id); });
      };
      return done(tx);
    });
  }
  // The account's saved reps, newest first.
  function list() {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var rq = db.transaction(STORE, 'readonly').objectStore(STORE).index('user').getAll(user());
        rq.onsuccess = function () { resolve(rq.result.sort(function (a, b) { return b.date - a.date; }).slice(0, KEEP)); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }
  // One saved rep of the signed-in account, or null.
  function get(id) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var rq = db.transaction(STORE, 'readonly').objectStore(STORE).get(String(id));
        rq.onsuccess = function () { var r = rq.result; resolve(r && r.user === user() ? r : null); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }
  window.QBReplays = { save: save, list: list, get: get, KEEP: KEEP };
})();
