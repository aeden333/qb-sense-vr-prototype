// Public Firebase web key, the same one the pages use.
const FIREBASE_API_KEY = 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0';
const LIMIT = 10;
const WINDOW_MS = 10 * 60 * 1000;
// Kept in memory, so the limit is per server instance and resets on restart.
const recent = new Map();

// Packages that include playbook uploads (and so AI conversion). The package is saved on the account
// by api/stripe-webhook.js.
// Admin accounts: Firebase user IDs with full access without paying (keep in step with plan-gate.js).
const ADMIN_UIDS = new Set(['cWFX3I95tQWpMtypBirblOtLSBg1', 'NFqR0Qul43bOG2xFbk57ZIBiBrg2']);
const PLAYBOOK_PLANS = new Set(['starter', 'pro', 'team']);
// The pause switch. false = packages are paused: every signed-in user can use AI conversion.
// Turn it back on together with PACKAGES_ON in plan-gate.js and PAYMENTS_ON in pricing-checkout.js.
const PACKAGES_ON = true;

async function verifyUser(request) {
  const header = request.headers?.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const result = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: header.slice(7) })
  });
  if (!result.ok) return null;
  const data = await result.json();
  const user = data?.users?.[0];
  if (!user?.localId) return null;
  let plan = 'none';
  try {
    plan = JSON.parse(user.customAttributes || '{}').plan || 'none';
  } catch (error) {
    plan = 'none';
  }
  // Admin accounts (the same list as ADMIN_UIDS in plan-gate.js) have full access without paying.
  if (ADMIN_UIDS.has(user.localId)) plan = 'team';
  return { id: user.localId, plan };
}

function overLimit(userId) {
  const now = Date.now();
  const times = (recent.get(userId) || []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= LIMIT) return true;
  times.push(now);
  recent.set(userId, times);
  return false;
}

// 5v5 flag football: three receivers and the center, placed in yards on the 25-yard-wide field.
const FLAG_ROUTES = ['slant', 'flat', 'hitch', 'stick', 'out', 'in', 'dig', 'curl', 'post', 'corner', 'go', 'seam', 'drag', 'cross', 'snag', 'whip', 'comeback', 'sit', 'checkdown', 'angle', 'swing', 'wheel'];
const FLAG_PROMPT = `Analyze this 5v5 flag football playbook page. It may contain one play or multiple separate play diagrams.

Identify each separate play. Do not combine players or routes from different diagrams.

In 5v5 flag football the offense has five players: the quarterback, the center and three receivers. There are no blockers. The center snaps the ball and can run a route. The quarterback is not a receiver: never list him. One of the three receivers may start in the backfield beside or behind the quarterback. Never list defenders.

For each play, list every player who has a drawn route: up to three receivers, and the center if a route is drawn for him. Do not invent players or routes. Leave out a player with no route.

Return only a JSON object with this exact shape:
{
  "plays": [
    {
      "name": "play name",
      "concept": "offensive concept",
      "receivers": [
        {
          "center": false,
          "x": -10,
          "depth": 0,
          "route": "slant",
          "path": [[0, 3], [6, 9]],
          "read": 1,
          "label": "Z slant"
        }
      ]
    }
  ]
}

"center" is true only for the player who snaps the ball.
"x" is where the player lines up, in yards from the ball: left is negative, right is positive, as seen from behind the offense. The field is 25 yards wide, so x is between -11.4 and 11.4. A receiver near the sideline is about 10, a slot receiver about 5. Keep the left-to-right order and the spacing of the diagram. If the diagram is drawn with the offense moving down the page, turn it around so the offense moves up the page.
"depth" is how many yards behind the line of scrimmage the player lines up: 0 on the line, 1 just off it, 5 beside the quarterback.
"path" is the drawn route: its turning points in order and then its end, as [across, downfield] pairs in yards. Across is measured from the player's own starting spot (right is positive, left is negative). Downfield is yards past the line of scrimmage, negative while he is still behind it. Use the yard lines or written depths if the page has them, otherwise realistic depths for flag football (short 3 to 6 yards, medium 7 to 12, deep 13 to 25). Always give the path.
"route" is one of: ${FLAG_ROUTES.join(', ')}, custom. Pick the one that matches the drawn route. Use custom when none of them fits, for example a double move.
"read" is the player's place in the quarterback's progression, 1 to 4, only if the page shows it (a number, "primary", "1st read" or a highlighted main target). Otherwise 0.
"label" is the route or player name as written on the diagram, or an empty string if nothing is written.
Do not include markdown, explanations, or any text outside the JSON object.`;

