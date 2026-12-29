# Ambassador recruiting video

A 38-second vertical video (1080 x 1920, 30 pictures a second) for Instagram: ambassadors get free access and earn
commission (said first, from 1.6 s), spots are limited (4.8 s, and again before the call to apply), QB Sense wants
more, and the form link is in the story of @qbsense_. The players, stadium and gameplay are the site's own 3D; the
sound is made by `sound.py`, so there is no music licence to clear. The video itself is not kept in git.

- Change a text: `studio/overlay.js`, the `SCENES` list. Then `make.sh`, or only `compose.js` and `mux.sh` if the 3D
  pictures are still in `frames/`.
- Change the camera or the players: `studio/shots.js`.
- Look at single pictures first: `node still.js 0,85,130,180,1080` (needs `PORT=8766 node serve.js` running and a `look/` folder).
- Narrator: the Cartesia voice "Daniel" (Sonic 3.6), as in the other videos, reading `voice-script.txt`. Two recordings, not
  kept in git: the first line, and the rest. From `studio/`: `python3 voice.py <rest> <first line>`, then `mux.sh medium -1`.
  For a new recording, write its times into `LINES` in `voice.py`; when a scene moves, move its line too.

A beat is 12 pictures and a bar 48; cuts and sounds share that grid, so move them together.
