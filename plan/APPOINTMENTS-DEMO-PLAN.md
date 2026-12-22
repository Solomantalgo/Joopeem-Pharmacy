# Appointment showcase route

## Product intent

Build a shareable appointment request showcase at `/appointments` for client presentations. Keep it out of the main Jopeem site's navigation. The page must feel like an extension of Jopeem's real site and provide working interactions, while appointment submissions remain front-end only until a clinic backend is connected. Do not mention the showcase or simulation in the patient-facing booking flow.

## Design and navigation

- Reuse Jopeem's current top branch notice, brand, six-link navigation, language control, checkout control, and mobile menu. Match the source site's layout, styling, and labels. Make the navigation sticky.
- Keep the branch visibly identified as Nyanama Trading Centre. The branch status reflects Nyanama hours (7:00 AM to midnight, Africa/Kampala); provide the existing pharmacy phone link.
- Route nav items back to their matching Jopeem site sections, product page, and gallery. Do not add an appointment link to the main site.
- Use the approved polished Nyanama storefront photo in its natural aspect ratio inside a framed panel. Show the whole sign and entrance; do not use a tall cover crop. Keep the caption explicit that this is the Nyanama branch.
- Use the real Jopeem counter consultation photo for general check-ups. Generated skin, eye, and ENT images are illustrative service photos and must not imply the pictured people are Jopeem staff.
- Keep the appointment workspace focused on Request a visit, My appointments, and How it works. There is no need for profile, prescription, or notification tabs.
- On wide screens, keep the left appointment navigation and storefront panel sticky below the Jopeem header so the booking content scrolls between them. On phones, place the three appointment tabs in a fixed bottom navigation bar and leave content clearance for it.
- On phones, show the Nyanama storefront card at the top of the request flow, before the booking form. Keep the desktop side panel hidden there so the photo is not repeated below the form.
- Keep the footer in the page flow as a small branded signoff card with a link back to Jopeem. The fixed mobile tab bar should have its own clear space without stretching a dark footer block.

## Booking behavior

- Guide visitors through care selection, date and time, contact details, review, and confirmation with clear progress and validation.
- Provide selectable dates across the next three weeks. Exclude Sundays and the listed holiday closures. Do not show the 1:00 PM lunch break. Saturday appointments end at noon. Disable elapsed slots for today and visually distinguish available from unavailable times.
- Keep sample availability and requests in browser memory only; do not transmit names, phone numbers, notes, or appointment details. The confirmation is a presentation state, not a real booking.
- Keep patient-facing copy polished and direct. Avoid “demo,” “sample,” “preview,” “not sent,” or similar disclaimers in the booking flow and patient tabs.

## Responsive and accessibility requirements

- Support desktop, tablet, and narrow phone widths without horizontal page overflow.
- Keep the sticky Jopeem header usable at small widths, with navigation available through the mobile menu.
- Keep mobile appointment navigation at the bottom of the screen without covering form actions or footer content.
- Preserve visible focus styles, labelled controls, keyboard navigation, readable contrast, and reduced-motion support.

## Review checklist

- Check the local route at desktop and narrow mobile widths; confirm no horizontal overflow.
- Confirm the whole pharmacy storefront sign and entrance remain visible in the side panel and its mobile layout.
- Confirm the header matches Jopeem's current navigation and remains visible while scrolling.
- Walk through validation, available/unavailable dates and times, back/forward controls, the confirmation, and the My appointments tab.
- Confirm the main Jopeem site still has no appointment link.
