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

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' });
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

  const { imageData, mimeType } = request.body || {};
  if (!imageData || !mimeType) {
    return response.status(400).json({ error: 'A PDF page image is required.' });
  }
  if (!['image/jpeg', 'image/png'].includes(mimeType) || typeof imageData !== 'string' || imageData.length > 4000000) {
    return response.status(400).json({ error: 'The page image is too large or not supported.' });
  }
  if (overLimit(userId)) {
    return response.status(429).json({ error: 'Too many conversions. Wait a few minutes and try again.' });
  }

  const prompt = `Analyze this American football playbook page. It may contain one play or multiple separate play diagrams.\n\nIdentify each separate play. Do not combine routes, receivers, or concepts from different diagrams.\n\nFor each play, identify every eligible offensive player with a drawn route: wide receivers, slot receivers, tight ends, running backs, and any other skill player. Include short routes, flat routes, checkdowns, and drags.\n\nFor each individual play, return between 2 and 5 receivers, based only on the routes clearly shown in that play. Do not invent routes.\n\nReturn only a JSON object with this exact shape:\n{\n  "plays": [\n    {\n      "name": "play name",\n      "concept": "offensive concept",\n      "receivers": [\n        {\n          "side": "left",\n          "alignment": "wide",\n          "route": "slant",\n          "label": "Z slant"\n        }\n      ]\n    }\n  ]\n}\n\nUse only these route values: slant, out, comeback, curl, flat, flat-left, flat-right, drag, shallow, cross, dig, post, corner, seam, go, fade, hitch, stick, sit, sail, wheel, swing-left, swing-right, custom. Use custom only when none of the others fits the drawn route (for example a double move such as an out-and-up, a whip, or an option route), and then also give "path": the route's turning points in order, as [across, depth] pairs in yards, where across is measured from the player's own starting spot (right is positive, left is negative, as seen from behind the offense) and depth is yards downfield past the line of scrimmage. Use realistic football depths, not the size it is drawn at. Give no path for the other route values. Give "label": the route or player name as written on the diagram (for example "Y option" or "Z out and up"), or an empty string if nothing is written.Pick the value that matches the drawn route (for example a 5-yard stop is hitch, a deep out at 12 to 18 yards is sail).\nUse only these side values: left, middle, right (middle only for a player in the backfield behind the quarterback).\nUse only these alignment values, for where each player lines up on his side of the ball: wide (the widest receiver, near the sideline), slot (the next receiver inside him, off the line), inside (a third receiver further inside, as in trips or quads), tight (a tight end attached to the offensive line), backfield (a running back or fullback behind the line). List the receivers on each side from the sideline in.\nDo not include markdown, explanations, or any text outside the JSON object.`;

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
