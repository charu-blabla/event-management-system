CAMPUS EVENTS PLATFORM

Getting started
Extract the ZIP and keep index.html, style.css and all four JavaScript files
in the same folder. Open index.html in a modern browser. No installation or
build step is needed.

If upgrading, back up your old files first, then replace the app files in
the same folder. Use the same browser and file location to keep access to
your existing localStorage data. File storage behavior varies by browser.
The app keeps the existing campusStudents, campusEvents, campusSession
and campusRegistrations keys. Older records receive IDs and ticket codes
when needed. An older student session may require a fresh login.

Demo admin
Choose Log in, select Admin, and enter admin@campus.edu / Admin123.
Use Manage events > Load sample data (demo) to add labelled example events.
Sample data does not create fake students or attendance.

Try the platform
1. Browse Explore events, change the category/date/sort controls, and open
   an event. Use Calendar to browse another month.
2. Sign up as a student and register. Open My events > Ticket to see the
   code. The QR-style pattern is decorative and cannot be scanned.
3. Create a one-seat event as admin. Register as one student, then log out
   and join its waitlist as a second student. Cancel the first student's
   registration. The second student is promoted automatically.
4. As admin, open Check-in and enter the promoted student's ticket code.
   Analytics shows real registrations and check-ins. Export attendees
   from Analytics or the event editor.
5. After the event date arrives, a checked-in student can submit a star
   rating from My events. Profile lets students update their display name.
6. Use the sidebar theme control to switch between light and dark modes.

This is a single-browser demo. Data and demo passwords are stored locally.
It has no server, shared accounts, or cross-device synchronization.
