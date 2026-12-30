# QB Sense app: read this first

QB Sense trains quarterbacks. Founders: Aeden and Rron. The website is https://qbsense.com, its code is on `main` of this same repository (a merge into `main` goes live at once). This branch, `app-mockup`, is only the app's mock-up. It shares no history with `main`: never merge one into the other, and open pull requests into `app-mockup`.

## Goal
An app for the App Store and Google Play. Step 1, now: a clickable mock-up that both founders approve. Then the Android version, then accounts, payment and the store pages. The live website does not change meanwhile.

## Rules
- Speak simple, short French with Rron and English with Aeden. All texts in the app and on the site are written in English; Spanish, French and German are translations of them, as on the site (see "Languages"). The notes beside the phone in the mock-up are in French.
- Rron decided on 27 December 2026: Aeden's changes to the mock-up go live without Rron's approval. What is on `app-mockup` is put on the live link by itself, normally within about an hour. So push to `app-mockup` only when the founder you work with says the change is ready, and check first that the mock-up opens and works. Unfinished work stays on another branch.
- The website is separate: never push or merge to `main` without a clear yes for that action.
- This repository is public: no passwords, keys, private addresses or business plans in it.
- Aeden may also change the opening film (`mockup/img/intro.mp4`, `title.mp4`) and the opening code in `index.html` (`open`, `title`, `lights`, `blaze`, `HIT`), with no yes from Rron (decided 27 December 2026). Do not change them as a side effect of other work: only when a founder asks for it.
- Only our own or freely licensed sounds, logos and pictures. Nothing from another game or a league, no real player names.
- Show an example before large visual work.
- The playbook is the most important part of the app.
- A published Blender model needs a CC0 licence line and a free font (not Arial Black).

## What the founders decided
- "The website" means its signed-in tabs (`index.html` on `main`), not `landing.html`.
- The drill order (Two-Minute, Game Situations, Read & Throw, Blitz, 3D Pocket Pressure, Red-Zone, Progression), every drill's options and its play are the same as on the site.
- Home is the app's own since 29 December 2026 (Rron): "Today's 5 minutes", the days in a row, the weekly challenge, the scores, three drills. One picture, few words and one orange button per screen; no crowded offer boxes.
- "Today's 5 minutes" comes with a package. Without one, a player can use the 3 free drills for it.
- One wanted difference: in the first Read & Throw series ("Try a drill"), every snap is a different concept with a different first read.
- A second one: in Today's 5 minutes (`daily=1` in the address, `qbDaily`), the play changes by itself. No "Call the play" boxes, and "Next play" instead of "Try again": Read & Throw draws a concept not played yet, Red-Zone and Progression draw one for each rep. The same drills opened from the Drills tab stay as on the site.
- Pricing is as visible as on the site. "Invite" stays at the top of every page; its card on Home is gone (Rron, 29 December 2026). Parts that have not launched (All-Pro, VR, Live Training) stay hidden, as the site does inside its iPhone app (`app-mode.js`).

