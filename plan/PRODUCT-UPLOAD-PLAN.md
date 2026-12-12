# Staff product image uploads and live catalogue

> Current architecture (2026-12-11): uploaded photos belong in the site's repository under `assets/images/products/uploads/`. Apps Script keeps staff sessions, product metadata, and the private category queue only. The earlier Drive design and deployment notes below are historical and superseded by the revision at the end of this document.

## Goal

Allow signed-in pharmacy staff to add products and photos without editing site files. The product form supports one or more views of the same package (front, back, side, ingredients, or another view), product name, pack details such as strength/weight/volume, and the existing product category taxonomy. Existing products and image-first ordering remain intact.

## Workflow and safeguards

- Add a dedicated `admin-products.html` page, reached from a prominent **Add products** action in the signed-in feedback dashboard. Reuse the server-issued dashboard session; validate it before revealing the product workspace. Keep upload/review actions authenticated on the server. Never put the password, Drive credentials, or upload authorization in client code.
- Require product name and at least one image. Allow up to five images; label each image view so the public product card can show front/back/side/ingredients with an accessible carousel. Product details are optional, but the form prompts for confirmed strength, size, or pack count and does not invent them.
- Staff choose Cosmetics, Sundries, Diagnostics, or Medical Devices. The uploader offers an optional subcategory selector populated from the existing catalogue; if staff leave it at the default, the server uses the standard group for that category. Do not add medicines through this photo catalogue flow.
- **Recommend a category** submits to a private review queue. It is not publicly listed until staff assign an existing category and approve it. A clearly selected category publishes the entry directly after successful upload.
- Store product records in a `Products` worksheet in the existing bound Google Sheet. Store photo files in the site repository under `assets/images/products/uploads/`, committed through a staff-authenticated Vercel function. The public site reads only approved/published records through a read-only Apps Script action.
- Validate category, names, details, image count, type and size server-side. Accept JPEG, PNG, or WebP as browser input and convert to JPEG before the site upload. The Vercel function validates the staff token and image bytes, then commits files to the repo with an environment-only scoped GitHub credential. Apps Script accepts only the generated same-site paths. Escape/render submitted text as text. Use a script lock to prevent conflicting product records.
- Merge live published records into both the homepage preview and standalone products page, retaining search, category/subcategory filters, checkout behavior, deterministic image-first ordering and the existing Markdown catalogue as the baseline. Render multiple views with labelled, keyboard-accessible previous/next controls; single-image items keep a simple image presentation.
- Configure clear success, pending review, expired session, size/type error, and retry states in the staff interface. Show upload previews and a pre-submit image list; do not lose form state on a transient request failure.

## Implementation sequence

1. Extend `integration/google-apps-script-feedback.gs` with authenticated product submit/review actions, a Products sheet, and a public published-products read action. Accept site image paths only; remove Drive storage.
2. Add the staff upload form and category-review queue to a dedicated responsive `admin-products.html` page, with an action linking to it from the signed-in `dashboard.html`.
3. Extend `app.js` and `products.js` to load, merge, sort, and display published uploads with labelled multi-image navigation.
4. Add a staff-authenticated Vercel upload function that commits image assets to the site repository, with a scoped GitHub token stored only in Vercel.
5. Update `docs/feedback-dashboard-setup.md`, validate JavaScript, inspect desktop/mobile layouts, then deploy Apps Script and site only after both endpoints and the credential are ready.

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

## Repository photo storage revision (2026-12-11)

- Owner clarified that staff-uploaded product photos should live with the site's image assets, with no Google Drive use. Apps Script remains useful for the already deployed staff login, private review queue, and product metadata in the bound Sheet. It should never receive photo bytes.
- Local changes: `api/upload-product-images.js` verifies the staff session against Apps Script, checks one to five prepared JPEG photos, and creates a single Git commit under `assets/images/products/uploads/`. The secret `JOOPEEM_GITHUB_CONTENTS_TOKEN` is read only on the server. `product-upload.js` prepares photos and posts them to this function, then sends the returned same-site paths to `addProduct`. If metadata saving fails, its image receipt is retained for retry. Apps Script source now accepts only those paths and contains no Drive calls.
- The private upload page uses the existing real Nyanama cosmetics shelf photograph in a compact hero and gives the photo picker a clear visual target. The photograph is displayed without changing the original file.
- Still required before release: configure a fine-grained GitHub token for only `Solomantalgo/Joopeem-Pharmacy` with Contents read/write in the Vercel project's production environment; deploy the updated Apps Script source to the existing Web App URL; then publish the site. The local `vercel` CLI has now been linked to `kisense-solomons-projects/joopeem-pharmacy`; `vercel env ls production` reported no environment variables, so the required token is not yet configured. Do not publish the new frontend independently of the updated Apps Script and server function; that would break uploads.
- `node plan/qa-upload-api.mjs` passed the no-credential, valid commit, and invalid-image checks with mocked upstream APIs. Apps Script source parses, and `product-upload.js` / upload API pass `node --check`. Local browser screenshots at 1440, 390, and 320 pixels show the new shelf image and photo picker without horizontal overflow. They use a mocked staff session, not a live backend upload.
- Verify with a real approved product photo: staff login, one-photo and multi-photo save, image URL returning HTTP 200 after deployment, category recommendation visibility, existing-product update, and mobile layout. Do not claim a successful live upload until this check is complete.

## Photo-only public catalogue (2026-12-11)

