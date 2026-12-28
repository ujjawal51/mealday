# Mealday: MongoDB accounts and kitchen backup

Clerk has been removed from the runtime, dependencies, frontend and configuration. Mealday's Node backend handles email/password registration, login and logout. MongoDB stores accounts, hashed session identifiers and kitchen snapshots. No third-party authentication service is required for this flow.

## Run on your PC

1. Install Node.js 22+ and start MongoDB Community Server. Compass alone is not a database server.
2. Copy `.env.example` to `.env` if one does not already exist. Preserve existing MongoDB settings. Old CLERK_* variables are no longer used and may be removed locally.
3. Set `MONGODB_URI`, `MONGODB_DB` and `APP_ORIGIN` (default `http://localhost:3000`). Never paste a database password in chat or commit `.env`.
4. Run `npm ci`, then `npm start` and open the configured APP_ORIGIN.
5. Settings > Backup & sync > Cloud backup & login opens the email/password form. To register in development, select Create a new account. Passwords must contain 12–128 characters.
6. After signing in, choose Import guest kitchen to merge existing device data. Signing out restores the guest kitchen.

Development allows registration by default. In production set an HTTPS APP_ORIGIN and explicitly set ALLOW_REGISTRATION=true to permit registration. Otherwise only existing accounts may sign in. Use a reachable, authenticated MongoDB server with restricted network access. Do not expose an unauthenticated local database port publicly. The Dockerfile serves the backend and frontend on the same origin.

## Security and ownership

Passwords are salted and hashed with Node scrypt. Raw passwords and raw session secrets are not stored in MongoDB. Each sign-in rotates the current session; the random cookie is HttpOnly, SameSite=Strict, and Secure with a __Host- prefix in production. Sessions expire after seven days and have a MongoDB TTL index; queries also reject expired sessions before the TTL cleanup runs. Logout deletes the server session and expires its cookie.

The verified server session selects the kitchen owner. Client-supplied user IDs cannot select another user's backup. Write requests require the configured Origin, JSON and a session CSRF token. Login and registration are rate limited per direct connection IP. If deployed behind a reverse proxy, add shared gateway rate limiting; this server deliberately does not trust arbitrary forwarded IP headers.

Recipes are imported automatically into the `recipes` collection on backend startup. Images remain bundled with the app; MongoDB stores their paths. Account snapshots contain ratings, saved recipes, notes, cooking history, preferences, pantry, plans and grocery checkmarks. Each recipe record includes the recipe data, per-person ingredient quantities, ingredient catalogue metadata, steps, photo path, nutrition estimate/completeness and source attribution.

## Sync and migration

Guest import deduplicates saved meals and cooking events by ID. The account profile/current plan and account journal entries win duplicate conflicts. Autosave uses atomic revision checks; conflicting devices must choose a full local or remote snapshot. Offline account copies remain on their device for retry. No local storage keys or existing kitchens are deleted by the authentication change.

Accounts previously created through an external authentication provider are not automatically linked by email. To migrate any such data, authenticate its owner and explicitly export/import it. Never reassign a kitchen just because an email matches.

## Current hosting limits

The existing Sites URL serves a static frontend. It cannot execute this Node server or connect directly to MongoDB. It now displays a connection-required message instead of an external login widget. Login and cloud backup become available only when this project is served by the Node backend connected to MongoDB. Static publication alone does not activate cloud sync.

Google sign-in is not configured in this MongoDB-only version. It requires a separate Google OAuth implementation and Google Cloud OAuth credentials. Email verification, password reset/delivery, account deletion and production email deliverability are also pending; email/password registration does not claim a verified email identity. Existing external-service dashboard resources were not deleted.

## Validation

`npm test` exercises HTTP registration/login/logout, password hashing, session rotation/expiry, cookie security, account isolation, CSRF/Origin checks, rate limiting, revision conflicts, guest import and offline/account-switch recovery. Tests use an explicitly test-only in-memory store; production uses the official MongoDB driver with no memory fallback.

The real MongoDB integration test cannot run in this editing environment because starting mongod was rejected by an environment filesystem restriction. On your PC, set MONGODB_TEST_URI and run `node server/mongo.integration.mjs`; this creates a randomly named test database and does not delete it automatically.