// 7v7 (the 7-on-7 passing game): five receivers, placed in yards on the full-width field. Same answer as 5v5.
const SEVEN_PROMPT = `Analyze this 7v7 (7-on-7 passing league) football playbook page. It may contain one play or multiple separate play diagrams.

Identify each separate play. Do not combine players or routes from different diagrams.

In 7v7 the offense has a quarterback, a center who only snaps the ball, and five receivers: wide receivers, slot receivers, a tight end or a running back. There are no blockers. The quarterback and the center do not run routes: never list them. Never list linemen if the page draws them. One of the five may start in the backfield beside or behind the quarterback. Never list defenders.

For each play, list every receiver who has a drawn route, up to five. Do not invent players or routes. Leave out a player with no route.

Return only a JSON object with this exact shape:
{
  "plays": [
    {
      "name": "play name",
      "concept": "offensive concept",
      "receivers": [
        {
          "x": -19,
          "depth": 0,
          "route": "dig",
          "path": [[0, 12], [19, 12]],
          "read": 1,
          "label": "X dig"
        }
      ]
    }
  ]
}

"x" is where the player lines up, in yards from the ball: left is negative, right is positive, as seen from behind the offense. The field is 53 yards wide, so x is between -25.5 and 25.5. A wide receiver is about 19, a slot receiver about 8 to 13, a tight end about 5, a running back beside the quarterback about 3. Keep the left-to-right order and the spacing of the diagram. If the diagram is drawn with the offense moving down the page, turn it around so the offense moves up the page.
"depth" is how many yards behind the line of scrimmage the player lines up: 0 on the line, 1 just off it, 5 beside the quarterback.
"path" is the drawn route: its turning points in order and then its end, as [across, downfield] pairs in yards. Across is measured from the player's own starting spot (right is positive, left is negative). Downfield is yards past the line of scrimmage, negative while he is still behind it. Use the yard lines or written depths if the page has them, otherwise realistic depths (short 3 to 6 yards, medium 8 to 14, deep 15 to 30). Always give the path.
"route" is one of: ${FLAG_ROUTES.filter((name) => name !== 'checkdown').join(', ')}, custom. Pick the one that matches the drawn route. Use custom when none of them fits, for example a double move.
"read" is the player's place in the quarterback's progression, 1 to 5, only if the page shows it (a number, "primary", "1st read" or a highlighted main target). Otherwise 0.
"label" is the route or player name as written on the diagram, or an empty string if nothing is written.
Do not include markdown, explanations, or any text outside the JSON object.`;

function cleanFlagPlay(play, seven) {
  // Half the field, less a step from the sideline.
  const edge = seven ? 25.5 : 11.4;
  const limit = (value, low, high) => Math.max(low, Math.min(high, Math.round(value * 10) / 10));
  return {
    name: String(play.name || 'Unnamed play').slice(0, 40),
    concept: String(play.concept || '').slice(0, 40),
    receivers: play.receivers.slice(0, seven ? 8 : 6).map(function(receiver) {
      const route = String(receiver?.route || '').toLowerCase().trim();
      const points = (Array.isArray(receiver?.path) ? receiver.path : []).slice(0, 8).map(function(point) {
        return Array.isArray(point) && point.length >= 2 ? [Number(point[0]), Number(point[1])] : [NaN, NaN];
      });
      // A path with a malformed point is dropped whole: half a route would be a different route.
      const whole = points.length > 0 && points.every(function(point) { return Number.isFinite(point[0]) && Number.isFinite(point[1]); });
      const read = Number(receiver?.read);
      return {
        center: receiver?.center === true,
        x: limit(Number(receiver?.x) || 0, -edge, edge),
        depth: limit(Math.abs(Number(receiver?.depth) || 0), 0, 7),
        route: FLAG_ROUTES.includes(route) ? route : 'custom',
        path: whole ? points.map(function(point) { return [limit(point[0], seven ? -51 : -25, seven ? 51 : 25), limit(point[1], -8, 40)]; }) : [],
        read: Number.isInteger(read) && read >= 1 && read <= (seven ? 5 : 4) ? read : 0,
        label: String(receiver?.label || '').replace(/\s+/g, ' ').trim().slice(0, 20)
      };
    })
  };
}

