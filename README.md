# Nexora Wallet & Rewards

BUILD NEXORA EARNINGS

Create a complete responsive web application called Nexora Earnings.

This is a payment/rewards wallet application, not a mining application.

Use a premium combination of black and blue throughout the website.

⸻

1. COLOR & VISUAL DESIGN

Use this color system:

Primary background:

#050B14

Secondary background:

#0B1220

Card background:

#101A2B

Primary blue:

#2563EB

Bright blue:

#3B82F6

Blue glow:

#60A5FA

White:

#FFFFFF

Secondary text:

#94A3B8

Border:

#1E293B

Success:

#22C55E

Warning:

#F59E0B

Error:

#EF4444

Use black/dark navy backgrounds with blue gradients for important buttons and cards.

Use subtle blue glows around primary actions.

The interface should look like a modern premium fintech application.

Do NOT make the entire website bright blue. Keep the background predominantly black/dark navy and use blue for highlights, buttons, icons and active navigation.

⸻

2. WEBSITE STRUCTURE

Create these pages:

/

/register

/login

/verify-email

/dashboard

/wallet

/deposit

/earn

/withdraw

/transactions

/notifications

/profile

/security

/support

/terms

/privacy

Admin:

/admin/login

/admin/dashboard

/admin/users

/admin/deposits

/admin/withdrawals

/admin/transactions

/admin/rewards

/admin/payment-methods

/admin/nexora-code

/admin/settings/withdrawals

/admin/support

/admin/audit-logs

⸻

3. LANDING PAGE

Create a modern homepage for Nexora Earnings.

Header:

Nexora Earnings logo

Navigation:

Home

How It Works

Features

FAQ

Sign In

Get Started

Hero:

Manage Your Money. Earn Eligible Rewards.

Supporting text:

“Manage your wallet, eligible rewards, deposits and withdrawals from one simple dashboard.”

Buttons:

Get Started

Sign In

Use an attractive blue/black wallet illustration.

⸻

4. REGISTRATION PAGE

URL:

/register

Title:

Create Your Nexora Earnings Account

Form:

Phone Number

Country-code selector + phone number.

Email Address

Email input.

Password

Password input with show/hide icon.

Confirm Password

Confirm password input.

Country

Country dropdown.

Checkbox:

“I agree to the Terms & Conditions and Privacy Policy.”

Button:

Create Account

After successful registration:

Redirect to:

/verify-email

⸻

5. EMAIL VERIFICATION

Display:

Verify Your Email

“We’ve sent a verification code to your email address.”

Input:

Enter verification code

Buttons:

Verify Email

Resend Code

After successful verification:

Redirect to:

/dashboard

⸻

6. LOGIN PAGE

URL:

/login

Title:

Welcome Back

Fields:

Email OR Phone Number

Password

Button:

Sign In

Links:

Forgot Password?

Create Account

After successful login:

Redirect to:

/dashboard

⸻

7. DASHBOARD

URL:

/dashboard

Recreate the overall layout shown in the supplied reference image, but use Nexora Earnings branding and the black/blue color system.

TOP BAR

Left:

Profile/community icon

Support/headset icon

Right:

Circular user avatar

User initial inside avatar.

Example:

A

The user’s actual initial must come from their account.

⸻

8. WELCOME CARD

Large rounded card.

Dark blue/black gradient.

Display:

👑 Premium Member

Welcome back, [First Name]!

Use a blue glowing decorative icon on the right.

⸻

9. BALANCE CARD

Large dark card.

Title:

Total Balance

Currency:

₦

Eye icon:

Show/hide balance.

Initial balance:

₦3,000.00

Below:

Three Thousand Naira

Display:

Available Balance

Pending Balance

Buttons:

Add Funds

Withdraw

Earn Now

History

⸻

10. EARN NOW BUTTON

Large full-width blue gradient button:

Earn Now →

Click:

/earn

Use a subtle blue glow and animation.

⸻

11. DISCOVER NEW INCOME CARD

Create a dark card with a blue/purple accent icon.

Title:

Discover New Income

Description:

Complete eligible activities and promotional rewards may be available to you.

Button:

Start Earning →

Click:

/earn

Do not promise guaranteed income.

⸻

12. EARNINGS OVERVIEW

