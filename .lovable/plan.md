# Balance increases, member alerts and withdrawal management

## 1. Adjust Balance in the admin member profile
The secure server-side balance adjustment already exists (it writes the wallet change, a transaction, an audit record and a member notification). What is missing is the control to use it.

- In Admin Panel > Users, open a member and show an "Adjust Balance" card.
- Fields: amount, direction (Increase / Reduce) and a required note/reason.
- A confirmation step shows the member name, current balance, amount and resulting balance before anything is applied.
- The change only happens on the server, never in the browser; the member list and profile refresh afterwards.
- Every adjustment keeps its permanent record: admin, member, previous balance, amount, new balance, date/time and note.

## 2. Email to the member after an increase
- Subject: "🎉 Nexora — Your Balance Has Been Increased".
- Body: congratulations wording with the amount added and the new balance, plus the date/time and the reference of the adjustment.
- Reductions keep the existing neutral "balance updated" wording.
- Only balance adjustments trigger this email — never sign-up or login.

## 3. Dashboard celebration popup
- After an increase, the next time that member opens the dashboard a centred animated popup appears:
  "🎉 Congratulations! Your balance has been increased by [amount] — your great work has been recognised. Keep it up! 💰"
- Money/celebration animation, shows the real amount, stays exactly 5 seconds, then closes itself.
- Seen state is stored in the database, so it never repeats and works across devices. Each new increase produces its own popup.

## 4. Admin withdrawals section
- The withdrawals list gains member name, member email, amount with currency, method, destination account/wallet details, reference, date/time and status.
- Filters: All, Pending, Under review, Approved, Rejected.
- "Review" opens a full detail panel with every field before the admin approves or rejects; rejection still requires a reason.
- Approval stays single-shot: a withdrawal already reviewed cannot be approved twice.

## 5. Security
- All actions run through admin-verified server functions; the browser never writes balances or statuses.
- Balances and approval states are read from the database only.
- Audit records are written for every adjustment and withdrawal decision.

## Technical notes
- Migration: add nullable `seen_at` to `balance_adjustments` (records already exist; no destructive change).
- New server functions in `src/lib/nexora.functions.ts`: `getUnseenBalanceIncrease` and `acknowledgeBalanceIncrease` (auth middleware, scoped to the caller's own id).
- `adminAdjustBalance` extended to pass `reference` and timestamp to the email template; `balance-updated.tsx` gains increase-specific subject/copy.
- `adminListWithdrawals` extended with profile name, registered email (auth admin lookup), currency and created_at.
- UI edits in `src/lib/nexora-admin.tsx` (AdminUsers adjust card, AdminWithdrawals detail panel) and `src/lib/nexora-app.tsx` (popup), with a celebration keyframe in `src/styles.css`.
