// Navigation and feedback for the single-page, file-open demo.
let returnRoute = "";
let pendingNotice = "";
const page = document.getElementById("page");
const notice = document.getElementById("notice");
const sidebar = document.getElementById("sidebar");
const menu = document.getElementById("menuToggle");
const { h, icon, link, button } = UI;

function route() {
  return location.hash.slice(1) || "explore";
}
function notify(text = "", error = false) {
  notice.textContent = text;
  notice.classList.toggle("error", error);
}
function closeMenu() {
  sidebar.classList.remove("open");
  menu.setAttribute("aria-expanded", "false");
}
function go(destination, text = "") {
  if (route() === destination) {
    refresh(); notify(text); return;
  }
  pendingNotice = text;
  location.hash = destination;
}
function perform(fn, text, destination = "") {
  try {
    fn();
    if (route() === "login") returnRoute = "";
    if (destination) go(destination, text);
    else { refresh(); notify(text); }
  } catch (error) {
    notify(error.message || "Something went wrong. Please try again.", true);
  }
}
function navItem(label, destination, symbol) {
  const current = route();
  const active = current === destination || (destination === "explore" && current.startsWith("event/")) ||
    (destination === "manage" && (current.startsWith("edit/") || current === "new-event")) ||
    (destination === "my-events" && (current.startsWith("ticket/") || current.startsWith("feedback/")));
  return h("a", { href: "#" + destination, className: "nav-item" + (active ? " active" : ""),
    "aria-current": active ? "page" : null }, icon(symbol), label);
}
function navGroup(label, items) {
  return h("div", {}, h("p", { className: "nav-group" }, label), items);
}
function renderNav() {
  const user = Campus.session();
  const nav = document.getElementById("navigation");
  const groups = [navGroup("Discover", [
    navItem("Explore events", "explore", "explore"), navItem("Calendar", "calendar", "calendar")
  ])];
  if (user?.role === "student") groups.push(navGroup("Student", [
    navItem("My events", "my-events", "ticket"), navItem("Profile", "profile", "user")
  ]));
  if (user?.role === "admin") groups.push(navGroup("Admin", [
    navItem("Manage events", "manage", "manage"), navItem("Analytics", "analytics", "chart"),
    navItem("Check-in", "check-in", "check")
  ]));
  if (!user) groups.push(navGroup("Account", [
    navItem("Log in", "login", "user"), navItem("Student sign up", "signup", "user")
  ]));
  nav.replaceChildren(...groups);
  const account = document.getElementById("sidebarAccount");
  account.replaceChildren();
  if (user) {
    account.append(h("div", { className: "account-line" }, h("span", { className: "avatar", "aria-hidden": "true" }, user.name.charAt(0).toUpperCase()),
      h("div", {}, h("strong", {}, user.name), h("small", {}, user.role === "admin" ? "Admin" : "Student"))),
      button("Log out", () => {
        Campus.logout(); returnRoute = ""; go("explore", "Logged out.");
      }, "nav-item"));
  }
}
function renderTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  document.getElementById("themeToggle").replaceChildren(icon(dark ? "sun" : "moon"),
    document.createTextNode(dark ? "Light mode" : "Dark mode"));
}
function refresh() {
  const current = route();
  const [name, id] = current.split("/");
  const user = Campus.session();
  renderNav();
  const labels = { explore: "Explore", calendar: "Calendar", event: "Event details", login: "Log in",
    signup: "Student sign up", "my-events": "My events", profile: "Profile", ticket: "Digital ticket",
    feedback: "Feedback", manage: "Manage events", "new-event": "Create event", edit: "Edit event",
    analytics: "Analytics", "check-in": "Check-in" };
  document.getElementById("breadcrumb").textContent = labels[name] || "Explore";
  let content;
  const studentPages = ["my-events", "profile", "ticket", "feedback"];
  const adminPages = ["manage", "new-event", "edit", "analytics", "check-in"];
  if ((studentPages.includes(name) && user?.role !== "student") || (adminPages.includes(name) && user?.role !== "admin")) {
    content = UI.empty("Account required", "Log in with the appropriate account to open this page.");
    content.append(link("Log in", "login"));
  } else {
    switch (name) {
      case "explore": content = UI.discover(); break;
      case "calendar": content = UI.calendar(); break;
      case "event": content = UI.detail(id); break;
      case "login": content = Pages.auth(false); break;
      case "signup": content = Pages.auth(true); break;
      case "my-events": content = Pages.myEvents(); break;
      case "profile": content = Pages.profile(); break;
      case "ticket": content = Pages.ticket(id); break;
      case "feedback": content = Pages.feedback(id); break;
      case "manage": content = Pages.manage(); break;
      case "new-event": content = Pages.eventForm(); break;
      case "edit": content = Pages.eventForm(id); break;
      case "analytics": content = Pages.analytics(); break;
      case "check-in": content = Pages.checkin(); break;
      default: content = UI.empty("Page not found", "Choose a page from the navigation.");
    }
  }
  page.replaceChildren(content);
  document.title = (labels[name] || "Campus Events") + " · Campus Events";
}
document.getElementById("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("campusTheme", next);
  renderTheme();
});
menu.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
  if (open) document.getElementById("navigation").querySelector("a")?.focus();
});
document.getElementById("navigation").addEventListener("click", event => {
  if (event.target.closest("a")) closeMenu();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && sidebar.classList.contains("open")) { closeMenu(); menu.focus(); }
});
setInterval(() => {
  const countdown = document.querySelector("[data-countdown]");
  if (countdown) countdown.textContent = UI.countdownText(countdown.getAttribute("data-countdown"));
}, 60000);
window.addEventListener("hashchange", () => {
  closeMenu(); refresh(); notify(pendingNotice); pendingNotice = "";
  const heading = page.querySelector("h1");
  if (heading) { heading.setAttribute("tabindex", "-1"); heading.focus(); }
  window.scrollTo(0, 0);
});
window.addEventListener("storage", event => {
  if (event.key?.startsWith("campus")) {
    if (event.key === "campusTheme") {
      document.documentElement.dataset.theme = localStorage.getItem("campusTheme") === "dark" ? "dark" : "light";
    }
    refresh(); renderTheme();
  }
});
document.documentElement.dataset.theme = localStorage.getItem("campusTheme") === "dark" ? "dark" : "light";
// Give old student sessions an email by asking for one fresh login.
if (Campus.session()?.role === "student" && !Campus.session().email) {
  Campus.logout(); pendingNotice = "Please log in again to access your tickets.";
}
renderTheme();
refresh();
if (pendingNotice) { notify(pendingNotice); pendingNotice = ""; }
