# Packages: setup

QB Sense VR unlocks features by package:

| Package (account code) | Unlocks |
|---|---|
| No package (signed in) | Results and progress, plus 3 free drills: a 5-rep Read & Throw series first, then any 2 drills, 2D or 3D |
| Rookie, $20/month (`starter`) | All 2D drills (including the 2D views of Red-Zone, Two-Minute Drill and Game Situations), own plays and a PDF playbook (AI conversion is off since December 31, 2026, see `AI_ON` in `api/convert-play.js`), results and progress |
| Varsity, $30/month (`pro`) | Everything in Rookie, plus the 3D drills: Read & Throw, RPO, 3D Pocket Pressure, and the 3D views of Red-Zone, Two-Minute Drill and Game Situations |
| All-Pro, $75/month (`team`) | Everything in Varsity, plus VR (Live Training, Coach Mode) and Players (follow and coach tracking: coming soon) |
| Coach & Team (quote) | Quote only: coaches request one on the Pricing page. Give a quoted group the `team` code |

The account codes stay `starter`, `pro` and `team` whatever the packages are called, so renaming a package
never affects anyone who already has it.

How it works:

1. A signed-in player picks a package on the Pricing page. The Stripe checkout link carries their account id.
2. After payment, Stripe calls `api/stripe-webhook.js`. It checks Stripe's signature, then saves the package on
   the player's Firebase account (a custom claim: `plan` = `starter`, `pro` or `team`).
3. Upgrades, cancellations and failed payments call the webhook again, which updates or removes the package.
4. Every page loads `plan-gate.js`, which reads the package and locks what it does not include.
   AI playbook conversion (`api/convert-play.js`) also checks the package on the server.

The locks in the pages stop normal use. A page's files can still be opened directly by someone technical, so
anything that costs money is checked on the server as well.

## One-time setup (do these yourself; never put keys in the code or in chat)

Everything below is in **Stripe test mode** first. Repeat it in live mode when you are ready to take real payments.

### 1. Firebase service account

1. Firebase console > Project settings > Service accounts > **Generate new private key**. A JSON file downloads.
2. Keep that file private. You paste its contents into your server host in step 4, then you can delete the file.

### 2. Stripe webhook

1. Stripe dashboard > Developers > **Webhooks** > Add endpoint.
2. Endpoint URL: `https://qbsense.com/api/stripe-webhook`.
3. Events to send: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
4. Save, then copy the **Signing secret** (starts with `whsec_`).

### 3. Stripe key for the server

Stripe dashboard > Developers > API keys > **Create restricted key** with:
- Subscriptions: **Write**
- Everything else: None

Copy the key (starts with `rk_test_`).

### 4. Server settings (environment variables)

On your server host (where `api/convert-play.js` runs, for example Vercel > Project > Settings > Environment
Variables), add:

| Name | Value |
|---|---|
| `STRIPE_WEBHOOK_SECRET` | the signing secret from step 2 |
| `STRIPE_SECRET_KEY` | the restricted key from step 3 |
| `FIREBASE_SERVICE_ACCOUNT` | the whole contents of the JSON file from step 1 |

Redeploy so the new settings take effect.

### 5. Payment links: prices, and coming back to the site after paying

The payment links must charge the package prices: Rookie $20, Varsity $30, All-Pro $75 per month. A Stripe
payment link's price cannot be edited, so create a new link for any price that changed and put its URL in
`pricing-checkout.js` (the `plans` list).

For each of the three payment links (Rookie, Varsity, All-Pro): Stripe dashboard > Payment links > the link >
**After payment** > Don't show confirmation page > redirect to:

`https://qbsense.com/index.html?checkout=success`

The site then waits a few seconds for the webhook and unlocks the package.

**Yearly pricing.** Rookie and Varsity can also be paid yearly, at 10 months' price (2 months free):
Rookie $200/year and Varsity $300/year. The checkout's "Billing period" choice picks the link: `yearLink`
and `yearPrice` on each plan in `pricing-checkout.js` (test links ending `EQ06` for Rookie and `EQ07` for
Varsity). Both yearly links already use the same **After payment** redirect. All-Pro has no yearly price yet.
The webhook knows the yearly amounts too (20000 and 30000 cents in `PLAN_BY_AMOUNT`). If you change a
yearly price, create a new link and update both places.

### 6. Customer portal (change or cancel)

1. Stripe dashboard > Settings > Billing > **Customer portal** > activate it, and allow switching between
   products and cancelling. It is set up to offer Rookie and Varsity, each monthly or yearly, with quantity
   changes off. All-Pro is left out until VR launches; add it back to the portal's products then.
2. Copy the portal **login link** and put it in `pricing-checkout.js` as `PORTAL_LINK`.

Players who already have a package see a "Manage subscription" button that leads there (with their account email filled
in) instead of starting a second subscription. Stripe emails the login link to the address that was used to pay, which
can be a parent's. Players whose package only comes from a team have nothing to manage and see no button.

### 7. Coach & Team quote requests (Firestore rule)

The "Request a quote" form saves each request in Firestore, in the `quoteRequests` collection. Add this block
inside `match /databases/{database}/documents { ... }` in Firebase console > Firestore > **Rules**, then Publish:

