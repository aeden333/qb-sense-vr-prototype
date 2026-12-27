// Saved 3D reps for the Replays tab. Reps are grouped by drill session (one drive, one 10-rep
// series, or one visit to Read & Throw). The last 10 drill sessions of each account are kept in
// this browser (IndexedDB), and any rep in them can be watched again in the replay mode of the drill
// that recorded it (rep.page, e.g. pocket-pressure-3d.html?replay=<id>; Read & Throw when none).
(function () {
  var DB = 'qbsense_replays', STORE = 'reps', KEEP = 10, PER_DRILL = 40;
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
  // Reps saved before drills were grouped have no session: back-to-back reps of the same drill
  // (less than 5 minutes apart) are taken as one drill.
  var GAP = 5 * 60 * 1000;
  // The reps grouped into drills: [{ id, drill, started, last, reps (in the order they were played) }], newest drill first.
  function group(reps) {
    var byId = {}, list = [], loose = null;
    reps.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (r) {
      var id = r.session;
      if (!id) {
        if (!loose || loose.drill !== r.drill || r.date - loose.last > GAP) loose = { id: 'old-' + r.id, drill: r.drill, last: r.date };
        loose.last = r.date;
        id = loose.id;
      }
      var g = byId[id];
      if (!g) { g = byId[id] = { id: id, drill: r.drill, started: r.date, last: r.date, reps: [] }; list.push(g); }
      g.reps.push(r);
      g.started = Math.min(g.started, r.date);
      g.last = Math.max(g.last, r.date);
    });
    list.forEach(function (g) { g.reps.sort(function (a, b) { return a.date - b.date; }); });
    return list.sort(function (a, b) { return b.last - a.last; });
  }
  // Saves a rep for the signed-in account. Only that account's last 10 drills are kept (and at most
  // 40 reps of one drill), so older reps are dropped.
  function save(rec) {
    rec.user = user();
    return open().then(function (db) {
      var tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE);
      store.put(rec);
      var all = store.index('user').getAll(rec.user);
      all.onsuccess = function () {
        group(all.result).forEach(function (g, i) {
          var drop = i >= KEEP ? g.reps : g.reps.slice(0, Math.max(0, g.reps.length - PER_DRILL));
          drop.forEach(function (old) { store.delete(old.id); });
        });
      };
      return done(tx);
    });
  }
  function all() {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var rq = db.transaction(STORE, 'readonly').objectStore(STORE).index('user').getAll(user());
        rq.onsuccess = function () { resolve(rq.result); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }
  // The account's last 10 drills, newest first, each with its reps.
  function drills() { return all().then(function (reps) { return group(reps).slice(0, KEEP); }); }
  // Every saved rep of the account, newest first.
  function list() { return all().then(function (reps) { return reps.sort(function (a, b) { return b.date - a.date; }); }); }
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
  window.QBReplays = { save: save, drills: drills, list: list, get: get, KEEP: KEEP };
})();
