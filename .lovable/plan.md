# Animated Nexora Dashboard Welcome

## Build
- Add one large responsive banner above the existing dashboard balance, without changing any current dashboard content or workflows.
- Use the existing Nexora black-and-blue palette, a premium car image already in the project, controlled blue lighting, and sparse decorative light lines.
- Include the exact requested brand name, headline, subtitle, description, and a **START ADVERTISING** button linking to Earn.

## Animation and session behavior
- Sequence the brand, car, headline, subtitle, description, and button across a single 3–4 second entrance.
- Let the car slide in and settle once; keep only a faint ambient background effect afterward.
- Mark the welcome as played in session storage after successful login or account creation, so refreshes and menu navigation do not replay it.
- Clear that marker on sign-out so the animation can play after the next login.
- Display all content immediately when reduced motion is enabled.

## Responsive finish
- Use a split text/car composition on desktop and a compact stacked composition on phones and tablets.
- Prevent horizontal overflow, keep the car contained, preserve readable text, and make the action comfortably tappable.
- Verify the signed-in dashboard at desktop and mobile sizes, including animation completion and refresh behavior.
