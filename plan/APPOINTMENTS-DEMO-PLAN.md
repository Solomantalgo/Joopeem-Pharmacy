# Appointment request demo

## Purpose

Create a shareable demonstration of a clinic appointment request experience at `/appointments`. It is a portfolio example for a prospect, not a Jopeem Pharmacy service. Keep it separate from Jopeem navigation, product pages, and customer flows. Provide a link back to the Jopeem home page.

## Experience

Current chosen visual direction: photo-led option 3, with Jopeem's actual navigation structure and the polished Nyanama exterior as the large side image. Use the real Jopeem counter consultation photo for the general option. The skin, eye and ENT card photos are generated concept assets in `appointments/assets/`; do not imply those people work at Jopeem.

The demo workspace has three functional tabs: Request a visit, My appointments, and How it works. Omit prescriptions, profile and notifications because this demonstration has no accounts or backend. My appointments shows requests completed during the current page session only and clearly marks them as unsent.

Availability is simulated. Show selectable open dates over the next three weeks; omit Sundays and the sample January 1/December 25 closures. Show available and unavailable times, exclude the 13:00 lunch hour, limit Saturday to 09:00–12:00, and block elapsed times today. Selection is a preference, not a reservation. All dates, slots and closures are sample data rather than Jopeem's real schedule.

- Present the page as a **demo** by Solomantalgo Web Design, with neutral clinic branding that does not claim to be the prospect's live booking system. The header includes Jopeem's real logo and a compact Jopeem navigation for routing back to the main site and its existing sections.
- Guide visitors through service, preferred date and time, contact details, review, and confirmation.
- Include check-up, skin, eye, ENT, and other consultation options, reflecting the services mentioned in the prospect conversation without using their name or logo.
- Use a responsive, polished interface with clear progress, labels, validation, keyboard access, and a concise mobile layout. Prefer the real Jopeem logo and custom inline SVGs over decorative unicode glyphs; use a restrained green palette and card treatment consistent with the main site.
- Make the request interactive entirely in the browser. Do not transmit or store names, phone numbers, or appointment details. The success state must say clearly that the request was simulated and nothing was sent.
- Allow the visitor to start again. Route back to the Jopeem site through the Jopeem navigation; avoid a separate competing return-to-site button.

## Technical approach

- Add `appointments/index.html` plus local CSS and JS. Vercel serves the directory at `/appointments`.
- Keep all demo assets self-contained. Do not add an appointments link to the main site.
- Use client-side required field and future-date validation; avoid server APIs and third-party form services.

## Review points

- Confirm `/appointments` resolves on the deployed site.
- Confirm the form can move forward and back, catches missing details, and ends in an explicitly simulated confirmation.
- Check desktop and mobile layouts and ensure no unintended link appears on Jopeem pages.
