# Agent prompt: continue Jopeem Pharmacy updates

Read `plan/PLAN.md` first; it is the current project source of truth.

## Completed product-photo work (2026-12-10)

The latest product upload has been reviewed and integrated. Do not repeat or undo this work:

- 30 new product records and 15 existing-product photo matches are documented in `plan/PLAN.md`.
- Forty-five selected images are archived in `plan/products/` and mapped in both `app.js` and `products.js`.
- Product records with verified photos sort ahead of unpictured records after existing filters/search.
- The catalog totals 528 browsable items (Cosmetics 171; Sundries 264; Diagnostics 49; Medical Devices 44). The 6,817 medicines remain a summary/enquiry flow.
- Thirteen supplied image files were zero bytes and left untouched; three medicine/medicine-like images were excluded from the public non-medicine catalog; one duplicate Contour Plus photo was omitted. Details are in the plan.

## Remaining follow-up

- If the owner provides valid replacements for the zero-byte files, inspect each package label, compare with the full catalog, update both image maps and counts, archive unchanged source copies, and record the result in `plan/PLAN.md`.
- The public Google Maps identity for Jopeem Pharmacy Nyanama remains unconfirmed. Do not change Nyanama map coordinates until an official Maps share URL or Place ID/CID and address are verified. Keep the Nalumunye map behavior intact.
- Faithful polish of eligible people-free pharmacy photos and visual desktop/mobile review are still pending; retain approved existing assets and avoid claiming browser verification if preview is unavailable.

For any future catalog update, add only a confident exact match or a clearly identified new product; preserve the source package identity, do not infer missing strengths/sizes, retain category filters and image-first ordering, and update the plan before finishing. Use `node --check app.js` and `node --check products.js` after site-data changes. Publish/push only when the user explicitly requests it for that task.