## How it works
- `mockup/index.html`: all screens, plain HTML, CSS and JavaScript, no build step. `V` holds the screens, `acts` the buttons, `S` the state.
- `mockup/play-draw.js`: the site's own drawing engine for plays.
- `mockup/game/`: the site's 8 drill pages in a frame. The page address carries the settings after `#`. The pages talk to the app by `postMessage` (`qbGame`), and results are kept in `window.qbStore`, in memory only.
- The daily habit, in `index.html` from `STEPS` to `habitActs`, styles in `mockup/habit.css`. A day counts with five snaps, or one series in a drill that saves whole series. `S.h` holds the days (`log`: `d` trained, `t` covered by a timeout), the timeouts (`to`, 2 at most, one more every 7 days in a row) and the best run. `daily()` draws the drill of the day at random among the short drills, never the same one two days running, and keeps it until tomorrow; a low score, a drill never tried or one not played for a while comes up more often. A new player's first one is Read & Throw. `drive()` draws the days in a row as a drive down the field, with the next streak badge (3, 7, 14, 30) in the end zone. `dayDone()` is the end of the day. These rules are proposals until both founders have tried them.
- `mockup/medals.js`: the site's 26 badges and their medals.
- `mockup/shop.js`: pricing, sale and invites. Nothing is sold or sent. The spots left (7 of 10) and the invite code (DEMO-2026) are examples.
- A new account starts empty: no results, no plays, 3 free drills. Jordan (Varsity, 5 days in a row, four plays) is only the sample player, for "Log in" and for the lists beside the phone; his decision time (2.1 s, 2.8 s the month before) is invented. To see the app without a package: "Sans forfait" beside the phone, or create an account. Every number on Home, Progress and the badges comes from `S.best`, `S.reps` and the results in `qbStore`.
- Free drills work as on the site: a drill counts at its first tap, not when it is opened; a started drill stays open for 12 hours; after three, `lock()` shows the packages. The weekly challenge is always free. "Pendant l’exercice" beside the phone opens its drill in any case (`any:true`). "Finir la séance" and "Jour suivant" move the days, to try the rules.
- Titles beside "Invite": `fit()` first hides "25% off", then makes the title smaller. Check a new screen at 320 pixels wide.
- Do not edit `game/`, `medals.js`, `shop.js`, `shop.css`, `lang.js` or the files in `lang/` (except `lang/*-mock.js`) by hand: change the script in `tools/` and run it again. This is also what to do when the site changes. From this folder, with the site's code beside it:

```
git fetch origin main && git worktree add --detach ../qb-site origin/main
python3 -I tools/build_game.py ../qb-site mockup/game mockup/game/three.module.min.js
python3 -I tools/build_shop.py ../qb-site mockup
python3 -I tools/build_badges.py ../qb-site mockup
python3 -I tools/build_lang.py ../qb-site mockup
node tools/parity.cjs ../qb-site
```

- The scripts stop with an error when the site's code no longer looks as expected. Then adapt the script.
- The files here come from the site as of #22 (`1ab3399`) plus #25 and #26 (the replay's top view). The site's Home changed in #23 and #24: with those, `build_game.py` and `build_shop.py` stop until they are adapted.
- `parity.cjs` compares every control of every drill with the site. Read & Throw is always reported, because its three play names are random. So is 3D Pocket Pressure: the joystick that takes the place of its four buttons comes with a file the comparison leaves out on the site's side.
- Throwing is the phone's way (look at the receiver, tap his button; `throw-lesson.js` explains it), also in the phone shown on a computer: there the mouse is the finger (`boot.js`, written by `build_game.py`). Blitz and Pocket Pressure stay as the site has them on a computer.

## Languages
- The site's own translations: `build_lang.py` copies them to `mockup/lang/` and turns the site's `lang.js` into one that switches without loading the page again (`qbLang.use(code)`; Profile, Settings, Language). The drills get the same language (`game/lang.js`).
- Words that only the app has are written by hand in `lang/es-mock.js`, `fr-mock.js` and `de-mock.js`. Every new English text in `mockup/index.html` needs a pair in all three; without one it stays English. How pairs are written: see the top of `lang.js`.
- Player and play names and the notes beside the phone have `translate="no"`. Football words (routes, concepts, coverages) stay English, as on the site.
- Not read by a native speaker yet.

## The live mock-up
- https://claude.ai/artifact/3VF7k5cKiMMGE2wKJ3wWcQ, public, owned by Rron's Claude account. The first commit of this branch is its version `1798400002-f6d6` of 27 December 2026, built from site commit `a8e35d2`.
- It is updated from `app-mockup` by a scheduled task in Rron's Claude project. A version that does not open is not put online.
- Before updating it by hand: check that the live version has not changed since, do not put back an older film, and never put SVG `data:` addresses in a script (the page is then blocked for everyone outside the organization).
- An older public link (FVG9fokr9EXJfjUo13gw3e) is out of date. Leave it alone.

## Open points
- Before the daily habit goes into the real app: the site's streak badges count strict days, so `badges.js` must learn the timeouts; the days and the timeouts must be saved on the account; Rookie has only 2D drills, so its drill of the day must be a 2D one.
- Not tested yet on a real phone. Start with the Two-Minute Drill in 3D.
- The film's source files (Blender scripts, pictures) are on Rron's computer, not here.
- How often the opening plays in the real app: proposed, not decided. The whole film the first time, the short one at a real restart, at most once a day.