## Import all recipes into MongoDB

Run `npm run recipes:import` from either the repository root or phone-preview. It reads the .env file in your current directory. For the already connected root app use MONGODB_DB=mealday. For the standalone phone app use its separate database as described in the root README. Backend startup in phone-preview also imports missing recipes automatically.

The importer reads 420 recipes: the 402 active recipes from the phone app plus 18 original repository recipes retained in server/legacy-recipes.mjs. It inserts missing IDs with upsert/$setOnInsert and a unique id index. Running it repeatedly does not duplicate or overwrite existing recipes. A partial import can be retried. Existing users, sessions, kitchen records and custom recipes are not changed. Existing duplicate recipe IDs stop the import for manual review; no records are deleted.

Photos are file paths, not image binary uploads. Nutrition remains ingredient-based estimates: incomplete recipes keep totals=null and list missing mappings. This import does not turn estimates into lab-verified nutrition, live supermarket prices or kitchen-tested recipes. The phone app continues using its bundled catalogue offline; importing does not make edits in MongoDB automatically update that offline catalogue.

To validate without a database: `node server/import-recipes.mjs --dry-run` from phone-preview. In Compass open your configured database > recipes and refresh after the real import succeeds. No local database connection from the editing workspace is claimed.

### Legacy recipe import

The extra 18 recipes retain their original IDs, quantities and instructions. Their original records omitted cuisine/meal types; the import assigns UAE mix and lunch/dinner defaults (breakfast for the two breakfast entries), with a classification note. No cultural origin or cooking verification is claimed. They have no matching dish photos yet, so photo.status=missing and a clearly marked placeholder path is stored. Nutrition is calculated only where mappings are complete. An existing 402-recipe database receives 18 inserts and finishes with 420 catalogue IDs; running again inserts zero. Existing records are preserved. These imported legacy recipes are available as database records; the offline phone catalogue remains the original 402 until a separate frontend catalogue update.

## Default UI and image serving

Root `npm start` now starts this server; it resolves dist relative to server/app.mjs, not the shell working directory. This prevents accidentally serving the original root dist and broken image paths. All 402 catalogue photos are served from phone-preview/dist/recipes. Browser image failures use the explicit unavailable-photo SVG. The 18 original imported recipes still have no matching photos.

The root app's original scrypt password hashes can be verified without changing their records. New passwords use the stronger current scrypt settings. Session records also include a hashed token field to remain compatible with the original unique token index. Raw session secrets are never stored. Original account snapshots are retained without silently converting their schema.

## Private feedback and support

In Settings, guests and signed-in users can send an app rating, feature request, or support message. Contact us accepts an optional email for a reply. The app shows a reference after MongoDB confirms the write.

In MongoDB Atlas Data Explorer, open the configured Mealday database and view `feedback_submissions`. Filter by `{ status: "new" }` and sort by `{ createdAt: -1 }`. Use the `_id` field to look up a reference. If a support message includes `replyEmail`, reply from your support mailbox. To clear a reviewed message from this view, change its `status` to `reviewed`.

### Dinner coverage release

On startup, the one-time `dinner-coverage-v1` migration adds 12 South Asian and six Turkish preview recipes to the authoritative MongoDB catalogue. It uses the current public catalogue's ingredient identities, never overwrites an existing recipe, and does not recreate removed recipes after the marker is written. It also removes the contradictory word “Breakfast” from 18 precisely identified multi-meal titles, including Bissara; their existing meal eligibility does not change. A migration failure is logged without taking the service offline. Check the public catalogue for 18 new `mealday-quick-` IDs when validating a release. The times are estimates and the new meals have no dish-specific photo or kitchen-test claim.

The grocery checkout comparison uses customer-entered totals locally and does not submit them or query a retailer. The production catalogue accepts gzip and content-addressed script downloads can be cached; this does not eliminate hosting spin-up.

## UAE delivery pricing

