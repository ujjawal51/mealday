# Mealday UAE web launch gates (20 December 2026)

Scope: the guest mobile web experience for Dubai households. No native-store release, paid plan or delivery partnership is implied.

| Gate | What to verify before launch |
| --- | --- |
| First session | On a fresh Android Chrome and iPhone Safari, open the link from Instagram or Facebook, then build five Desi dinners for three people at AED 150. Record welcome arrival, usable setup, Build tap and first usable list separately. If the retailer fails, confirm the guest can choose a clearly labelled catalogue estimate rather than silently seeing a retailer price. Test a slow retailer, a retailer with no complete basket, and an invalid preference. Check a warm refresh too. |
| Grocery quantities | Swap a dinner, check one item as bought, reload, and compare identical outstanding rows on the list and the QualityFood review. Check price and coverage before handoff. Check that store copy excludes bought items before a retailer paste test. No order is necessary. |
| Budget | PR #66 merged with store-pack-aware planning. Verify the deployed build, and do not present the product subtotal as the delivered amount. An incomplete or unverified cart is not a complete quote. |
| Pantry | PR #67 is deployed. Recheck these flows on the combined build. Test two dinners sharing stock, removing one, and reusing the same grocery pack. For remaining parser cases, try natural input with “do roti bachi hain” and a quantity without commas. |
| Known recipe conflicts | Withhold the eight confirmed mismatches and their derived versions. Check public and bundled recipes, old guest plans and restored backups. Simulate retailer failure on a blocked legacy plan and confirm the labelled replacement keeps the pantry. Keep recipe filters separate from any allergy-safety promise; cross-contact is not verified. |
| Order path | After authorized QA of retailer handoff, distinguish selected quantities, stock, merchant fees and changes to an existing retailer basket. Checkout and delivery remain on the merchant. |
| Account and support | Verify Google sign-in in a regular browser, guest local state, and private feedback on the deployed build. Do not post test feedback to production without a plan for cleanup. |

Use [the live link](https://mealday.onrender.com/) only after checking the deployed revision. Keep payment, photo scans and additional grocers out of the launch pitch unless independently verified. If first-use, recipe or basket checks fail, fix those before increasing traffic.