The owner requested that unpictured products remain in the source code but not appear publicly. Both catalogue renderers filter records lacking an image path before cards, search results, and result counts; empty subcategory choices are removed. The source Markdown and verified image maps remain intact. The photo-only display change is live as commit `1c5ff3b`. Browser checks on the live site showed 70 image-backed products across the four browsable categories; a known unpictured name returned zero results. Staff can still select an existing unpictured name in the uploader, and after its photo and metadata are published it can reappear on the site. Do not remove the underlying product name or classify an arbitrary stock image as its package photo.

## Viewport card upload flow (2026-12-11)

- The owner deployed the updated Apps Script and requested an upload page with no page scrolling on desktop or mobile. The signed-in page now uses a viewport-sized workspace and a centered card. The former long form is four Back/Next views: package details, category, photos, and final review/upload. A short card-turn transition conveys the change of view; reduced-motion preference disables it.
- Staff can switch to the category review queue using a separate top control. Queue records appear one at a time with Previous/Next controls. Up to five selected photo previews also page one at a time; each keeps its own view label.
- The signed-out access gate is centered within the mobile viewport and retains a direct sign-in link. No backend or product data behavior was changed by this interface work. Live upload with a real staff session and approved product remains to be checked.
- Local dedicated Chrome checks with mocked Apps Script responses passed at 1440×900, 390×844, 375×667, 320×640, and 320×568. The document width and height matched the viewport on all four form views. Five selected photo views, photo paging, and a two-record review queue also fit at those sizes. The signed-out gate also fit 320×568. The test is `plan/qa-upload-viewport.cjs`. It does not prove the real image upload endpoint or Apps Script write path.

## Mobile photo decode feedback (2026-12-12)

- The owner reported a `.jpg` file rejected as unreadable only at final submit. Photo files are now prepared immediately after selection, and the staff member sees a filename-specific error on the photo step before entering product details. The Continue action requires photo preparation to finish successfully. Upload still prepares all selected files together and supports up to five views.
- This surfaces genuinely mislabeled or unsupported phone image formats early. The conversion path supports browser-decodable JPG, PNG, and WebP; a HEIC file renamed with a `.jpg` suffix still requires conversion by the phone or a supported image codec.

## Upload flow visual refinement (2026-12-12)

- Owner requested a deliberate, branded product photo step with an **Add another photo** action for successive image selection and custom category dropdowns matching the main site's green treatment.
- The photo picker now appends newly selected files to the current set up to five, prepares the combined selection, and keeps the per-image view labels and paging. Category and subcategory use keyboard accessible custom listboxes synchronized with the underlying form values.
- Restyled the upload card, photo picker and selection controls with the catalogue palette. Production deployment and real staff upload verification are pending.

## Upload regression correction (2026-12-12)

- The Add another photo button was accidentally discarded when the form was rebuilt into four stages. Upload initialization then stopped while attaching its click listener, leaving the file input change handler unbound. This caused the missing preview and blocked Next action reported by the owner.
- Keep the add button inside the photo stage after its preview, and show preparation/validation messages on that stage. When photos are selected, hide the initial picker and its redundant label so the preview, photo paging, add button, and Next action fit the card.
- On narrow screens, keep the admin brand, Products indicator, and Log out button aligned in a single header row. The targeted browser regression check in `plan/qa-upload-regression.cjs` confirms first preview, Next, adding a second photo, photo controls, and no header overflow at 320px, 390px, and 1280px using a mocked staff session. It does not submit a product or prove the live upload endpoint.

## Staff workspace and photo removal (2026-12-12)

- The signed-in dashboard is a general staff workspace. Its first screen links to Add a product, Review categories, and Manage photos. Customer feedback and branch insights remain below these tasks. The sign-in screen describes all three duties.
- `admin-media.html` provides a searchable, mobile-friendly view of staff-uploaded product photos. Each view has its own Remove photo action and an explicit confirmation. The page requires the existing staff session. It does not expose the original, manually mapped catalogue files for removal.
- Apps Script has a private `manageProducts` action and a private `removeProductImage` action. Both validate the staff token. Removal checks the product ID and exact uploaded photo path while holding a sheet lock; deleting the last photo marks the uploaded product row `hidden` so it drops from public `productsData`. Hidden rows no longer block uploading that product again.
- `/api/remove-product-image` validates the input, calls Apps Script to remove the photo from product metadata, then deletes that specific uploaded file from the GitHub repository. If repository cleanup fails, the photo stays removed from the public catalogue and the staff page reports that cleanup needs follow-up. The Git history still retains prior commits. Original catalogue images can still appear for previously mapped products.
- The Apps Script editor was updated and its existing Web App deployment moved from version 7 to version 9 on 2026-12-12 with the same URL. Version 9 includes the hidden-row reupload fix.
- `plan/qa-admin-workspace.cjs` passed dashboard links and photo-library layout at 320px, 390px and 1280px with mocked staff data. `plan/qa-remove-api.mjs` passed the authorized metadata-then-file sequence and rejected a non-upload path. No real product photo was deleted during testing.

## Staff page loading and review polish (2026-12-12)

- Product and photo management pages now use a plain, consistent sign-in check message. When no saved session exists, the page clearly asks staff to sign in; failed checks explain the next step. The confusing "Opening the product workspace" wording has been removed.
- Category recommendation cards now have distinct bordered surfaces, larger product thumbnails, and a styled empty state. The empty message means there are currently no products waiting for staff category assignment; it is not an error.
- Photo library cards and image controls have more spacing, stronger grouping, and clearer hover feedback while retaining the responsive two-column desktop and one-column mobile layout.
