- [x] Build Nexora dark-blue public landing and authentication screens
- [x] Add responsive signed-in wallet shell, dashboard, earning, deposit, withdrawal, activity, profile, support, legal, and security surfaces
- [x] Add server-validated reward, deposit, and withdrawal actions
- [x] Add admin workspace routes and review/configuration surfaces
- [x] Verify public and admin routes in desktop/mobile browser preview
- [x] Add iPhone Safari installation guidance and Home Screen metadata
- [x] Harden real admin Web Push registration, testing, and payment deep links
- [x] Make payment approval atomic to prevent duplicate credits
## Withdrawal eligibility gate
- [ ] Restore approved-PIN plus confirmed-order access, exact lock message, backend enforcement, and automatic refresh; verify focused tests and signed-in flow.
- [x] Server-side check: withdrawals only when an approved Nexora code payment AND an approved car/order plan payment both exist.
- [x] Locked withdrawal screen: "Withdrawal Not Available Yet" + Go to Dashboard button.
- [x] Admin user view: code payment / order payment / withdrawal status labels.
## Car imagery
- [x] Replace all cars with American luxury vehicles (plans, pictures, dashboard showcase, live feed).
## Place an Order layout
- [x] Show every available package once in ascending price order with no category filters; verified all 10 prices from ₦15,000 to ₦165,000, single-column cards at 320/393px and desktop, and unchanged selection/payment amount; four sorting tests passed.
- [x] Match confirmed order Account Details to Buy PIN; verified identical account styling/details, selected-package amount, copy, receipt validation/preview and saved pending payment on mobile/desktop; removed temporary payment records.
- [x] Stack full-width packages with large images; display the four promotions as Basic, Premium, Pro and VIP without changing financial values; verified selection and confirmation/payment details on 320/393/430px phones and desktop.
- [x] Apply the uploaded navy/electric-blue reference to the card sequence, retaining actual prices and existing American luxury imagery rather than the reference's sample values and cars.
## Live chat redesign (black & blue)
- [x] Admin: two-panel inbox — conversation list (avatar, name, email, online dot, latest message, time, unread badge) sorted by most recent activity; search by registered email.
- [x] Admin: chat pane with member details header, day dividers, WhatsApp-style bubbles, delivered/seen receipts, tap-to-delete on own messages.
- [x] Attachments: private chat-files bucket (images/PDF up to 4MB), admin-only upload; member chat has no attach control and member uploads are blocked by storage policy. Thumbnails/file chips still show in member bubbles, cleanup on message delete.
- [x] Member: redesigned floating widget — online status, day dividers, bubbles, receipts, audio playback, new-message alerts. Text only; no image/file sending.
- [x] Admin Nigerian voice tools kept behind a mic toggle: choose voice, convert, preview, send.
- [x] Member-side browser test: signup → dashboard → chat → text + Ella intro → image attachment upload and display.
- [ ] Admin-side browser test (needs an approved admin sign-in in the preview).
## Dashboard wallet redesign
- [x] Improve mobile dashboard readability and individual card proportions; verified 320/393/430px phones and desktop, balance visibility, navigation and unchanged Buy PIN styling.
- [x] Tighten the dashboard to the reference image's compact proportions, header, wallet, quick actions, featured car and recent activity; preserve real data and existing actions.
- [x] Isolate Home Dashboard styling and verify original Add Funds layout and payment steps remain unchanged (phone/desktop navigation, Continue, and required-receipt checks).
## Buy PIN
- [x] Automatically generate unique formatted PINs on approval only; removed manual creation and verified real receipts, two-account uniqueness, repeated approvals, rejection, exact format, copy, reload/history and database safeguards; test records and temporary admin role removed.
- [x] Build reference-styled success confirmation; verified real admin approval automatically reveals the unique PIN, rejected/pending payments never show success, copy/receipt/history/reload and dashboard navigation work at 320/393px and desktop; test admin role removed.
- [x] Match the uploaded Buy PIN payment design, open account details directly, and verify copy, receipt replacement and pending submission without changing other pages.
- [x] Replace Add Funds wording and button icon without changing dashboard or payment-page proportions.
- [x] Add private PIN purchases, unique issuance after approval, receipts and purchase history; preserve wallet balances.
- [x] Add admin package price, PIN inventory, activation/usage and purchase review controls.
- [x] Verify member purchase and admin review, duplicate submission/approval prevention, rejection and private access on mobile/desktop.
- [x] Connect approved PINs to Nexora Code access; verified code-only withdrawal lock and approved-order withdrawal with one-time PIN use and a single debit after replay.
## Video tutorials
- [x] Raise video uploads to 500 MB in storage, validation, admin UI, and conversion; preserve MOV/MP4 support and verify the changes.
- [x] Accept iPhone MOV uploads; verified real H.264/HEVC MOV conversion, private upload, saved playback, and test-file cleanup in desktop Chromium. Physical iPhone testing is still required.
- [x] Add private video storage and admin-only tutorial management.
- [x] Add dashboard tutorial button and personalized tutorial page with video playback.
- [x] Verify member playback and admin upload/edit/visibility/order/delete flows, including member upload denial and test-data cleanup.

- [x] Verify Overview PIN receipt review and auto-updating counts, one-approved-PIN account limit, pending reuse, rejection retry and duplicate approval across browser sessions; eight rule tests passed.
- [x] Restore receipt-first admin payment cards for PIN and other payments; verified secure inline receipts/opening at 320/393px and desktop, rejection reason, approval, duplicate approval, automatic PIN delivery and history; 15 PIN rule tests passed and temporary test payments/admin role removed.
- [x] Reduce payment review spacing and receipt height while retaining all details and controls; signed-in receipt viewing and approval confirmation checked at 320px, 393px and desktop, with no overflow or runtime errors; 15 PIN safeguards passed.
- [ ] Audit payment/order credits and rewards, strengthen atomic submission and duplicate-review safety, refresh balances/history, and verify real approval/rejection without changing design.
- [x] Confirm Buy PIN retains its existing PIN-only, no-wallet-credit rule.
