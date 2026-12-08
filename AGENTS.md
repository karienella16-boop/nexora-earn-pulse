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
- PIN purchases use `pin_packages`, `pin_purchases`, and `purchase_pins`; service-only transactions issue one private PIN after approval, count it as Nexora Code payment (never as an order), and atomically consume it with a withdrawal/debit; purchases never credit wallets and legacy records remain intact.
- Reuse the Buy PIN payment-details component and `.buy-pin-page` scoped theme for confirmed car-order payments with an order-specific name/terms variant; keep submission handlers separate so presentation never mixes PIN and order transactions.
- Plan-image reads require an active authenticated member and an active plan referencing the exact object, or a server-checked admin role; anonymous and unlinked-image access must stay denied while member signed-image playback remains available.
- Keep promotion tier labels in the browser-safe presentation helper and sort all available packages together by ascending price in a single list without category filters or duplicate collections; pass original records to checkout so presentation never changes financial values or identifiers.
- PIN confirmation reads the selected purchase from authenticated history and requires an approved, reviewed purchase plus its assigned PIN; URL parameters only select records and never grant access or change status.
