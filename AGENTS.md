<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Store tutorial metadata in `video_tutorials` and MP4/thumbnail files in private `tutorial-media` storage; authenticated storage policies and server-validated admin mutations keep unpublished content private.
- Keep member tutorials under the client-only authenticated layout and reuse the existing member/admin shells; signed playback URLs refresh independently of the automatically refreshed tutorial list.
- Convert MOV tutorial uploads in a lazily loaded single-thread browser worker to H.264/AAC MP4 before private storage; this supports iPhone codecs without native server binaries and keeps existing playback paths compatible.
- Tutorial files upload via resumable TUS (6 MB chunks, stable per-file paths, upsert) and MOVs over 150 MB skip in-browser conversion; single-request uploads and large wasm conversions failed or crashed phones on big videos.
- Earn marketplace metadata (brand, collection, duration, Featured/New/Premium labels, uploaded photo path) lives on `car_plans`; categories in `plan_collections`; uploaded plan photos sit in private `plan-images` storage and are shown via signed URLs because public buckets are blocked.
- Plan reviews (`plan_reviews`) are inserted only by a server function that checks the member's own approved car-plan payment, one per payment; admins hide text but `plan_review_stats` still counts every rating so moderation never changes genuine scores.
- Scope dashboard selectors beneath `.home-dashboard` and use a separate `.dashboard-main` container; shared `.shell` and payment-page controls must not inherit dashboard sizing.
- PIN purchases use `pin_packages`, `pin_purchases`, and `purchase_pins`; service-only approval transactions generate codes with cryptographic rejection sampling and retry unique-code collisions under a purchase row lock, never drawing from manual inventory; immutable member/payment binding and unique indexes prevent reassignment or duplicate issuance. Purchases count as Nexora Code (never an order), credit their amount to the wallet once on approval (trigger keyed by a per-purchase ledger reference), and legacy records remain intact; withdrawal atomically consumes the PIN with its debit.
- Reuse the Buy PIN payment-details component and `.buy-pin-page` scoped theme for confirmed car-order payments with an order-specific name/terms variant; keep submission handlers separate so presentation never mixes PIN and order transactions.
- Plan-image reads require an active authenticated member and an active plan referencing the exact object, or a server-checked admin role; anonymous and unlinked-image access must stay denied while member signed-image playback remains available.
- Keep promotion tier labels in the browser-safe presentation helper and sort all available packages together by ascending price in a single list without category filters or duplicate collections; pass original records to checkout so presentation never changes financial values or identifiers.
- PIN confirmation reads the selected purchase from authenticated history and requires an approved, reviewed purchase plus its assigned PIN; URL parameters only select records and never grant access or change status.

- Serialize PIN purchase creation and approval per member in the database; Buy PIN prioritizes approved then pending history; the admin Dashboard has no review popup and its Pending payments card opens the Payments page.
- Share authenticated receipt previews between PIN and other admin payment cards; resolve each exact receipt path independently so presentation never mixes members or changes review handlers.
- Admin keeps its first look: original menu, Dashboard grid and payment cards (thumbnail receipt, `p-4`, `text-sm`); PIN purchases render as the same cards inside the one Payments list under its single status filter, because the owner rejected admin redesigns.
- Submit order payments and receipts atomically with server-checked package snapshots; approval and balance adjustments use database transactions and wallet locks, with one completed ledger component per payment and idempotent repeated review.
- Refresh member financial records and admin balance lists from the database on an interval and focus without remounting payment forms, so cross-device reviews cannot leave stale balances.
- Require approved code/PIN payment and approved promotion-order payment in shared withdrawal eligibility and the atomic PIN withdrawal function; check before debiting or consuming a PIN so direct requests cannot bypass the page lock.
- Start browser-wide guards by calling an exported function from `__root.tsx`, never by a bare side-effect import; `sideEffects: false` drops such imports from the published build while the preview keeps them.
