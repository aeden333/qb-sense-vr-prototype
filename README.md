# QB Sense VR Prototype

QB Sense VR is a quarterback-training web-app prototype. It demonstrates how quarterbacks could practice blitz recognition, pocket pressure, progression reads, and decision-making through VR-style training.

## Open the prototype

The site is live at:

https://qbsense.com (the landing page; the app is at https://qbsense.com/index.html)

## Features

- Home dashboard with QB rating, decision time, pressure response, and weekly reps
- Drill library with blitz recognition, pocket pressure, progression reads, red-zone decisions, and two-minute drill
- Live training simulation with a pocket-pressure meter
- Simulated haptic-vest feedback for left, right, or middle pressure
- Coach Mode to select defensive fronts, blitz side, and haptic intensity
- Results screen with AI-style feedback
- Progress tracking
- 26 badges in four tiers, with a pop-up when a player earns one
- Weekly challenge: the same five 3D plays for everybody, one try, a score from 0 to 100 and a picture to share (`weekly-challenge.js`, new plays every Monday for 52 weeks, then they start again)

## The installable app

Players can add QB Sense to their phone or computer from the site itself, without an app store:

- `site.webmanifest`: name, icons and pictures shown when installing. Do not change `id` or `start_url`: installed apps are recognised by them.
- `home-screen.js`: the "Get the app" buttons (`data-qb-install`) and the message on phones. `landing.html?get-app` opens the message straight away.
- `sw.js` and `offline.html`: the "No internet connection" screen. Nothing else is kept on the device, so new versions reach players at once. To remove it, follow the note in `sw.js`; deleting the file is not enough.

## Languages

`lang.js` is loaded first on every page. In English it only fills the language menus. In another language it exchanges every text as it appears, with the pairs in `lang/<code>.js` (every page), `lang/<code>-app.js` (`index.html`) and `lang/<code>-drills.js` (drills and playbook). Its first lines explain how pairs are written. `lang/look.css` holds small layout rules for longer words and other scripts; it is not loaded in English.

- Write new texts in English in the pages and scripts, as always, and add a pair for them. A text without a pair is shown in English, so nothing breaks.
- Scripts keep reading English from the page (`textContent`, `option.text`, `document.title`), and saved results, statistics and package names stay English.
- Numbers and prices always come from the English text.
- Football names (Cover 3, Four Verticals, Slant), Rookie, Varsity and All-Pro stay in English in every language.
- To find texts without a pair: open a page with `?lang-check` at the end of its address, use it, then type `qbLang.missing()` in the browser's console.
- A new language: one line in `LANGS` in `lang.js`, its three files in `lang/`, and its texts in `offline.html` (then raise the cache number in `sw.js`).
- `terms.html`, `privacy.html` and emails are in English only.

## How to run locally

1. Download or clone this repository.
2. Open `index.html` in Chrome, Safari, Edge, or Firefox.

No installation is required because this is a static HTML, CSS, and JavaScript prototype.

## Next development steps

- Connect the prototype to a real VR headset using WebXR.
- Add real haptic-vest Bluetooth integration.
- Add user accounts and cloud saving.
- Add coach-created playbooks and opponent scouting.
- Add AI-generated defensive looks and performance insights.
## Inside the iPhone app

The iPhone app (its own project, `ios-app`, not in this repository) shows these pages and adds `QBSenseApp/<version>` to
the browser name. Only then does each page load `app-mode.js`, which hides Google sign-in and everything that has not
launched, and sets `window.qbApp`. Outside addresses (Stripe, `parents.html`, social links) are opened in Safari by the
app. When the player returns, the app sends the page a `qbappactive` event and `plan-gate.js` looks for the new package.
When something new is added that is not finished yet, hide it in `app-mode.js` too: Apple rejects unfinished parts.
