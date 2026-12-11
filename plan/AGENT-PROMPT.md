# Agent prompt: continue Jopeem Pharmacy updates

Read `plan/PLAN.md` first; it is the current project source of truth.

## Completed product-photo work (2026-12-10)

The latest product upload has been reviewed and integrated. Do not repeat or undo this work:

- 30 new product records and 15 existing-product photo matches are documented in `plan/PLAN.md`.
- Forty-five selected images are archived in `plan/products/` and mapped in both `app.js` and `products.js`.
- Product records with verified photos sort ahead of unpictured records after existing filters/search.
- The source catalogue retains 528 non-medicine records (Cosmetics 171; Sundries 264; Diagnostics 49; Medical Devices 44). The later photo-only visibility decision below means only pictured records are publicly browsable. The 6,817 medicines remain a summary/enquiry flow.
- Thirteen supplied image files were zero bytes and left untouched; three medicine/medicine-like images were excluded from the public non-medicine catalog; one duplicate Contour Plus photo was omitted. Details are in the plan.

## Remaining follow-up

- If the owner provides valid replacements for the zero-byte files, inspect each package label, compare with the full catalog, update both image maps and counts, archive unchanged source copies, and record the result in `plan/PLAN.md`.
- The public Google Maps identity for Jopeem Pharmacy Nyanama remains unconfirmed. Do not change Nyanama map coordinates until an official Maps share URL or Place ID/CID and address are verified. Keep the Nalumunye map behavior intact.
- Faithful polish of eligible people-free pharmacy photos and visual desktop/mobile review are still pending; retain approved existing assets and avoid claiming browser verification if preview is unavailable.

For any future catalog update, add only a confident exact match or a clearly identified new product; preserve the source package identity, do not infer missing strengths/sizes, retain category filters and image-first ordering, and update the plan before finishing. Use `node --check app.js` and `node --check products.js` after site-data changes. Publish/push only when the user explicitly requests it for that task.

## Staff product upload work

For staff product uploads and live catalogue integration, read plan/PRODUCT-UPLOAD-PLAN.md first. Current repository implementation may require an external Apps Script authorization and new Web App deployment before uploads persist or reach the live catalogue.
The owner rejected Google Drive for uploaded photos. Treat the 2026-12-11 repository photo storage revision in that plan as the current specification. Photos must be saved under `assets/images/products/uploads/` via the staff-authenticated `api/upload-product-images.js` function; Apps Script may keep login, product metadata, and review but must not receive image bytes or use Drive. The local site and script changes are prepared but not published together yet. A fine-grained GitHub token with Contents read/write for only this repository must be placed in Vercel as `JOOPEEM_GITHUB_CONTENTS_TOKEN` before release. Then deploy the updated Apps Script source to its existing Web App URL and publish the site; verify a real signed-in one-photo and multi-photo upload. Never print or commit the token. The local `vercel` CLI is linked to `kisense-solomons-projects/joopeem-pharmacy`; production currently has no environment variables.
The owner also requested a photo-only public product catalogue. Keep all product names in source data, but render and count only products with image paths. Preserve search, category filters, and the ability for staff uploads to attach a photo to an existing hidden product. Production commit `1c5ff3b` is live; browser checks on `jopeempharmacy.com` in `plan/qa-photo-only.cjs` recorded 70 visible pictured products and zero results for a known unpictured name. Do not undo this filter when rolling out the uploader.
For website browser checks, follow `C:\Solomon\Projects\AgentWorkflow\BROWSER_AUTOMATION.md`: use the Chrome-Customer-Debug CDP session at `127.0.0.1:9222`, safely starting it when absent. If it remains unavailable, report browser verification as pending instead of using another profile. Verify the recorded Apps Script project and matching deployment before changing its code.
The staff uploader is now a dedicated `admin-products.html` page linked from the signed-in `dashboard.html`. Keep session verification, the category review queue, one-to-five photo uploads, and the existing feedback dashboard working. The exact Apps Script project and matching Web App deployment are recorded in `plan/PRODUCT-UPLOAD-PLAN.md`. The shared browser workflow now permits safely starting the dedicated profile when it is absent; use the owner-authorized regular browser only to inspect the already-open Apps Script project, not for client site testing.
