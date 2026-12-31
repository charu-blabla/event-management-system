// Account, student and admin pages use the same controls and panels.
const Pages = (() => {
  const { h, link, button, field, empty, head, dateText, card } = UI;
  const input = (name, type = "text", value = "", extra = {}) => h("input", { name, type, value, required: true, ...extra });
  const form = (fn, ...children) => h("form", { className: "stack", onSubmit: e => {
    e.preventDefault(); fn(new FormData(e.currentTarget), e.currentTarget);
  } }, children);
  const submit = text => h("button", { type: "submit", className: "primary" }, text);
  const panel = (...children) => h("section", { className: "panel stack" }, children);
  const row = (...children) => h("div", { className: "row" }, children);
  const note = text => h("p", { className: "muted" }, text);
  function auth(signup) {
    return h("div", { className: "auth-panel" }, head("Account", signup ? "Student sign up" : "Log in",
      signup ? "Create an account to register for events." : "Access your student or admin workspace."),
      panel(form(data => {
        if (signup) perform(() => Campus.signup(data.get("name"), data.get("email"), data.get("password")),
          "Account created. You can now log in.", "login");
        else perform(() => Campus.login(data.get("role"), data.get("email"), data.get("password")),
          "Logged in successfully.", returnRoute || (data.get("role") === "admin" ? "manage" : "explore"));
      },
      signup ? field("Full name", input("name", "text", "", { maxlength: 80, autocomplete: "name" })) :
        field("Account type", h("select", { name: "role" }, h("option", { value: "student" }, "Student"), h("option", { value: "admin" }, "Admin"))),
      field("Email", input("email", "email", "", { autocomplete: "username" })),
      field("Password", input("password", "password", "", { minlength: 6, autocomplete: signup ? "new-password" : "current-password" })),
      submit(signup ? "Create account" : "Log in")),
      !signup && h("p", { className: "field-hint" }, "Demo admin: admin@campus.edu / Admin123"),
      link(signup ? "Already have an account? Log in" : "Create a student account", signup ? "login" : "signup", "")));
  }
  function ticketPattern(code) {
    // Decorative pattern only. It does not encode a QR standard.
    const cells = [];
    let seed = Array.from(code).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const finder = (a, b) => {
        const dx = x - a, dy = y - b;
        return dx >= 0 && dx < 4 && dy >= 0 && dy < 4
          ? dx === 0 || dy === 0 || dx === 3 || dy === 3 || (dx === 1 && dy === 1) : null;
      };
      const fixed = finder(0, 0) ?? finder(9, 0) ?? finder(0, 9);
      cells.push(h("i", { className: (fixed ?? (seed % 3 === 0)) ? "on" : "" }));
    }
    return h("div", { className: "ticket-pattern", "aria-hidden": "true" }, cells);
  }
  function eventActions(event) {
    const user = Campus.session();
    if (!user) {
      return panel(h("h2", {}, "Attend this event"), note("Log in as a student to register or join the waitlist."),
        button("Log in to continue", () => { returnRoute = "event/" + event.id; go("login"); }, "primary"));
    }
    if (user.role === "admin") return panel(h("h2", {}, "Event tools"),
      link("Edit event & attendees", "edit/" + event.id),
      button("Delete event", () => removeEvent(event.id), "danger"));
    const reg = Campus.registered(event.id, user.email);
    if (reg) return panel(h("h2", {}, "Your registration"), h("span", { className: "pill good" }, reg.checkedInAt ? "Checked in" : "Registered"),
      link("View digital ticket", "ticket/" + event.id, "button primary"),
      !reg.checkedInAt && button("Cancel registration", () => perform(() => Campus.cancel(event.id), "Registration cancelled. The next waitlisted student was promoted if applicable.")));
    if (Campus.waiting(event.id, user.email)) return panel(h("h2", {}, "Waitlist"), h("span", { className: "pill" }, "Waitlisted"),
      button("Leave waitlist", () => perform(() => Campus.leaveWaitlist(event.id), "You left the waitlist.")));
    return panel(h("h2", {}, "Attend this event"), Campus.remaining(event) > 0
      ? button("Register", () => perform(() => Campus.register(event.id), "Registration confirmed."), "primary")
      : h("div", { className: "stack" }, note("This event is full. Join the queue for an available seat."),
        button("Join waitlist", () => perform(() => Campus.joinWaitlist(event.id), "Added to the waitlist."), "primary")));
  }
  function myEvents() {
    const user = Campus.session();
    const regs = Campus.registrations().filter(r => r.studentEmail === user.email);
    const waiting = Campus.waitlist().filter(w => w.studentEmail === user.email);
    const events = Campus.events();
    const mine = events.filter(e => regs.some(r => r.eventId === e.id));
    const queue = events.filter(e => waiting.some(w => w.eventId === e.id));
    return h("div", {}, head("Student workspace", "My events", "Your registrations, tickets and waitlist places."),
      mine.length ? h("div", { className: "event-grid" }, mine.map(e => {
        const r = regs.find(x => x.eventId === e.id);
        return h("article", { className: "panel stack" }, h("h2", {}, e.name), note(dateText(e.date) + " · " + e.venue),
          h("span", { className: "pill good" }, r.checkedInAt ? "Checked in" : "Registered"),
          row(link("Ticket", "ticket/" + e.id), link("Event details", "event/" + e.id),
            r.checkedInAt && e.date <= Campus.dateKey() && link("Feedback", "feedback/" + e.id)));
      })) : empty("No registrations yet", "Explore events to reserve a seat."),
      h("div", { className: "section-head" }, h("h2", {}, "Waitlist")),
      queue.length ? h("div", { className: "event-grid" }, queue.map(e => h("article", { className: "panel stack" },
        h("h3", {}, e.name), note(dateText(e.date)), link("View event", "event/" + e.id)))) :
        empty("No waitlist places", "Events you join a waitlist for will appear here."));
  }
  function profile() {
    const user = Campus.session();
    return h("div", { className: "auth-panel" }, head("Student workspace", "Profile", "Update the name shown to organizers."),
      panel(note("Email: " + user.email), form(data => perform(() => Campus.updateProfile(data.get("name")), "Profile updated."),
        field("Full name", input("name", "text", user.name, { maxlength: 80 })), submit("Save profile"))));
  }
  function ticket(id) {
    const user = Campus.session(), event = Campus.events().find(e => e.id === id);
    const reg = user && Campus.registered(id, user.email);
    if (!event || !reg) return empty("Ticket unavailable", "Register for this event first.");
    return h("div", { className: "auth-panel" }, head("Student workspace", "Digital ticket", "Show the code to the organizer for check-in."),
      panel(h("p", { className: "eyebrow" }, "Campus Events"), h("h2", {}, event.name),
        note(dateText(event.date) + " · " + event.venue), h("div", { className: "ticket" }, ticketPattern(reg.code),
          h("div", {}, h("p", { className: "ticket-code" }, reg.code), note(reg.checkedInAt ? "Checked in" : "Not checked in"))),
        h("p", { className: "field-hint" }, "The pattern is decorative and is not scannable. The organizer enters the code manually."),
        link("Back to my events", "my-events")));
  }
  function feedback(id) {
    const user = Campus.session(), event = Campus.events().find(e => e.id === id);
    const reg = Campus.registered(id, user.email);
    if (!event || !reg?.checkedInAt || event.date > Campus.dateKey()) return empty("Feedback unavailable", "Feedback opens after attendance and the event date.");
    const existing = Campus.feedback().find(f => f.eventId === id && f.studentEmail === user.email);
    if (existing) return panel(h("h2", {}, "Feedback submitted"), note(existing.rating + " / 5 stars"), note(existing.text), link("My events", "my-events"));
    return h("div", { className: "auth-panel" }, head("Student workspace", "Event feedback", event.name),
      panel(form(data => perform(() => Campus.addFeedback(id, data.get("rating"), data.get("text")), "Feedback submitted.", "my-events"),
        h("fieldset", {}, h("legend", {}, "Star rating"), h("div", { className: "stars" },
          [1,2,3,4,5].map(n => h("label", {}, h("input", { type: "radio", name: "rating", value: n, required: true }), n + " ★")))),
        field("Comments (optional)", h("textarea", { name: "text", maxlength: 1000, rows: 4 })), submit("Submit feedback"))));
  }
  function eventForm(id) {
    const event = id ? Campus.events().find(e => e.id === id) : null;
    if (id && !event) return empty("Event not found", "It may have been deleted.");
    const attendees = id ? Campus.registrations().filter(r => r.eventId === id) : [];
    const categories = h("select", { name: "category" }, Campus.categories.map(c => h("option", { value: c }, c)));
    categories.value = event?.category || "General";
    const editor = form(data => {
      const values = Object.fromEntries(data.entries());
      values.featured = data.has("featured");
      perform(() => Campus.saveEvent(values, id || null), id ? "Event updated." : "Event created.", "manage");
    }, h("div", { className: "form-grid" },
      field("Event name", input("name", "text", event?.name || "", { maxlength: 100 })),
      field("Date", input("date", "date", event?.date || "")),
      field("Venue", input("venue", "text", event?.venue || "", { maxlength: 100 })),
      field("Total seats", input("seats", "number", event?.seats || 1, { min: 1, step: 1 })),
      field("Category", categories),
      h("label", { className: "check-label" }, h("input", { type: "checkbox", name: "featured", checked: !!event?.featured }), "Feature on landing page"),
      field("Description", h("textarea", { name: "description", required: true, maxlength: 1000, rows: 4, value: event?.description || "" }), "full")),
      id && note(attendees.length + " registered. Total seats cannot be lower than this count."),
      row(submit(id ? "Save changes" : "Create event"), link("Back to manage", "manage")));
    return h("div", {}, head("Admin workspace", id ? "Edit event" : "Create event"), panel(editor),
      id && panel(h("h2", {}, "Attendees"), attendeeTable(id), row(
        button("Export attendees CSV", () => exportCsv(id)), button("Delete event", () => removeEvent(id), "danger"))));
  }
  function attendeeRows(id) {
    const students = Campus.students();
    return Campus.registrations().filter(r => r.eventId === id).map(r => ({
      name: students.find(s => s.email === r.studentEmail)?.name || "Student", email: r.studentEmail,
      code: r.code, attendance: r.checkedInAt ? "Checked in" : "Not checked in"
    }));
  }
  function table(headers, rows) {
    return h("div", { className: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, headers.map(x => h("th", { scope: "col" }, x)))),
      h("tbody", {}, rows.map(r => h("tr", {}, r.map(v => h("td", {}, v)))))));
  }
  function attendeeTable(id) {
    const rows = attendeeRows(id);
    return rows.length ? table(["Name", "Email", "Attendance"], rows.map(r => [r.name, r.email, r.attendance])) :
      empty("No attendees", "Registrations will appear here.");
  }
  function exportCsv(id) {
    const event = Campus.events().find(e => e.id === id);
    if (!event) return notify("Event not found.", true);
    const rows = [["Name", "Email", "Ticket code", "Attendance"],
      ...attendeeRows(id).map(r => [r.name, r.email, r.code, r.attendance])];
    const csv = rows.map(row => row.map(v => {
      let s = String(v ?? "");
      if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    }).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const a = h("a", { href: url, download: "attendees-" + id + ".csv" });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Attendee CSV prepared.");
  }
  function removeEvent(id) {
    const event = Campus.events().find(e => e.id === id);
    if (event && window.confirm("Delete " + event.name + " and its registrations, waitlist and feedback? This cannot be undone."))
      perform(() => Campus.deleteEvent(id), "Event deleted.", "manage");
  }
  function manage() {
    const events = Campus.events();
    return h("div", {}, head("Admin workspace", "Manage events", "Create and maintain the campus calendar."),
      row(link("Create event", "new-event", "button primary"), button("Load sample data (demo)", () => {
        const n = Campus.loadSamples();
        refresh(); notify(n ? n + " demo events added." : "Demo events are already loaded.");
      })),
      h("div", { className: "section-head" }, h("h2", {}, "All events")),
      events.length ? h("div", { className: "event-grid" }, events.map(e => h("article", { className: "panel stack" },
        h("h3", {}, e.name), note(dateText(e.date) + " · " + e.venue),
        e.sampleId && h("span", { className: "pill" }, "Demo data"),
        row(link("Edit & attendees", "edit/" + e.id), link("View", "event/" + e.id))))) :
        empty("No events", "Create an event or load clearly labelled demo events."));
  }
  function analytics() {
    const rows = Campus.analytics();
    const sum = key => rows.reduce((n, r) => n + r[key], 0);
    const metric = (label, value) => h("article", { className: "metric" }, h("span", {}, label), h("strong", {}, value));
    return h("div", {}, head("Admin workspace", "Analytics", "Figures are calculated from saved registrations and check-ins."),
      h("div", { className: "metric-grid" }, metric("Events", rows.length), metric("Registrations", sum("registrations")),
        metric("Seats filled", sum("seats") ? Math.round(100 * sum("registrations") / sum("seats")) + "%" : "—"),
        metric("Attendance", sum("attendance"))),
      h("div", { className: "section-head" }, h("h2", {}, "By event")),
      rows.length ? panel(table(["Event", "Registrations", "Seats filled", "Attendance", "Export"], rows.map(r => [
        link(r.event.name, "edit/" + r.event.id, ""), r.registrations,
        r.registrations + " / " + r.seats, r.attendance, button("CSV", () => exportCsv(r.event.id))
      ]))) : empty("No analytics yet", "Add events and collect registrations to see figures."));
  }
  function checkin() {
    return h("div", { className: "auth-panel" }, head("Admin workspace", "Check-in", "Enter the ticket code shown by the student."),
      panel(form(data => perform(() => Campus.checkIn(data.get("code")), "Ticket checked in."),
        field("Ticket code", input("code", "text", "", { placeholder: "CE-…", autocomplete: "off" })), submit("Check in"))));
  }
  return { auth, eventActions, myEvents, profile, ticket, feedback, eventForm, manage, analytics, checkin };
})();
function eventActions(event) { return Pages.eventActions(event); }
