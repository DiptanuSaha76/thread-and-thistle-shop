## Store architecture
- Admin operations use authenticated server functions with a database role check before every read or write; customer profiles expose only name and email to administrators.
- Admin password setup uses email-confirmed signup or recovery links; never embed credentials or grant access from client-side email matching.
- Keep the TanStack file-route shell in the root with the shared StoreProvider so cart and wishlist remain synchronized across pages.
- Keep catalogue, variant stock, currency formatting, and total calculations centralized in src/lib/store to avoid inconsistent commerce arithmetic.
- Persist browser state after hydration, validate restored data, and keep order/payment flows separate from production services.
- Reuse store product cards, pricing summaries, accessible Radix dialogs, and design-system buttons throughout the storefront to keep behaviour consistent.
- Define visual styling in the shared semantic CSS design system; route modules own unique page metadata and delegate screen content to focused store modules.
- Keep phone verification attached to the existing email account: the server sends an SMS code (OneAPI, src/lib/phone-verification) to the number saved on the signed-in customer's profile, stores only an HMAC of the code, and only public.phone_otp_verify may set profiles.phone_verified_at; never create a second phone-only account or silently confirm an email.
- Never accept the number to verify from the browser; keep pending verification state in the server-only phone_verification_challenges table, never in customer profiles, browser storage or URL parameters.
- Use Shiprocket for tracking only (admins enter the AWB as the order's tracking number); never call billable shipping endpoints, and never change order status from tracking or webhook data without an agreed status mapping.

## Storefront design system
- One idea runs through the shop: "the line". Every design number exists as a night tee and a day tee, and a straight edge with night on its left and day on its right separates them. Use that edge for new motion (pictures, pages, buttons and underlines are crossed by it) instead of adding other effects.
- Tokens and base styles live in src/styles/tokens.css; page styles are split by area in src/styles and imported by src/styles.css. Corners are square, text is sentence case, and one main button colour (--act) is used per light.
- Light presets (day, dusk, night, or following the visitor's clock) are set with data-light on <html> by src/lib/light.ts. Put data-light on any element to light only that part. Use the tokens (--ground, --raised, --ink, --soft, --line, --act...), never fixed colours, so every preset stays readable. --bone, --coal and --plaster are fixed and only for things that sit on photographs.
- Display type is Saira (condensed, var(--font-display)); body type is Familjen Grotesk. Both are self-hosted subsets: a character outside basic Latin needs a new subset, as was done for the rupee sign.
- components/store/line.tsx (LineStage) is the draggable night and day comparison. It works with mouse, touch and keyboard and moves only transforms. Keep --grip-y clear of prints and text.
- Scroll motion uses GSAP through useMotion in src/lib/motion.ts, which handles clean-up, reduced motion and re-measuring; crossIn reveals pictures. Route changes use the router's view transitions (src/styles/motion.css).
- Add to the bag through useBag().addAndShow so the bag drawer, its message and the thrown picture stay consistent.
- src/components/ui/image-viewer.tsx, throw-to-cart.ts and ui-interaction-motion.ts are adapted from Hairline UI (MIT); keep their licence headers.

## Catalogue
- The 24 tees are described in catalogue/tees.json with four pictures each in catalogue/pictures. `npm run catalogue:check` shows what would change, `npm run catalogue:upload` writes it to the Supabase project in .env, `npm run catalogue:undo` shows the old products again. Uploading twice is safe: it never lowers or refills stock and never overwrites a price or visibility changed in the admin panel.
- products.details holds one "Label: value" fact per line (Design, Light, Fabric, Weight, Fit, Finish, Print, Accent). src/lib/store/tees.ts reads them for pairs, filters and the product page; a product without them still works and is shown on its own.
- Pictures named back-lg, front-lg, art-lg and detail-lg (.webp) have a smaller "-sm" copy beside them and fill the shop's Print side, Front and Close-up views. Pictures added in the admin panel are used in their order.