In Grocery list, pick a supermarket. Catalogue and branch prices work without address setup. Tap a price to enter a pack size and AED price. Personal prices are scoped to the shopper, emirate, retailer, price selection and ingredient for up to 24 hours. Old address labels never select a price or location. The price selector offers delivery zones only when the store supplies reviewed records. Choose **Catalogue or branch** to return to regular pricing.

- Delivery quotes use only the selected retailer zone. The existing reviewed price importer accepts an optional `channel` of `delivery` for `partner-feed` records only. Use unique retailer zone IDs in `locationId`, human-readable zone names in `locationName`, and a validity window of at most 15 minutes. Never reuse a branch ID as a zone ID. Existing observations without this field remain catalogue or store records. A provider must supply current, reviewed offers before users can choose that zone.
- For optional Carrefour UAE product lookup, set the server-only `QUICKCOMMERCE_API_KEY` in Render and redeploy. The default application limit is 20 total checks per UTC day across Carrefour, noon Minutes, talabat mart and Deliveroo HOP. Set `QUICKCOMMERCE_DAILY_LIMIT` to an integer to adjust the limit. Use 0 to disable lookups. Each explicit search uses one page. See [provider documentation](https://quickcommerceapi.com/docs).
- Signed-in shoppers can tap an ingredient price, choose **Find packs at delivery pin**, and enter coordinates or request device location. Only **Check prices at this pin** submits the coordinates. The provider receives the location, product query and platform. The server does not store coordinates. Avoid logging request bodies or outbound URLs. Select a specific product to apply its dated price for up to five minutes in the current tab. Selecting a product at a different pin starts a separate subtotal. Pin and zone selections last for this tab only.
- The grocery subtotal includes available priced lines only. Unpriced items and partial lists do not produce weekly savings. Fees, substitutions, minimum order and final checkout stay with the retailer. ReefAPI LuLu and AZ Labs catalogue results cannot replace an address quote.

Run `node --test server/delivery-prices.test.mjs` and `node server/delivery-prices.browser.mjs` from the phone-preview directory. These tests use synthetic responses and no provider credits.

## Quick delivery in the UAE

Open **Grocery list → Quick delivery** or select a delivery platform in **Shop or share**. The view includes outstanding groceries and extras. Switching platforms keeps the original supermarket and discards the temporary product choices. Opening a store or product never marks anything bought. The retailer handles checkout, fees and payment.

- The public status response from `GET /api/quick-delivery` reports enabled integrations, without calling a provider. Without credentials, store links and copying still work. noon Minutes also supports individual search links.
- Signed-in users can choose a location for this screen. **Check ETA** and **Find packs** send a single request to QuickCommerceAPI for the selected platform. The latter also sends the selected grocery name. These use the same server key and daily limit as Carrefour, plus a shared 8 requests per minute per account. Geolocation alone spends no credits. No default city centre, ZIP or saved address is used.
- A shopper chooses the product. Check labels and allergens before ordering. Pack suggestions require compatible units. The selected subtotal excludes other items and delivery fees. Lookups expire after five minutes. Avoid logging bodies and provider URLs.

### Optional Careem Quik connection

Careem works as a list and store link until the deployment has a [Careem-issued public client ID](https://builders.careem.com/request-access/). Register the exact callback `https://mealday.onrender.com/careem-callback.html` for production or the equivalent path on the configured APP_ORIGIN. Set `CAREEM_CLIENT_ID` on the server. QuickCommerceAPI keys cannot be used as Careem credentials.

The [Careem integration](https://builders.careem.com/docs/tools/groceries/) uses per-user OAuth with PKCE. Sign-in state and tokens are held in memory, scoped to the current Mealday session. Reconnect after a restart or after 30 minutes at most. Use a single instance or supply a shared secure session store before scaling this connection. The only tools called are `search_groceries_items` and, after explicit confirmation, `create_grocery_cart_with_quantities`. The app never requests payment or places an order. Check the Careem basket for partial availability or changed quantities before continuing, especially after a timeout.

Run `node --test server/quick-delivery.test.mjs` and `node server/quick-delivery.browser.mjs` with Playwright and Chromium installed. Tests use synthetic responses. Validate OAuth, product fields, stock handling and basket updates with a registered test account before enabling Careem for customers.
