# Staff product image uploads and live catalogue

## Goal

Allow signed-in pharmacy staff to add products and photos without editing site files. The product form supports one or more views of the same package (front, back, side, ingredients, or another view), product name, pack details such as strength/weight/volume, and the existing product category taxonomy. Existing products and image-first ordering remain intact.

## Workflow and safeguards

- Add a dedicated `admin-products.html` page, reached from a prominent **Add products** action in the signed-in feedback dashboard. Reuse the server-issued dashboard session; validate it before revealing the product workspace. Keep upload/review actions authenticated on the server. Never put the password, Drive credentials, or upload authorization in client code.
- Require product name and at least one image. Allow up to five images; label each image view so the public product card can show front/back/side/ingredients with an accessible carousel. Product details are optional, but the form prompts for confirmed strength, size, or pack count and does not invent them.
- Staff choose Cosmetics, Sundries, Diagnostics, or Medical Devices. The uploader offers an optional subcategory selector populated from the existing catalogue; if staff leave it at the default, the server uses the standard group for that category. Do not add medicines through this photo catalogue flow.
- **Recommend a category** submits to a private review queue. It is not publicly listed until staff assign an existing category and approve it. A clearly selected category publishes the entry directly after successful upload.
- Store product records in a `Products` worksheet in the existing bound Google Sheet and uploaded image files in a dedicated Google Drive folder created/remembered by Apps Script. The public site reads only approved/published records through a read-only Apps Script action; the private endpoint validates the dashboard session for upload and review actions.
- Validate category, names, details, image count, type and size server-side. Accept JPEG, PNG, or WebP only; apply a small per-image and request limit. Escape/render submitted text as text. Use a script lock to prevent duplicate or conflicting writes. Store stable file IDs and expose only viewer URLs; do not expose folder IDs or permit arbitrary file URLs.
- Merge live published records into both the homepage preview and standalone products page, retaining search, category/subcategory filters, checkout behavior, deterministic image-first ordering and the existing Markdown catalogue as the baseline. Render multiple views with labelled, keyboard-accessible previous/next controls; single-image items keep a simple image presentation.
- Configure clear success, pending review, expired session, size/type error, and retry states in the staff interface. Show upload previews and a pre-submit image list; do not lose form state on a transient request failure.

## Implementation sequence

1. Extend `integration/google-apps-script-feedback.gs` with authenticated product submit/review actions, Drive image storage, a Products sheet, and a public published-products read action.
2. Add the staff upload form and category-review queue to a dedicated responsive `admin-products.html` page, with an action linking to it from the signed-in `dashboard.html`.
3. Extend `app.js` and `products.js` to load, merge, sort, and display published uploads with labelled multi-image navigation.
4. Update `docs/feedback-dashboard-setup.md` with Drive/Sheet authorization and deployment steps, then document verification here.
5. Validate JavaScript syntax and manually review the changed data/DOM paths. Deploy the Apps Script project before publishing the static site.

## Implementation status

- The repository implementation now includes Apps Script product endpoints, a dedicated staff product page with category review, a dashboard entry link, and both live catalogue renderers. Local browser verification has covered responsive layout with mocked authenticated API responses; live backend verification is still pending.
- The identified Jopeem Apps Script project has been updated and its existing Web App deployment is now version 6. The static site was pushed as commit `0c725d6` and Vercel reported a ready production deployment; the new admin page and dashboard link were served by `jopeempharmacy.com`. A real signed-in upload test remains pending. The public product endpoint is active but currently contains no uploaded products.


## Implementation notes (2026-12-10)

- The initial uploader was placed in `dashboard.html`; the owner then requested a separate page. The current implementation links from the signed-in dashboard to `admin-products.html`, which loads `product-upload.js` and `product-upload.css` and checks the existing staff session before showing the workspace.
- Product upload supports name, optional label details, existing category/subcategory, one to five client-resized photos, and per-photo view labels. Known static product names are checked against their current category so staff can add images without creating a duplicate entry.
- integration/google-apps-script-feedback.gs stores uploaded images in a Drive folder and product rows in the bound Products sheet. Chosen categories publish immediately; recommended categories remain private until assigned from the dashboard queue. Published data is returned by a public read-only endpoint.
- Both the homepage and products page merge published records into the base Markdown catalog, retain current filter/search/cart behavior, and show multi-view photos with previous/next controls. Added details display alongside the product name.
- Syntax checks passed for app.js, products.js, product-upload.js, dashboard.js, and the Apps Script source. Responsive browser checks and read-only live endpoint checks are documented below; a signed-in upload remains untested.