// Off since December 31, 2026: Google's rules do not allow the Gemini API in a service that people under 18
// are likely to use. Before this goes back on, use an AI service whose rules allow teenagers, and say so in privacy.html.
const AI_ON = false;

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' });
  }
  if (!AI_ON) {
    return response.status(410).json({ error: 'AI conversion is switched off. Draw your play on the field instead.' });
  }

  let account;
  try {
    account = await verifyUser(request);
  } catch (error) {
    return response.status(503).json({ error: 'Could not check your sign-in. Try again.' });
  }
  if (!account) {
    return response.status(401).json({ error: 'Sign in to use AI conversion.' });
  }
  if (PACKAGES_ON && !PLAYBOOK_PLANS.has(account.plan)) {
    return response.status(403).json({ error: 'Playbook uploads are part of every package. Choose a package on the Pricing page to use AI conversion.' });
  }
  const userId = account.id;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return response.status(500).json({ error: 'Gemini API key is not configured.' });
  }

  const { imageData, mimeType, style } = request.body || {};
  // The page says which builder is open. Anything but '5v5' or '7v7' is read as an 11v11 page.
  const seven = style === '7v7', flag = seven || style === '5v5';
  if (!imageData || !mimeType) {
    return response.status(400).json({ error: 'A PDF page image is required.' });
  }
  if (!['image/jpeg', 'image/png'].includes(mimeType) || typeof imageData !== 'string' || imageData.length > 4000000) {
    return response.status(400).json({ error: 'The page image is too large or not supported.' });
  }
  if (overLimit(userId)) {
    return response.status(429).json({ error: 'Too many conversions. Wait a few minutes and try again.' });
  }

  const prompt = seven ? SEVEN_PROMPT : flag ? FLAG_PROMPT : `Analyze this American football playbook page. It may contain one play or multiple separate play diagrams.\n\nIdentify each separate play. Do not combine routes, receivers, or concepts from different diagrams.\n\nFor each play, identify every eligible offensive player with a drawn route: wide receivers, slot receivers, tight ends, running backs, and any other skill player. Include short routes, flat routes, checkdowns, and drags.\n\nFor each individual play, return between 2 and 5 receivers, based only on the routes clearly shown in that play. Do not invent routes.\n\nReturn only a JSON object with this exact shape:\n{\n  "plays": [\n    {\n      "name": "play name",\n      "concept": "offensive concept",\n      "receivers": [\n        {\n          "side": "left",\n          "alignment": "wide",\n          "route": "slant",\n          "label": "Z slant"\n        }\n      ]\n    }\n  ]\n}\n\nUse only these route values: slant, out, comeback, curl, flat, flat-left, flat-right, drag, shallow, cross, dig, post, corner, seam, go, fade, hitch, stick, sit, sail, wheel, swing-left, swing-right, custom. Use custom only when none of the others fits the drawn route (for example a double move such as an out-and-up, a whip, or an option route), and then also give "path": the route's turning points in order, as [across, depth] pairs in yards, where across is measured from the player's own starting spot (right is positive, left is negative, as seen from behind the offense) and depth is yards downfield past the line of scrimmage. Use realistic football depths, not the size it is drawn at. Give no path for the other route values. Give "label": the route or player name as written on the diagram (for example "Y option" or "Z out and up"), or an empty string if nothing is written.Pick the value that matches the drawn route (for example a 5-yard stop is hitch, a deep out at 12 to 18 yards is sail).\nUse only these side values: left, middle, right (middle only for a player in the backfield behind the quarterback).\nUse only these alignment values, for where each player lines up on his side of the ball: wide (the widest receiver, near the sideline), slot (the next receiver inside him, off the line), inside (a third receiver further inside, as in trips or quads), tight (a tight end attached to the offensive line), backfield (a running back or fullback behind the line). List the receivers on each side from the sideline in.\nDo not include markdown, explanations, or any text outside the JSON object.`;

  function isHighDemand(message) {
    const text = String(message || '').toLowerCase();
    return text.includes('high demand') || text.includes('try again later') || text.includes('overloaded') || text.includes('unavailable');
  }

  function delay(ms) {
    return new Promise(function(resolve) { setTimeout(resolve, ms); });
  }

  async function askGemini(model) {
    return fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'Api-Revision': '2026-05-20'
      },
      body: JSON.stringify({
        model: model,
        store: false,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', data: imageData, mime_type: mimeType }
        ]
      })
    });
  }

  function extractPlays(data) {
    const steps = data?.steps || [];
    let text = '';

    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      if (step?.type !== 'model_output') continue;
      const contents = step?.content || [];
      for (let j = 0; j < contents.length; j++) {
        if (contents[j]?.type === 'text' && contents[j]?.text) {
          text = contents[j].text;
          break;
        }
      }
      if (text) break;
    }

    if (!text && data?.output_text) text = data.output_text;
    if (!text) return [];

    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return [];

    try {
      const result = JSON.parse(text.slice(start, end + 1));
      const plays = Array.isArray(result?.plays) ? result.plays : [];
      return plays.filter(function(play) {
        return play && Array.isArray(play.receivers) && play.receivers.length >= 2;
      }).slice(0, 10).map(function(play) {
        if (flag) return cleanFlagPlay(play, seven);
        return {
          name: play.name || 'Unnamed play',
          concept: play.concept || '',
          receivers: play.receivers.slice(0, 5).map(function(receiver) {
            const side = String(receiver.side || 'middle').toLowerCase();
            const route = String(receiver.route || 'slant').toLowerCase();
            const alignment = String(receiver.alignment || '').toLowerCase().trim();
            const label = String(receiver.label || '').replace(/\s+/g, ' ').trim().slice(0, 40);
            // A custom route's path: up to 8 points in yards, each [across from his spot, depth past the
            // line], clamped to the field. Anything malformed drops the path, and the page falls back to
            // the nearest menu route for the label.
            let path = null;
            if (route === 'custom' && Array.isArray(receiver.path)) {
              const points = receiver.path.slice(0, 8).map(function(point) {
                return Array.isArray(point) ? [Number(point[0]), Number(point[1])] : [NaN, NaN];
              });
              if (points.length && points.every(function(point) { return Number.isFinite(point[0]) && Number.isFinite(point[1]); })) {
                path = points.map(function(point) {
                  return [Math.max(-25, Math.min(25, Math.round(point[0] * 10) / 10)), Math.max(0, Math.min(55, Math.round(point[1] * 10) / 10))];
                });
              }
            }
            const result = {
              side: side.includes('left') ? 'left' : side.includes('right') ? 'right' : 'middle',
              alignment: ['wide', 'slot', 'inside', 'tight', 'backfield'].includes(alignment) ? alignment : '',
              route: route,
              label: label
            };
            if (path) result.path = path;
            return result;
          })
        };
      });
    } catch (error) {
      return [];
    }
  }

  try {
    const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
    let lastError = '';

    for (let attempt = 0; attempt < models.length; attempt++) {
      const apiResponse = await askGemini(models[attempt]);
      const data = await apiResponse.json();

      if (!apiResponse.ok) {
        lastError = data?.error?.message || data?.message || 'Gemini rejected the request.';

        if (isHighDemand(lastError) && attempt < models.length - 1) {
          await delay(2000);
          continue;
        }

        if (isHighDemand(lastError)) {
          return response.status(503).json({ error: 'Gemini is temporarily busy. Wait 30–60 seconds and try again.' });
        }

        return response.status(apiResponse.status).json({ error: lastError });
      }

      const plays = extractPlays(data);
      if (plays.length) {
        return response.status(200).json({ plays: plays });
      }

      lastError = 'Gemini did not identify at least 2 routes. Try another page or enter the routes manually.';
    }

    return response.status(502).json({ error: lastError });
  } catch (error) {
    return response.status(500).json({ error: 'Could not convert the play.' });
  }
}