Heading:

Earnings Overview

Create four horizontally scrollable cards on mobile.

Card 1

Total Earnings

Dynamic value.

Card 2

This Month

Dynamic value.

Card 3

Today

Dynamic value.

Card 4

Withdrawable

Dynamic eligible balance.

Use blue icons and dark cards.

⸻

13. RECENT TRANSACTIONS

Heading:

Recent Transactions

Right:

See All

Click:

/transactions

Example transaction:

Welcome Credit

Promotional credit

+₦3,000.00

Completed

Another:

Daily Reward

Promotional reward

+₦0.00

Today

All transactions must come from the database.

⸻

14. BOTTOM NAVIGATION

Create a fixed mobile navigation bar.

Five items:

Home

Route:

/dashboard

Wallet

Route:

/wallet

Earn

Route:

/earn

Make Earn the larger center button.

Activity

Route:

/transactions

Profile

Route:

/profile

Use blue glow for the active item.

⸻

15. EARN PAGE

URL:

/earn

Title:

Earn Now

Create a promotional spinning-wheel game.

Possible displayed reward values:

₦250

₦5,000

₦10,000

₦15,000

₦20,000

₦40,000

₦80,000

₦120,000

₦250,000

Display the rules clearly before the user plays.

Large circular wheel.

Button:

SPIN NOW

Add:

* Sparkles

* Shining particles

* Confetti

* Blue glow

* Smooth wheel animation

The result must be selected securely by the backend.

⸻

16. SPIN RESULT

When the wheel stops:

Display:

✨ ✨ ✨

CONGRATULATIONS!

Then show exactly the selected amount.

Example:

You received ₦10,000.00

The result amount must match the backend reward transaction.

Button:

Continue

After the user accepts the reward:

Create a reward transaction.

Example:

Type:

Promotional Reward

Amount:

+₦10,000.00

Status:

Completed

Reference:

Unique automatically generated reference.

Update the wallet through secure backend logic.

Prevent the same spin from being credited twice if the user refreshes the page.

⸻

17. ADD FUNDS

URL:

/deposit

Title:

Add Funds

Enter amount:

₦0.00

Display:

Minimum deposit

Maximum deposit

Applicable fee

Total

Button:

Continue

⸻

18. PAYMENT METHOD

Show payment methods configured by the administrator.

For example:

Bank Transfer

Card

Other Supported Payment Method

Only display active payment methods.

⸻

19. BANK TRANSFER

If Bank Transfer is selected, display the account configured by the administrator:

Bank Name

Account Name

Account Number

Amount

Payment Reference

Button:

I’ve Made the Payment

The account details must come from the database/admin settings.

Do not hard-code them into the frontend.

⸻

20. PAYMENT RECEIPT

Allow the user to upload:

JPG

PNG

PDF

Fields:

Amount

Payment reference

Payment date

Receipt

Button:

Submit Deposit

After submission:

Payment Verification Pending

The wallet must NOT automatically increase simply because the user uploaded a receipt.

⸻

21. ADMIN DEPOSIT VERIFICATION

Admin opens:

/admin/deposits

Display:

User

Amount

Payment method

Reference

Receipt

Date

Status

Buttons:

Review

Confirm

Reject

Only after legitimate payment verification should the deposit be credited.

When confirmed:

Deposit status:

Completed

Wallet updated.

Create transaction record.

Send notification.

⸻

22. WITHDRAWAL THRESHOLD

Default minimum withdrawal threshold:

₦100,000.00

This must be clearly disclosed to users.

The withdrawal button remains visible even below the threshold.

When eligible balance is below ₦100,000:

Display:

Withdrawal Unavailable

Minimum withdrawal balance

₦100,000.00

Your current eligible balance

₦3,000.00

Remaining amount

₦97,000.00

Progress:

₦3,000 / ₦100,000

Progress bar showing approximately 3%.

Message:

Continue completing eligible activities to reach the minimum withdrawal threshold.

Do NOT deduct any amount because the threshold has not been reached.

⸻

23. WITHDRAWAL AVAILABLE

When eligible balance reaches:

₦20,000 or above

Display:

Withdrawal Available ✓

Button:

Withdraw Now

The backend must independently enforce this rule.

