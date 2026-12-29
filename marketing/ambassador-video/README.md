# Ambassador recruiting video

A 37-second vertical video (1080 x 1920, 30 pictures a second) for Instagram: ambassadors get free access and earn
commission (said first, from 1.6 s), spots are limited (4.8 s, and again before the call to apply), QB Sense wants
more, and the form link is in the story of @qbsense_. The players, stadium and gameplay are the site's own 3D; the
sound is made by `sound.py`, so there is no music licence to clear. The video itself is not kept in git.

- Change a text: `studio/overlay.js`, the `SCENES` list. Then `make.sh`, or only `compose.js` and `mux.sh` if the 3D
  pictures are still in `frames/`.
- Change the camera or the players: `studio/shots.js`.
- Look at single pictures first: `node still.js 0,85,130,180,1080` (needs `PORT=8766 node serve.js` running and a `look/` folder).
- Narrator (not recorded yet): "Daniel" from Cartesia, like the other videos. Paste `voice-script.txt` into the Cartesia
  playground, download the recording, then `python3 studio/voice.py split <recording>`, `python3 studio/voice.py mix` and
  `mux.sh`. When a scene moves, move its line in `LINES` in `voice.py`.

A beat is 12 pictures and a bar 48; cuts and sounds share that grid, so move them together.
