// Shared local demo data. Existing Sprint 1–3 storage keys remain in use.
const Campus = (() => {
  const categories = ["General", "Academic", "Arts", "Career", "Community", "Sports", "Technology"];
  const admin = { name: "Admin", email: "admin@campus.edu", password: "Admin123", role: "admin" };
  const read = (key, fallback = []) => JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const fail = text => { throw new Error(text); };
  const normalize = value => String(value || "").trim().toLowerCase();
  const session = () => read("campusSession", null);
  const students = () => read("campusStudents");
  const id = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const dateKey = (date = new Date()) => [
    date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
  function requireAdmin() {
    if (session()?.role !== "admin") fail("Admin login required.");
  }
  function studentEmail() {
    const user = session();
    if (user?.role !== "student" || !user.email) fail("Student login required.");
    return user.email;
  }
  function signup(name, email, password) {
    name = name.trim(); email = normalize(email);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) fail("Enter a name, valid email and password of at least 6 characters.");
    const all = students();
    if (email === admin.email || all.some(s => normalize(s.email) === email)) fail("That email is already registered.");
    all.push({ name, email, password, role: "student" });
    save("campusStudents", all);
  }
  function login(role, email, password) {
    email = normalize(email);
    const account = role === "admin" ? admin : students().find(s => normalize(s.email) === email);
    if (!account || account.email !== email || account.password !== password) fail("Incorrect account type, email or password.");
    const user = { name: account.name, email: account.email, role: account.role };
    save("campusSession", user);
    return user;
  }
  function logout() { localStorage.removeItem("campusSession"); }
  function events() {
    const all = read("campusEvents");
    let changed = false;
    const used = new Set();
    for (const event of all) {
      if (!event.id || used.has(event.id)) {
        do { event.id = id(); } while (used.has(event.id));
        changed = true;
      }
      used.add(event.id);
    }
    if (changed) save("campusEvents", all);
    return all;
  }
  function ticketCode(used) {
    let code;
    do {
      code = "CE-" + (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
        : id().replace(/-/g, "").slice(-12)).toUpperCase();
    } while (used.has(code));
    used.add(code);
    return code;
  }
  function registrations() {
    const all = read("campusRegistrations");
    const used = new Set(all.map(r => r.code).filter(Boolean));
    let changed = false;
    for (const r of all) {
      if (!r.code) { r.code = ticketCode(used); changed = true; }
    }
    if (changed) save("campusRegistrations", all);
    return all;
  }
  const waitlist = () => read("campusWaitlist");
  const feedback = () => read("campusFeedback");
  const findEvent = eventId => events().find(e => e.id === eventId) || fail("Event not found.");
  const count = (eventId, regs = registrations()) => regs.filter(r => r.eventId === eventId).length;
  const remaining = event => Math.max(0, Number(event.seats) - count(event.id));
  const registered = (eventId, email, regs = registrations()) => regs.find(r => r.eventId === eventId && r.studentEmail === email);
  const waiting = (eventId, email) => waitlist().some(w => w.eventId === eventId && w.studentEmail === email);
  function addRegistration(eventId, email, regs) {
    regs.push({ eventId, studentEmail: email, code: ticketCode(new Set(regs.map(r => r.code))), createdAt: new Date().toISOString() });
  }
  // Promote in the order students joined. Skip anyone already registered.
  function promote(eventId) {
    const event = findEvent(eventId);
    const regs = registrations();
    const queue = waitlist();
    let changed = false;
    for (let i = 0; i < queue.length && count(eventId, regs) < Number(event.seats);) {
      const entry = queue[i];
      if (entry.eventId !== eventId) { i++; continue; }
      if (!registered(eventId, entry.studentEmail, regs)) addRegistration(eventId, entry.studentEmail, regs);
      queue.splice(i, 1);
      changed = true;
    }
    if (changed) { save("campusRegistrations", regs); save("campusWaitlist", queue); }
  }
  function register(eventId) {
    const email = studentEmail(), event = findEvent(eventId), regs = registrations();
    if (registered(eventId, email, regs)) fail("You are already registered.");
    if (waiting(eventId, email)) fail("You are already on the waitlist.");
    if (count(eventId, regs) >= Number(event.seats)) fail("Event is full. Join the waitlist instead.");
    addRegistration(eventId, email, regs);
    save("campusRegistrations", regs);
  }
  function joinWaitlist(eventId) {
    const email = studentEmail(), event = findEvent(eventId);
    if (registered(eventId, email) || waiting(eventId, email)) fail("You already have a place or are on the waitlist.");
    if (remaining(event) > 0) fail("Seats are available. Register directly.");
    const queue = waitlist();
    queue.push({ eventId, studentEmail: email, joinedAt: new Date().toISOString() });
    save("campusWaitlist", queue);
  }
  function leaveWaitlist(eventId) {
    const email = studentEmail();
    save("campusWaitlist", waitlist().filter(w => !(w.eventId === eventId && w.studentEmail === email)));
  }
  function cancel(eventId) {
    const email = studentEmail(), regs = registrations(), entry = registered(eventId, email, regs);
    if (!entry) fail("No registration to cancel.");
    if (entry.checkedInAt) fail("A checked-in registration cannot be cancelled.");
    save("campusRegistrations", regs.filter(r => r !== entry));
    promote(eventId);
  }
  function validateEvent(input) {
    const event = {
      name: String(input.name || "").trim(), date: input.date,
      venue: String(input.venue || "").trim(), seats: Number(input.seats),
      description: String(input.description || "").trim(),
      category: categories.includes(input.category) ? input.category : "General",
      featured: !!input.featured
    };
    if (!event.name || !/^\d{4}-\d{2}-\d{2}$/.test(event.date || "") || !event.venue ||
        !event.description || !Number.isSafeInteger(event.seats) || event.seats < 1) fail("Complete all fields and enter a positive whole number of seats.");
    return event;
  }
  function saveEvent(input, eventId = null) {
    requireAdmin();
    const fields = validateEvent(input), all = events();
    if (eventId) {
      const event = all.find(e => e.id === eventId) || fail("Event not found.");
      if (fields.seats < count(eventId)) fail("Seats cannot be below existing registrations.");
      Object.assign(event, fields);
    } else {
      eventId = id();
      all.push({ id: eventId, ...fields });
    }
    save("campusEvents", all);
    promote(eventId);
    return eventId;
  }
  function deleteEvent(eventId) {
    requireAdmin();
    findEvent(eventId);
    save("campusEvents", events().filter(e => e.id !== eventId));
    save("campusRegistrations", registrations().filter(r => r.eventId !== eventId));
    save("campusWaitlist", waitlist().filter(w => w.eventId !== eventId));
    save("campusFeedback", feedback().filter(f => f.eventId !== eventId));
  }
  function checkIn(code) {
    requireAdmin();
    const regs = registrations(), entry = regs.find(r => r.code === String(code).trim().toUpperCase());
    if (!entry) fail("Ticket code not found.");
    if (entry.checkedInAt) fail("This ticket is already checked in.");
    findEvent(entry.eventId);
    entry.checkedInAt = new Date().toISOString();
    save("campusRegistrations", regs);
    return entry;
  }
  function addFeedback(eventId, rating, text) {
    const email = studentEmail(), entry = registered(eventId, email);
    if (!entry?.checkedInAt || findEvent(eventId).date > dateKey()) fail("Feedback opens after attendance and the event date.");
    rating = Number(rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail("Choose a rating from 1 to 5.");
    const all = feedback();
    if (all.some(f => f.eventId === eventId && f.studentEmail === email)) fail("Feedback already submitted.");
    all.push({ eventId, studentEmail: email, rating, text: String(text || "").trim().slice(0, 1000), createdAt: new Date().toISOString() });
    save("campusFeedback", all);
  }
  function updateProfile(name) {
    const email = studentEmail();
    name = String(name).trim().slice(0, 80);
    if (!name) fail("Enter a name.");
    const all = students(), student = all.find(s => s.email === email) || fail("Student not found.");
    student.name = name; save("campusStudents", all);
    save("campusSession", { ...session(), name });
  }
  function analytics() {
    const regs = registrations();
    return events().map(event => {
      const entries = regs.filter(r => r.eventId === event.id);
      return { event, registrations: entries.length, seats: Number(event.seats),
        attendance: entries.filter(r => r.checkedInAt).length };
    });
  }
  function loadSamples() {
    requireAdmin();
    const all = events();
    const samples = [
      ["Design studio open house", "Arts", "Creative Hall", 35, 7],
      ["Applied AI student forum", "Technology", "Innovation Lab", 60, 12],
      ["Career conversation day", "Career", "North Auditorium", 80, 18],
      ["Campus running club", "Sports", "Athletics Field", 25, 22]
    ];
    let added = 0;
    for (const [name, category, venue, seats, offset] of samples) {
      const sampleId = "demo-" + category;
      if (all.some(e => e.sampleId === sampleId)) continue;
      const date = new Date(); date.setDate(date.getDate() + offset);
      all.push({ id: id(), name, category, venue, seats, date: dateKey(date), featured: added === 0,
        sampleId, description: "Demo event for exploring the campus platform." });
      added++;
    }
    save("campusEvents", all);
    return added;
  }
  return { categories, admin, session, students, signup, login, logout, events, registrations,
    waitlist, feedback, findEvent, count, remaining, registered, waiting, register, joinWaitlist,
    leaveWaitlist, cancel, saveEvent, deleteEvent, checkIn, addFeedback, updateProfile,
    analytics, loadSamples, dateKey };
})();
