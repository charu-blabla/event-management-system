// Small DOM helpers and the public discovery views.
const UI = (() => {
  function h(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === "value") continue;
      if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (["checked", "selected", "disabled", "required", "hidden"].includes(key)) node[key] = !!value;
      else if (value !== null && value !== undefined) node.setAttribute(key === "className" ? "class" : key, value);
    }
    for (const child of children.flat(Infinity)) {
      if (child !== null && child !== undefined && child !== false) {
        node.append(typeof child === "object" ? child : document.createTextNode(String(child)));
      }
    }
    if ("value" in attrs) node.value = attrs.value;
    return node;
  }
  const paths = {
    explore: "M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0z M15.5 8.5l-2 5-5 2 2-5z",
    calendar: "M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16",
    ticket: "M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M15 7v3 M15 13v2 M15 17v2",
    user: "M8 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0z M4 21c0-5 3-8 8-8s8 3 8 8",
    manage: "M4 5h16v15H4z M8 9h8 M8 13h8 M8 17h5",
    chart: "M4 20h16 M7 17v-5 M12 17V5 M17 17V9",
    check: "M4 12l5 5L20 6",
    moon: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z",
    sun: "M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2",
    pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M10 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0z"
  };
  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "icon"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", paths[name] || paths.manage);
    svg.append(path);
    return svg;
  }
  const link = (label, route, cls = "button") => h("a", { href: "#" + route, className: cls }, label);
  const button = (label, fn, cls = "") => h("button", { type: "button", className: cls, onClick: fn }, label);
  const field = (label, control, cls = "") => h("label", { className: cls }, label, control);
  const empty = (title, text) => h("div", { className: "empty" }, h("strong", {}, title), text);
  const head = (eyebrow, title, text) => h("div", { className: "page-head" },
    h("p", { className: "eyebrow" }, eyebrow), h("h1", { tabindex: "-1" }, title), text && h("p", { className: "muted" }, text));
  function dateText(value) {
    const d = new Date(value + "T12:00:00");
    return Number.isNaN(d.getTime()) ? "Date unavailable" :
      String(d.getDate()).padStart(2, "0") + " " + d.toLocaleString("en-GB", { month: "short" }) + " " + d.getFullYear();
  }
  const category = event => Campus.categories.includes(event.category) ? event.category : "General";
  function status(event) {
    const user = Campus.session();
    if (user?.role !== "student") return null;
    if (Campus.registered(event.id, user.email)) return h("span", { className: "pill good" }, "Registered");
    if (Campus.waiting(event.id, user.email)) return h("span", { className: "pill" }, "Waitlisted");
    return null;
  }
  function card(event) {
    return h("article", { className: "event-card" },
      h("div", { className: "banner-art", "data-category": category(event) }, h("span", { className: "banner-tag" }, category(event))),
      h("div", { className: "card-body" },
        h("p", { className: "eyebrow" }, dateText(event.date)),
        h("h3", {}, event.name),
        h("p", { className: "event-meta" }, h("span", { className: "meta-item" }, icon("pin"), event.venue)),
        h("p", { className: "muted" }, Campus.remaining(event) + " seats available"),
        event.sampleId && h("span", { className: "pill" }, "Demo data"),
        status(event), link("View event", "event/" + event.id)));
  }
  const grid = events => events.length ? h("div", { className: "event-grid" }, events.map(card)) : empty("No events yet", "Events will appear here when they are added.");
  function discover() {
    const all = Campus.events();
    const upcoming = all.filter(e => e.date >= Campus.dateKey()).sort((a, b) => a.date.localeCompare(b.date));
    const featured = all.filter(e => e.featured);
    const spotlight = featured.length ? featured : upcoming.slice(0, 1);
    const hero = h("section", { className: "hero-panel" },
      h("p", { className: "eyebrow" }, "Campus community"),
      h("h1", { tabindex: "-1" }, "Find your next campus event."),
      h("p", {}, "Explore talks, workshops, clubs and activities across your college."));
    const section = (title, content) => h("section", {}, h("div", { className: "section-head" }, h("h2", {}, title)), content);
    const results = h("div", {});
    const search = h("input", { type: "search", placeholder: "Name or venue", value: "" });
    const categorySelect = h("select", {}, h("option", { value: "" }, "All categories"),
      Campus.categories.map(c => h("option", { value: c }, c)));
    const sort = h("select", {}, h("option", { value: "date" }, "Date, soonest"),
      h("option", { value: "latest" }, "Date, latest"), h("option", { value: "name" }, "Name, A–Z"));
    const period = h("select", {}, h("option", { value: "all" }, "All dates"),
      h("option", { value: "upcoming" }, "Upcoming"), h("option", { value: "past" }, "Past"));
    function update() {
      const q = search.value.trim().toLowerCase();
      const filtered = Campus.events().filter(e =>
        (!q || (e.name + " " + e.venue).toLowerCase().includes(q)) &&
        (!categorySelect.value || category(e) === categorySelect.value) &&
        (period.value === "all" || (period.value === "upcoming" ? e.date >= Campus.dateKey() : e.date < Campus.dateKey())));
      filtered.sort((a, b) => sort.value === "name" ? a.name.localeCompare(b.name) :
        sort.value === "latest" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
      results.replaceChildren(filtered.length ? grid(filtered) :
        empty(q || categorySelect.value || period.value !== "all" ? "No results" : "No events yet",
          q || categorySelect.value || period.value !== "all" ? "Try changing your filters." : "Check back when events are added."));
    }
    search.addEventListener("input", update);
    for (const control of [categorySelect, sort, period]) control.addEventListener("change", update);
    update();
    const toolbar = h("div", { className: "toolbar" }, field("Search", search), field("Category", categorySelect),
      field("Dates", period), field("Sort", sort));
    return h("div", {}, hero,
      spotlight.length > 0 && section("Featured events", grid(spotlight)),
      section("Upcoming events", upcoming.length ? grid(upcoming.slice(0, 3)) : empty("Nothing upcoming", "Future events will appear here.")),
      section("Browse all events", h("div", {}, toolbar, results)));
  }
  let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  function calendar() {
    const year = month.getFullYear(), m = month.getMonth();
    const start = new Date(year, m, 1).getDay();
    const days = new Date(year, m + 1, 0).getDate();
    const events = Campus.events();
    const move = delta => { month = new Date(year, m + delta, 1); refresh(); };
    const cells = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => h("div", { className: "calendar-week" }, d));
    for (let i = 0; i < start; i++) cells.push(h("div", { className: "calendar-cell blank" }));
    for (let day = 1; day <= days; day++) {
      const key = Campus.dateKey(new Date(year, m, day));
      cells.push(h("div", { className: "calendar-cell" + (key === Campus.dateKey() ? " today" : "") },
        h("strong", {}, day), events.filter(e => e.date === key).map(e => link(e.name, "event/" + e.id, "calendar-event"))));
    }
    const monthEvents = events.filter(e => e.date.startsWith(year + "-" + String(m + 1).padStart(2, "0")))
      .sort((a, b) => a.date.localeCompare(b.date));
    return h("div", {}, head("Discover", "Calendar", "Browse events by date."),
      h("div", { className: "panel" },
        h("div", { className: "row" }, button("Previous", () => move(-1)),
          h("h2", {}, month.toLocaleString("en-GB", { month: "long", year: "numeric" })), button("Next", () => move(1)),
          button("Today", () => { month = new Date(new Date().getFullYear(), new Date().getMonth(), 1); refresh(); })),
        h("div", { className: "calendar-grid", style: "margin-top:16px" }, cells)),
      h("div", { className: "section-head" }, h("h2", {}, "This month")),
      monthEvents.length ? h("div", { className: "panel stack" }, monthEvents.map(e =>
        h("div", { className: "row" }, h("span", { className: "muted" }, dateText(e.date)), link(e.name, "event/" + e.id, "")))) :
        empty("No events this month", "Choose another month to explore."));
  }
  function countdownText(date) {
    const today = new Date(Campus.dateKey() + "T00:00:00");
    const target = new Date(date + "T00:00:00");
    const days = Math.round((target - today) / 86400000);
    return days > 0 ? days + (days === 1 ? " day" : " days") + " to go" :
      days === 0 ? "Event is today" : "Event date has passed";
  }
  function detail(id) {
    const event = Campus.events().find(e => e.id === id);
    if (!event) return empty("Event not found", "It may have been removed.");
    const countdown = h("p", { className: "pill", "data-countdown": event.date }, countdownText(event.date));
    return h("div", {}, link("← Back to events", "explore", "button"),
      h("div", { className: "banner-art detail-banner", "data-category": category(event) }, h("span", { className: "banner-tag" }, category(event))),
      h("div", { className: "page-head" }, h("h1", { tabindex: "-1" }, event.name), countdown,
        event.sampleId && h("span", { className: "pill" }, "Demo data")),
      h("div", { className: "detail-layout" },
        h("section", { className: "panel stack" }, h("h2", {}, "About this event"), h("p", { className: "description" }, event.description),
          h("dl", { className: "detail-list" }, [
            ["Date", dateText(event.date)], ["Venue", event.venue], ["Available seats", Campus.remaining(event) + " of " + event.seats]
          ].map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))))),
        eventActions(event)));
  }
  return { h, icon, link, button, field, empty, head, dateText, category, status, card, grid, discover, calendar, detail, countdownText };
})();