Do not rely only on disabling a frontend button.

⸻

24. WITHDRAWAL PAGE

URL:

/withdraw

Display:

Withdraw Funds

Available balance:

Dynamic amount.

Amount field:

₦0.00

Withdrawal method:

Bank Account

Fields:

Bank

Account Name

Account Number

Button:

Continue

⸻

25. WITHDRAWAL REVIEW

Display:

Review Withdrawal

Amount:

₦100,000.00

Fee:

Configured applicable fee.

You receive:

Calculated amount.

Destination:

****1234

Processing time:

Actual configured estimate.

Button:

Confirm Withdrawal

Require OTP or Nexora Code where configured.

⸻

26. NEXORA CODE

Create a security authorization system.

Route:

/nexora-code

Title:

Nexora Code

Explain clearly:

“Your Nexora Code is an additional security credential used to authorize eligible withdrawals.”

Allow the user to:

* Enter code

* Request/reset code

* Verify code

Prefer OTP/security verification rather than requiring a user to pay simply to unlock money.

If a genuine paid product/code exists, show its full price and terms BEFORE the user commits money.

Never imply that purchasing a code guarantees withdrawal approval.

⸻

27. WITHDRAWAL PROCESS

User reaches ₦100,000+

↓

Clicks Withdraw

↓

Selects bank account

↓

Enters amount

↓

Reviews amount and fees

↓

Enters Nexora Code/OTP

↓

Backend validates:

* User authentication

* Account status

* Eligible balance

* Minimum threshold

* Withdrawal amount

* Destination

* Fees

* Verification status

* Nexora Code/OTP

↓

Create withdrawal request

↓

Status:

Pending

↓

Payment processing

↓

Status:

Processing

↓

Actual payout confirmation

↓

Status:

Completed

↓

Notification sent

↓

Transaction appears in History

⸻

28. ADMIN WITHDRAWAL SETTINGS

URL:

/admin/settings/withdrawals

Title:

Withdrawal Configuration

Field:

Minimum Withdrawal Balance

Default:

₦100,000

Admin can change it to:

₦50,000

₦100,000

₦250,000

₦500,000

or another configured amount.

Button:

Save Settings

Whenever changed, create an audit log containing:

Admin

Previous value

New value

Reason

Date/time

The new threshold should immediately be reflected in the user interface.

⸻

29. ADMIN NEXORA CODE

URL:

/admin/nexora-code

Display:

Code Name

Nexora Code

Code Price

Default:

₦0.00

Code Status

Active / Inactive

Code Description

Text explaining exactly what the code does.

Code Expiration

Optional.

Maximum Uses

Optional.

Button:

Save Changes

If a genuine price is configured, display it transparently to users before purchase.

Do not disguise a purchase price as a verification fee.

⸻

30. ADMIN DASHBOARD

URL:

/admin/dashboard

Dark professional admin interface.

Cards:

Total Users

Active Users

Pending Deposits

Pending Withdrawals

Total Transactions

Total Rewards

Open Support Tickets

⸻

31. ADMIN SIDEBAR

Dashboard

Users

Deposits

Withdrawals

Transactions

Rewards

Payment Methods

Nexora Code

Withdrawal Settings

Notifications

Support

Audit Logs

Settings

Logout

⸻

32. ADMIN USERS

URL:

/admin/users

Table:

Name

Email

Phone

Country

Verification

Balance

Account Status

Created

Actions

Admin can:

View User

Suspend Account

Reactivate Account

Require Verification

View Transactions

View Deposits

View Withdrawals

Send Notification

Do not provide unrestricted manual balance editing.

Financial corrections should create adjustment transactions and audit records.

⸻

33. ADMIN WITHDRAWALS

URL:

/admin/withdrawals

Display:

Reference

User

Amount

Destination

Fee

Status

Created

Actions:

Review

Approve

Reject

Process

Completed

Only mark completed after actual payout confirmation.

⸻

34. ADMIN TRANSACTIONS

URL:

/admin/transactions

Columns:

Reference

User

Type

Amount

Fee

Currency

Status

Date

Provider Reference

Search and filter.

⸻

35. ADMIN REWARDS

URL:

/admin/rewards

Configure:

Reward values

Reward probability

Daily spin limit

Cooldown

