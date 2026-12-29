# QB Sense app

The clickable mock-up of the QB Sense app (iPhone and Android), shared by Rron and Aeden. It lives on its own branch, `app-mockup`, beside the website's code. **Never merge this branch into `main`**: `main` is the website, and it goes live at once.

**See it live:** https://claude.ai/artifact/3VF7k5cKiMMGE2wKJ3wWcQ

## What is here

| Folder | What it holds |
| --- | --- |
| `mockup/` | The whole mock-up, exactly as it is live. `index.html` holds the screens. |
| `mockup/img/intro.mp4` | The opening film, approved by Rron. |
| `mockup/game/` | The site's real drills, copied by `tools/build_game.py`. Do not edit by hand. |
| `mockup/habit.css` | The look of Home, the days in a row and the end of a day. |
| `mockup/medals.js` | The site's badges, copied by `tools/build_badges.py`. Do not edit by hand. |
| `mockup/shop.js`, `shop.css` | Pricing and invites, copied from the site by `tools/build_shop.py`. Do not edit by hand. |
| `mockup/lang.js`, `lang/` | Spanish, French and German, copied from the site by `tools/build_lang.py`. Only `lang/*-mock.js` (the app's own words) are written by hand. |
| `tools/` | The four build scripts and a check that compares the drills with the site. |
| `CLAUDE.md` | Rules and current state. Claude reads it by itself. |

## Open it on your computer

It needs a small local server; opening the file directly does not work.

```
cd mockup
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Work on it together

1. Before you start: switch to the `app-mockup` branch and get its latest version.
2. Make your change and open the mock-up on your computer to check it.
3. Push it to `app-mockup` (directly, or with a branch and a pull request **into `app-mockup`** that you merge yourself).
4. The live mock-up is updated from `app-mockup` by itself, normally within about an hour. No approval from Rron is needed.

Work that is not finished stays on another branch: only `app-mockup` goes on the live mock-up. If a change breaks the mock-up, it is not put online and the last working version stays.

This includes the opening film (`mockup/img/intro.mp4`, `title.mp4`) and its code.

With Claude: open Claude Code, choose this repository and the branch `app-mockup`, and say what you want to change.