## Rollout review (2026-12-11)

- The homepage and products page now render the local Markdown catalogue before requesting live uploads. A slow or unavailable Apps Script endpoint no longer delays the existing product list.
- The dashboard upload panel initializes when an existing staff session displays the dashboard, as well as after a fresh login.
- Confirmed the new uploader source is UTF-8; apparent garbled punctuation in one PowerShell output was a terminal decoding artifact, not file content.
- Site JavaScript and Apps Script syntax checks pass; `git diff --check` reports no whitespace errors. The dedicated `Chrome-Customer-Debug` CDP endpoint was initially unavailable and then started using the approved separate profile. Follow `C:\Solomon\Projects\AgentWorkflow\BROWSER_AUTOMATION.md` for further browser checks.
- The initial static site code was pushed and published. The Apps Script editor project and its matching deployment are identified below.
- Owner requested a standalone, mobile-friendly product page linked from the main admin dashboard (2026-12-11). The dashboard remains the sign-in entry point. The product page must show a clear sign-in link when the session is absent or expired, and the original feedback dashboard must keep its existing reports and controls.
- The dedicated Customer Chrome session was safely started with its separate profile and verified on CDP port 9222. Local mock-session screenshots are `plan/admin-products-1440.png`, `plan/admin-products-390.png`, `plan/admin-products-320.png`, and `plan/admin-dashboard-mobile.png`; the product page had no horizontal overflow at these widths, and the dashboard link was visible. These checks do not prove the live Google API works.
- A separate signed-out task tab showed the access gate, kept the product workspace hidden, and linked back to `dashboard.html`. This checks the page's visible gate; server-side upload authorization still needs live verification after deployment.
- The owner-opened Chrome tab revealed the exact **Jopeem Pharmacy** Apps Script editor project, and its `Code.gs` starts with the same feedback endpoint header as the repository source. The editor URL is `https://script.google.com/home/projects/12oQDU2lm07X8AG32C4AedQBpOD9kux-4guCrZVkK25Mq6J14sc3RNe2N/edit`. Do not record script properties or passwords in the repository. Confirm its existing Web App deployment URL before replacing or redeploying the script.
- The active Apps Script deployment is version 5 and its Web App URL exactly matches the endpoint embedded in `app.js`, `products.js`, `dashboard.js`, and `product-upload.js`. The deployment runs as the project owner and is accessible to anyone, which is required for public feedback and published product reads. Staff write actions still require the dashboard session token.
- The updated `integration/google-apps-script-feedback.gs` source was saved to that project's `Code.gs`. With the owner's action-time approval, its existing Web App deployment was updated from version 5 to **version 6** on 2026-12-11; the URL stayed the same. No Google authorization prompt appeared during deployment. Drive access may still require owner authorization on first upload.
- Read-only live check: `GET ?action=productsData` returned HTTP 200 with `success: true` and zero products. `GET ?action=reviewProducts` without a staff token returned HTTP 200 with `success: false` and `unauthorized: true`. A POST request to the review action timed out in PowerShell, so signed-in POST upload/review behavior is not yet verified. Do not claim the full staff upload journey is live until a signed-in test succeeds.
- Live browser check in the dedicated profile: the new admin page showed the signed-out gate at 1440px and 390px without horizontal overflow. The public products page still rendered 171 Cosmetics products. This check found a 40px mobile header overflow caused by the language switcher. Commit `af4ba2d` updated `products.css` to fit the brand, Gallery, Bag, and language controls; the next Vercel production deployment was ready, and a second live browser check showed no document overflow at 390px or 320px. Local screenshots of the corrected header are `plan/products-mobile-390.png` and `plan/products-mobile-320.png`.
- Running the editor's read-only `doGet` function after deployment completed without an authorization prompt. This does not prove Drive writes are authorized; the first real staff upload may still need the owner's Google authorization. Test with an actual pharmacy product and approved photo rather than creating a fake public listing.