Eligible countries

Promotion start date

Promotion end date

Promotion status

Every configuration change must be logged.

⸻

36. ADMIN PAYMENT METHODS

URL:

/admin/payment-methods

Admin can configure:

Bank Name

Account Name

Account Number

Currency

Minimum Deposit

Maximum Deposit

Fee

Instructions

Active/Inactive

The user’s deposit page automatically displays the active configured payment details.

⸻

37. ADMIN NOTIFICATIONS

Admin can send notifications to:

Individual users

Selected users

All eligible users

Fields:

Title

Message

Type

Audience

Schedule

⸻

38. ADMIN AUDIT LOG

Record:

Admin

Action

Previous value

New value

Reason

Target

Date/time

Examples:

Changed withdrawal threshold

Changed Nexora Code price

Confirmed deposit

Rejected deposit

Approved withdrawal

Suspended account

Changed reward configuration

⸻

39. DATABASE

Use PostgreSQL/Supabase.

Create:

users

wallets

transactions

deposits

withdrawals

reward_spins

reward_transactions

payment_methods

notifications

support_tickets

admin_users

audit_logs

settings

nexora_codes

⸻

40. WALLET SECURITY

The frontend must never directly modify:

* Balance

* Reward result

* Deposit status

* Withdrawal status

* Transaction status

All financial operations must happen through secure backend/database functions.

Use:

* Authentication

* Authorization

* Row Level Security

* Server-side validation

* Database transactions

* Idempotency

* Rate limiting

* Audit logs

* Secure file storage

⸻

41. INITIAL ACCOUNT STATE

For a newly created eligible account, configure the dashboard demonstration/starting promotional balance as:

₦3,000.00

Display:

Three Thousand Naira

Make clear in the application’s terms whether this is promotional credit, actual deposited funds, or another balance type.

Do not represent promotional credit as cash that is already guaranteed to be withdrawable.

⸻

42. RESPONSIVE DESIGN

Desktop:

Sidebar navigation.

Mobile:

Bottom navigation.

Tablet:

Responsive sidebar.

The dashboard must look excellent on iPhone-sized screens.

Cards should horizontally scroll where necessary.

Buttons should have large touch targets.

⸻

43. FINAL USER FLOW

REGISTER:

Landing Page

↓

Get Started

↓

Phone + Email + Password + Confirm Password + Country

↓

Create Account

↓

Email Verification

↓

Dashboard

⸻

EARN:

Dashboard

↓

Earn Now

↓

View Rules

↓

Spin

↓

Wheel Animation

↓

Congratulations

↓

Reward Amount

↓

Continue

↓

Reward Transaction

↓

Wallet Updated

↓

Dashboard

⸻

DEPOSIT:

Dashboard

↓

Add Funds

↓

Amount

↓

Payment Method

↓

Bank/Payment Details

↓

Make Payment

↓

Upload Receipt

↓

Pending Verification

↓

Admin/Provider Verification

↓

Confirmed

↓

Wallet Updated

⸻

WITHDRAW:

Dashboard

↓

Withdraw

↓

Check ₦100,000 threshold

↓

If below threshold:

Withdrawal Unavailable

↓

If ₦100,000+:

Withdrawal Available

↓

Enter Amount

↓

Select Bank Account

↓

Review

↓

Nexora Code/OTP

↓

Backend Validation

↓

Pending

↓

Processing

↓

Actual Payout

↓

Completed

↓

Notification

↓

Transaction History

⸻

44. FINAL REQUIREMENT

Build this as a real full-stack application, not merely a visual mockup.

Use:

Frontend → responsive web application

Backend → secure server-side logic

Database → PostgreSQL/Supabase

Authentication → secure email/phone authentication

Storage → secure receipt storage

Payments → legitimate payment provider or verified bank-transfer workflow

Admin → separate authenticated administration panel

The final application should be branded Nexora Earnings, use the black + blue design system, start the displayed account balance at ₦3,000.00, and enforce the ₦20,000 minimum withdrawal threshold on the server.

All fees, promotional credits, withdrawal conditions and Nexora Code requirements must be clearly disclosed to users before they commit money.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nexora-earn-pulse.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/fb625480-736b-48cf-b8fc-5745c7e0bfa0).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
