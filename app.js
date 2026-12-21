const cfg = {} || {};
const orgCopy = {
  "relief-society":
    "Announcements, activities, service, and connection for Relief Society.",
  "elders-quorum":
    "Quorum announcements, service opportunities, basketball, and activities.",
  primary:
    "Activities, parent information, and resources for Primary children.",
  "young-women":
    "Combined activities, class updates, and youth conference information.",
  "young-men":
    "Quorum activities, service, sports, and youth conference information.",
  "sunday-school": "Class information, announcements, and teacher resources.",
};
const state = { orgs: [], events: [], announcements: [], visibleEvents: 6, announcementOrg: "all" },
  $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  orgName = (slug) =>
    state.orgs.find((o) => o.slug === slug)?.name || "Ward-wide";
async function supabase(table){return window.sample[table]||[]}
function filters() {
  const options = state.orgs
    .map((o) => `<option value="${esc(o.slug)}">${esc(o.name)}</option>`)
    .join("");
  $("#eventFilter").insertAdjacentHTML("beforeend", options);
  const requested = new URLSearchParams(location.search).get("org");
  if (requested && state.orgs.some((o) => o.slug === requested)) {
    state.announcementOrg = requested;
    $("#eventFilter").value = requested;
    $("#announcementTitle").textContent = `${orgName(requested)} announcements`;
  }
}
function renderOrgs() {
  $("#orgGrid").innerHTML = state.orgs
    .filter((o) => o.slug !== "ward")
    .map(
      (o) =>
        `<a class="org-card" href="home.html?org=${encodeURIComponent(o.slug)}#announcements">${esc(o.name)}</a>`,
    )
    .join("");
}
function renderAnnouncements() {
  const f = state.announcementOrg,
    rows = state.announcements.filter(
      (x) => f === "all" || x.auxiliary_slug === f,
    );
  $("#announcementTitle").textContent =
    f === "all" ? "Ward announcements" : `${orgName(f)} announcements`;
  $("#announcementGrid").innerHTML = rows.length
    ? rows
        .map(
          (x) =>
            `<article class="content-card announcement-card">${x.auxiliary_slug !== "ward" ? `<span class="tag">${esc(orgName(x.auxiliary_slug))}</span>` : ""}<h3>${esc(x.title)}</h3><p class="announcement-copy">${esc(x.body)}</p><button class="announcement-more" type="button" aria-expanded="false">Read more</button><div class="announcement-actions">${x.flyer_url ? `<a class="card-link" href="${esc(x.flyer_url)}" target="_blank" rel="noreferrer">View flyer →</a>` : ""}${x.action_url ? `<a class="card-link" href="${esc(x.action_url)}" target="_blank" rel="noreferrer">${esc(x.action_label || "Open link")} →</a>` : ""}</div></article>`,
        )
        .join("")
    : `<article class="empty-card">No published announcements for this selection yet.</article>`;
  document.querySelectorAll(".announcement-card").forEach((card) => {
    const copy = card.querySelector(".announcement-copy");
    const button = card.querySelector(".announcement-more");
    requestAnimationFrame(() => {
      if (copy.scrollHeight <= copy.clientHeight + 2) button.hidden = true;
    });
    button.onclick = () => {
      const expanded = card.classList.toggle("expanded");
      button.textContent = expanded ? "Show less" : "Read more";
      button.setAttribute("aria-expanded", String(expanded));
    };
  });
}
function renderEvents() {
  const f = $("#eventFilter").value,
    query = $("#eventSearch").value.trim().toLowerCase(),
    rows = state.events.filter((event) => {
      if (f !== "all" && event.auxiliary_slug !== f) return false;
      return [event.title, event.description, event.location, event.audience_name]
        .some((value) => String(value ?? "").toLowerCase().includes(query));
    }),
    shown = rows.slice(0, state.visibleEvents);
  $("#eventList").innerHTML = shown.length
    ? shown
        .map((x) => {
          const d = new Date(x.starts_at),
            mon = d
              .toLocaleDateString(undefined, {
                month: "short",
                timeZone: "America/New_York",
              })
              .toUpperCase(),
            day = d.toLocaleDateString(undefined, {
              day: "numeric",
              timeZone: "America/New_York",
            }),
            when = x.is_all_day
              ? d.toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "long",
                  day: "numeric",
                  timeZone: "America/New_York",
                })
              : d.toLocaleString(undefined, {
                  weekday: "short",
                  month: "long",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: "America/New_York",
                });
          const flyerUrl = x.flyer_url && /^https:\/\//i.test(x.flyer_url) ? x.flyer_url : "";
          return `<article class="event-card" data-leader-event="${esc(x.id)}" data-host="${esc(x.auxiliary_slug)}"><div class="date-tile"><small>${mon}</small><b>${day}</b></div><div><h3>${esc(x.title)}</h3><p>${esc(when)}${x.location ? ` · ${esc(x.location)}` : ""}</p>${x.description ? `<p class="event-note">${esc(x.description)}</p>` : ""}${flyerUrl ? `<a class="event-action" href="${esc(flyerUrl)}" target="_blank" rel="noopener noreferrer">View flyer →</a>` : ""}${x.action_url ? `<a class="event-action" href="${esc(x.action_url)}" target="_blank" rel="noreferrer">${esc(x.action_label || "Learn more")} →</a>` : ""}</div><span class="org">${esc(x.audience_name || orgName(x.auxiliary_slug))}</span></article>`;
        })
        .join("")
    : `<article class="empty-card dark">${query ? "No upcoming events match your search." : "No published upcoming events for this selection yet."}</article>`;
  const controls = $("#eventControls"),
    more = $("#eventMore"),
    fewer = $("#eventFewer");
  controls.hidden = !rows.length;
  $("#eventCount").textContent = rows.length
    ? `Showing ${shown.length} of ${rows.length} upcoming event${rows.length === 1 ? "" : "s"}.`
    : "";
  more.hidden = shown.length >= rows.length;
  more.textContent = `Show ${Math.min(6, rows.length - shown.length)} more`;
  fewer.hidden = state.visibleEvents <= 6;
}
async function load() {
  try {
    [state.orgs, state.announcements, state.events] = await Promise.all([
      supabase(
        "auxiliaries",
        "select=slug,name,display_order&is_active=eq.true&order=display_order",
      ),
      supabase(
        "announcements",
        "select=id,title,body,auxiliary_slug,publish_at,flyer_url,action_url,action_label&status=eq.published&visibility=eq.public&order=publish_at.desc&limit=30",
      ),
      supabase(
        "ward_calendar_display",
        `select=id,title,description,starts_at,ends_at,location,auxiliary_slug,audience_name,is_all_day,flyer_url,action_url,action_label&status=eq.published&visibility=eq.public&starts_at=gte.${encodeURIComponent(new Date().toISOString())}&order=starts_at&limit=100`,
      ),
    ]);
    filters();
    renderOrgs();
    renderAnnouncements();
    renderEvents();
  } catch (e) {
    $("#announcementGrid").innerHTML =
      `<article class="empty-card">${esc(e.message)}</article>`;
    $("#eventList").innerHTML =
      `<article class="empty-card dark">${esc(e.message)}</article>`;
  }
}
$("#menuButton").onclick = () => {
  const n = $("#siteNav"),
    open = n.classList.toggle("open");
  $("#menuButton").setAttribute("aria-expanded", String(open));
};
$("#siteNav").addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    $("#siteNav").classList.remove("open");
    $("#menuButton").setAttribute("aria-expanded", "false");
  }
});
$("#eventSearch").oninput = $("#eventFilter").onchange = () => {
  state.visibleEvents = 6;
  renderEvents();
};
$("#eventMore").onclick = () => {
  state.visibleEvents += 6;
  renderEvents();
};
$("#eventFewer").onclick = () => {
  state.visibleEvents = 6;
  renderEvents();
  $("#upcoming-events").scrollIntoView({ behavior: "smooth" });
};
document.querySelectorAll("[data-coming]").forEach(
  (b) =>
    (b.onclick = () => {
      $("#noticeTitle").textContent = {
        bulletin: "Ward bulletin submissions are coming soon.",
        activity: "Activity proposals are coming soon.",
        appointment: "Appointment requests are coming soon.",
      }[b.dataset.coming];
      $("#noticeDialog").showModal();
    }),
);
document.querySelector(".dialog-close").onclick = document.querySelector(
  ".dialog-done",
).onclick = () => $("#noticeDialog").close();
load();
const organizationMenu = document.querySelector(".organization-menu");
const organizationBreakpoint = matchMedia("(min-width: 621px)");
const setOrganizationMenu = () => {
  organizationMenu.open = organizationBreakpoint.matches;
};
setOrganizationMenu();
organizationBreakpoint.addEventListener("change", setOrganizationMenu);
