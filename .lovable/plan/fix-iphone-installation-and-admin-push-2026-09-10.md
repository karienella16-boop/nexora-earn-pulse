# Fix iPhone Installation and Admin Push

## Goal
Make Nexora installable from iPhone Safari and ensure authorized admins can register Home Screen devices for real Web Push alerts after pending payments are safely recorded.

## Implementation
- Replace the compact iPhone install hint with a clear “Install Nexora App” experience that detects in-app browsers and explicitly instructs users to open the site in Safari, then use Share → Add to Home Screen → Open as Web App → Add.
- Keep the existing website unchanged as the browser experience and retain standalone manifest metadata, icons, and HTTPS-compatible links for the installed app.
- Harden admin notification registration so permission is requested only after the admin taps “Enable Push Notifications,” only authorized admins can save devices, and iPhone users must launch from the Home Screen app.
- Keep the messaging-only service worker free of page caching, display operating-system notifications, and deep-link notification taps to the exact pending payment.
- Make payment notification payloads use trusted database values after the pending payment and receipt are successfully stored.
- Verify expired subscriptions are deactivated, multiple devices remain supported, test notifications report actual delivery, and payment approval cannot credit the same payment twice.

## Technical Details
- Preserve `/push-sw.js` as a dedicated messaging worker; no offline app-shell cache will be introduced.
- Use the existing VAPID secrets only on the server and expose only the public VAPID key to authorized admins.
- Add focused automated checks for the service worker, manifest/install UI, deep links, and server-side payment state transitions where practical.

## Validation
- Verify manifest, icons, service worker, install instructions, admin notification controls, and payment deep links in desktop/mobile browser checks.
- Run TypeScript and focused tests.
- Document that final closed-app delivery on iPhone requires a physical device, the published HTTPS site, Home Screen installation, and user-granted permission.
