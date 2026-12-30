const byId = id => document.getElementById(id);
const read = key => JSON.parse(localStorage.getItem(key) || "null");
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const admin = { name: "Admin", email: "admin@campus.edu", password: "Admin123", role: "admin" };

function message(text, error = false) {
  const target = byId(read("campusSession") ? "dashMessage" : "message");
  target.textContent = text;
  target.classList.toggle("error", error);
}

function showTab(signup) {
  byId("loginForm").hidden = signup;
  byId("signupForm").hidden = !signup;
  byId("loginTab").classList.toggle("selected", !signup);
  byId("signupTab").classList.toggle("selected", signup);
  byId("loginTab").setAttribute("aria-pressed", String(!signup));
  byId("signupTab").setAttribute("aria-pressed", String(signup));
  message("");
}
byId("loginTab").addEventListener("click", () => showTab(false));
byId("signupTab").addEventListener("click", () => showTab(true));

byId("signupForm").addEventListener("submit", event => {
  event.preventDefault();
  const students = read("campusStudents") || [];
  const name = byId("studentName").value.trim();
  const email = byId("studentEmail").value.trim().toLowerCase();
  if (!name) return message("Enter your full name.", true);
  if (email === admin.email || students.some(student => student.email === email)) {
    return message("That email is already registered.", true);
  }
  students.push({ name, email, password: byId("studentPassword").value, role: "student" });
  save("campusStudents", students);
  byId("signupForm").reset();
  showTab(false);
  byId("role").value = "student";
  byId("loginEmail").value = email;
  message("Account created. You can now log in.");
});

byId("loginForm").addEventListener("submit", event => {
  event.preventDefault();
  const email = byId("loginEmail").value.trim().toLowerCase();
  const password = byId("loginPassword").value;
  const role = byId("role").value;
  const account = role === "admin" ? admin :
    (read("campusStudents") || []).find(student => student.email === email);
  if (!account || account.email !== email || account.password !== password) {
    return message("Incorrect account type, email or password.", true);
  }
  save("campusSession", { name: account.name, role: account.role });
  byId("loginForm").reset();
  showDashboard();
  message("Logged in successfully.");
  byId("greeting").focus();
});

function showDashboard() {
  const session = read("campusSession");
  byId("authLayout").hidden = !!session;
  byId("dashboard").hidden = !session;
  if (!session) return;
  const isAdmin = session.role === "admin";
  byId("adminPanel").hidden = !isAdmin;
  byId("accountRole").textContent = isAdmin ? "Admin" : "Student";
  byId("greeting").textContent = isAdmin ? "Admin dashboard" : "Student dashboard";
  byId("pageDescription").textContent = "Welcome, " + session.name + ". " +
    (isAdmin ? "Manage the campus event calendar." : "Browse the campus event calendar.");
  renderEvents();
}

byId("logout").addEventListener("click", () => {
  localStorage.removeItem("campusSession");
  byId("eventForm").reset();
  byId("dashMessage").textContent = "";
  showTab(false);
  showDashboard();
  message("Logged out.");
  byId("loginTab").focus();
});

byId("eventForm").addEventListener("submit", event => {
  event.preventDefault();
  if (read("campusSession")?.role !== "admin") return;
  const name = byId("eventName").value.trim();
  const date = byId("eventDate").value;
  const venue = byId("venue").value.trim();
  const description = byId("description").value.trim();
  const seats = Number(byId("seats").value);
  if (!name || !date || !venue || !description || !Number.isInteger(seats) || seats < 1) {
    return message("Fill in all fields and enter a positive whole number of seats.", true);
  }
  const events = read("campusEvents") || [];
  events.push({ name, date, venue, seats, description });
  save("campusEvents", events);
  byId("eventForm").reset();
  renderEvents();
  message("Event added successfully.");
});

// Use local dates so an event today counts as upcoming.
function todayKey() {
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
}

function dateParts(value) {
  const date = new Date(value + "T12:00:00");
  if (Number.isNaN(date.getTime())) return { day: "—", month: "", full: "Date unavailable" };
  const month = date.toLocaleString("en-GB", { month: "short" });
  const day = String(date.getDate()).padStart(2, "0");
  return { day, month, full: day + " " + month + " " + date.getFullYear() };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderEvents() {
  const events = read("campusEvents") || [];
  const today = todayKey();
  byId("totalEvents").textContent = events.length;
  byId("upcomingEvents").textContent = events.filter(item => item.date >= today).length;
  byId("totalSeats").textContent = events.reduce((sum, item) => sum + (Number(item.seats) || 0), 0);
  byId("eventCount").textContent = events.length + (events.length === 1 ? " event" : " events");
  const list = byId("eventList");
  list.replaceChildren();
  if (!events.length) {
    const empty = element("div", "empty-state");
    empty.append(element("strong", "", "No events yet"),
      element("span", "", read("campusSession")?.role === "admin"
        ? "Add your first event using the form above."
        : "Campus events will appear here when an admin adds them."));
    list.append(empty);
    return;
  }
  for (const item of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    const date = dateParts(item.date);
    const card = element("article", "event");
    const top = element("div", "event-top");
    const block = element("div", "date-block");
    block.setAttribute("aria-hidden", "true");
    block.append(element("span", "date-day", date.day), element("span", "date-month", date.month));
    const title = element("div", "event-title");
    title.append(element("h3", "", item.name), element("p", "event-date", date.full));
    top.append(block, title);
    const meta = element("div", "event-meta");
    meta.append(element("span", "", "Venue: " + item.venue), element("span", "", item.seats + " seats"));
    card.append(top, meta, element("p", "event-description", item.description));
    list.append(card);
  }
}

showDashboard();