```
match /quoteRequests/{id} {
  // A signed-in user can send a request for their own account, with exactly these fields.
  allow create: if request.auth != null
    && request.resource.data.uid == request.auth.uid
    && request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'organization', 'quarterbacks', 'message', 'createdAt'])
    && request.resource.data.name is string && request.resource.data.name.size() > 0 && request.resource.data.name.size() <= 100
    && request.resource.data.email is string && request.resource.data.email.size() <= 200
    && request.resource.data.organization is string && request.resource.data.organization.size() > 0 && request.resource.data.organization.size() <= 150
    && request.resource.data.quarterbacks is int && request.resource.data.quarterbacks >= 1 && request.resource.data.quarterbacks <= 1000
    && request.resource.data.message is string && request.resource.data.message.size() <= 2000
    && request.resource.data.createdAt == request.time;
  // Nobody reads, changes or deletes requests from the site; you read them in the Firebase console.
  allow read, update, delete: if false;
}
```

To read requests: Firebase console > Firestore > Data > `quoteRequests`. Each has the coach's name, email,
organization, number of quarterbacks, message and the time it was sent.

To give a quoted group access: send them a Stripe payment link for the price you quote, on the All-Pro product.
The webhook only knows the three standard prices, so for a
custom price add its amount (in cents) to `PLAN_BY_AMOUNT` in `api/stripe-webhook.js`, mapped to `team`.

## Pausing packages

Packages can be paused: nothing is locked, checkout is off, and every signed-in user can use every
drill and feature, including AI playbook conversion. **Packages are currently paused.**

To pause or turn them back on, set these three switches the same way (`false` = paused, `true` = on):

| File | Switch |
|---|---|
| `plan-gate.js` | `PACKAGES_ON` |
| `pricing-checkout.js` | `PAYMENTS_ON` |
| `api/convert-play.js` | `PACKAGES_ON` |

Also deactivate (pause) or reactivate (turn on) the payment links (three monthly, two yearly) in the Stripe dashboard >
Payment links. While paused they are deactivated, so a saved checkout link cannot take a payment.
Existing subscriptions and the webhook are not affected.

## Keep in mind

- The webhook knows the package by its price: 2000, 3000 or 7500 cents ($20, $30, $75 monthly) and 20000 or 30000
  cents ($200, $300 yearly). If you change a price, change
  `PLAN_BY_AMOUNT` in `api/stripe-webhook.js` to match.
- After a change on the account, a page picks up the new package on its next sign-in refresh (within an hour), or
  right away after checkout.
- Testing on your own computer: on `localhost` only, set `localStorage.qbsense_test_plan` to `none`, `starter`,
  `pro` or `team` in the browser console to try each package without paying.

## All-Pro: not on sale until VR launches

All-Pro is shown as "Coming soon" and cannot be bought: its Choose button is disabled, the checkout
does not list it, and `pricing-checkout.js` refuses it (`comingSoon: true` on the `team` plan).
Keep its Stripe payment link deactivated as well. When VR training and the headset rental launch, remove
`comingSoon` from the `team` plan, add All-Pro to the packages in the checkout card, reactivate the All-Pro payment link, and add the refundable headset deposit ($250, $150 per vest; see the
rental rules in `terms.html#vr-rental`).

## 14-day refunds

The Terms promise new subscribers a full refund of their first payment within 14 days, for any reason
(this also covers the EU's 14-day right to cancel online purchases). When someone asks at
hello@qbsense.com:

1. Check the request comes from the email on their account and that their first payment was 14 days ago or less.
2. Stripe dashboard > Payments > that payment > **Refund** (full amount).
3. Stripe dashboard > Subscriptions > their subscription > **Cancel immediately**. The webhook then removes
   the package from their account.
4. Reply to confirm. Refunds usually reach the card in 5 to 10 days.

## Admin accounts (full access without paying)

Aeden's and Rron's accounts always have the All-Pro package, with no subscription, even when packages are
on. The list is `ADMIN_UIDS` in `plan-gate.js` (the pages) and in `api/convert-play.js` (AI conversion);
keep both the same. Each entry is a Firebase **User UID** (Firebase console > Authentication > Users),
not an email. To add or remove an admin, edit both lists and push. Admins see an "Admin account" note in
the checkout instead of a buy button or "Manage subscription".

## Team codes (Coach & Team)

A coach's group gets one **team code** (for example `K7QF-2MXD`) and a number of seats. Each player
creates their own account, then enters the code under **Coach & Team > Join your team** on the Pricing
page. The team's package goes on that player's own account, so they can train at home or anywhere, and
their results stay their own. The coach gets the package too, without using a seat.

**Steps after a coach requests a quote:**
1. Agree a price and send them a Stripe payment link for it (as before).
2. When they have paid, sign in as an admin (Aeden or Rron), open Pricing > Coach & Team > **Admin:
   teams**, and create the team: the coach's account email (they need an account first), a team name,
   the number of seats and the package (usually All-Pro).
3. Send the coach the code shown. Their page then shows the code, the seats used and their players.

**Managing teams:** the coach can remove a player (frees the seat). Admins can change the seats, and
**End team** when the coach stops paying: every player on it loses the team's package at once (a player's
own subscription, if they have one, stays). **Reopen** gives it back.

**How it works:** `api/team.js` does everything with the Firebase service account
(`FIREBASE_SERVICE_ACCOUNT`, already set for the Stripe webhook). Teams are stored in Firestore under
`teams/{code}`; the pages never read or write them directly. On each account, `ownPlan` is the player's
own subscription, `teamPlan` the team's, and `plan` (what the site reads) the better of the two, so
the Stripe webhook and team changes never undo each other.

**Firestore rule:** add this inside `match /databases/{database}/documents { ... }` so nobody can
read or change teams from a browser (the server is not affected by rules), then Publish:

```
match /teams/{code} {
  allow read, write: if false;
}
```
