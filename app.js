/* Copyright 2026 NullRecords | SPDX-License-Identifier: GPL-3.0-only */
import { themes, worlds, dates, galactic } from "./worlds.js";
import {
  dayName,
  yearFeed,
  fromICS,
  toICS,
  localDate,
  occurs,
  nextDate,
} from "./events.js";
const $ = (id) => document.getElementById(id),
  key = "13worlds-events-v1";
let list = JSON.parse(localStorage.getItem(key) || "[]"),
  selected = localDate(),
  theme = Number(localStorage.getItem("universe") || 0),
  editing,
  queued;
const query = new URLSearchParams(location.search);
if (query.has("theme") && themes[Number(query.get("theme"))])
  theme = Number(query.get("theme"));
if (
  /^\d{4}-\d{2}-\d{2}$/.test(query.get("date")) &&
  query.get("date") >= "1000-01-01" &&
  query.get("date") <= "9998-12-31" &&
  Number.isFinite(Date.parse(query.get("date")))
)
  selected = query.get("date");
const fmt = (s, opts) =>
  new Date(s + "T12:00:00").toLocaleDateString("en-US", opts);
const short = (s) => fmt(s, { month: "short", day: "numeric" });
const pad = (n) => String(n).padStart(2, "0");
const label = (id, t) => ($(id).textContent = t);
const el = (tag, t) => {
  const n = document.createElement(tag);
  n.textContent = t;
  return n;
};
const localTime = (d) =>
  localDate(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
themes.forEach((t, i) => $("theme").add(new Option(t, i)));
function render() {
  history.replaceState(null, "", "?theme=" + theme + "&date=" + selected);
  const { year, month, day } = galactic(selected),
    set = worlds[themes[theme]],
    name = set[month],
    keys = dates(year, month);
  $("theme").value = theme;
  $("month").replaceChildren(...set.map((s, i) => new Option(s, i)));
  $("month").value = month;
  $("year").value = year;
  $("jump").value = selected;
  $("scene").style.backgroundImage =
    "linear-gradient(90deg,#090f21ed,transparent 70%),url(art/" +
    theme +
    "-" +
    month +
    ".svg)";
  label("chapter", "World " + pad(month + 1) + "  /  13     •     " + year);
  label("world", name);
  label(
    "range",
    short(keys[0]) +
      " – " +
      short(keys[27]) +
      ", " +
      year +
      (month === 12 ? "  +  year end" : ""),
  );
  $("grid").replaceChildren(
    ..."Sun Mon Tue Wed Thu Fri Sat".split(" ").map((s) => el("strong", s)),
  );
  $("extra").replaceChildren();
  let agenda = [];
  keys.forEach((date, i) => {
    const btn = el("button", ""),
      items = list.filter((e) => occurs(e, date));
    btn.append(
      el("b", i < 28 ? i + 1 : dayName(name, i + 1)),
      el("small", short(date)),
    );
    if (items.length)
      btn.append(
        el(
          "em",
          items[0].title + (items.length > 1 ? " +" + (items.length - 1) : ""),
        ),
      );
    btn.setAttribute(
      "aria-label",
      dayName(name, i + 1) +
        " • " +
        short(date) +
        " • " +
        items.length +
        " events",
    );
    btn.setAttribute("aria-pressed", selected === date);
    if (date === selected) agenda = items;
    if (date === localDate()) btn.classList.add("now");
    btn.onclick = () => {
      selected = date;
      render();
    };
    $(i >= 28 ? "extra" : "grid").append(btn);
  });
  label(
    "actual",
    fmt(selected, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  );
  label("fiction", dayName(name, day) + "  /  " + year);
  $("events").replaceChildren();
  if (!agenda.length) $("events").append(el("p", "No events scheduled."));
  for (const item of agenda.sort((a, b) =>
    (a.start || "").localeCompare(b.start || ""),
  )) {
    const button = el("button", item.title);
    button.append(
      el(
        "small",
        item.start ? new Date(item.start).toLocaleString() : "All day",
      ),
    );
    button.onclick = () => edit(item);
    $("events").append(button);
  }
}
function move(y, m) {
  if (m < 0) {
    y--;
    m = 12;
  }
  if (m > 12) {
    y++;
    m = 0;
  }
  if (Number.isInteger(y) && y >= 1000 && y <= 9998) {
    const arr = dates(y, m);
    selected = arr[galactic(selected).day - 1] || arr[0];
  }
  render();
}
$("prev").onclick = () => move(+$("year").value, +$("month").value - 1);
$("next").onclick = () => move(+$("year").value, +$("month").value + 1);
$("year").onchange = $("month").onchange = () =>
  move(+$("year").value, +$("month").value);
$("jump").onchange = () => {
  if ($("jump").value && $("jump").validity.valid) selected = $("jump").value;
  render();
};
$("today").onclick = () => {
  selected = localDate();
  render();
};
$("theme").onchange = () => {
  theme = +$("theme").value;
  localStorage.setItem("universe", theme);
  render();
};
function save(rows) {
  try {
    localStorage.setItem(key, JSON.stringify(rows));
    list = rows;
    return true;
  } catch {
    alert("Storage is full or unavailable. Export a backup before continuing.");
    return false;
  }
}
function toggle() {
  $("times").hidden = $("full").checked;
  $("endDate").hidden = !$("full").checked;
}
$("full").onchange = toggle;
$("date").onchange = () => {
  $("last").value = $("date").value;
  $("end").value = $("date").value + "T10:00";
};
function edit(item) {
  editing = item;
  label("error", "");
  label("editTitle", item ? "Edit event" : "New event");
  $("remove").hidden = !item;
  $("title").value = item?.title || "";
  $("notes").value = item?.notes || "";
  $("date").value = item?.start
    ? localDate(new Date(item.start))
    : item?.date || selected;
  $("last").value = item?.until
    ? new Date(Date.parse(item.until) - 86400000).toISOString().slice(0, 10)
    : $("date").value;
  $("full").checked = !item?.start;
  $("time").value = item?.start
    ? localTime(new Date(item.start)).slice(11)
    : "09:00";
  $("end").value = item?.end
    ? localTime(new Date(item.end))
    : selected + "T10:00";
  toggle();
  $("editor").showModal();
}
$("add").onclick = $("new").onclick = () => edit();
$("entry").onsubmit = (e) => {
  e.preventDefault();
  const row = {
    date: $("date").value,
    id: editing?.id || crypto.randomUUID(),
    title: $("title").value.trim(),
    notes: $("notes").value,
  };
  if (!row.title) return label("error", "Enter a title.");
  if ($("full").checked) {
    if ($("last").value < row.date)
      return label("error", "Check the last day.");
    row.until = nextDate($("last").value);
  } else {
    const a = new Date(row.date + "T" + $("time").value),
      b = new Date($("end").value);
    if (!(b > a)) return label("error", "Choose an end after the start.");
    row.start = a.toISOString();
    row.end = b.toISOString();
  }
  if (save([...list.filter((x) => x !== editing), row])) {
    selected = row.date;
    $("editor").close();
    render();
  }
};
$("remove").onclick = () => {
  if (
    confirm("Delete this event?") &&
    save(list.filter((x) => x !== editing))
  ) {
    $("editor").close();
    render();
  }
};
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("sync").onclick = () => {
  $("personal").disabled = !list.length;
  label("annual", "Export " + themes[theme] + " " + $("year").value);
  $("file").value = "";
  $("accept").hidden = true;
  label("status", "");
  $("transfer").showModal();
};
function download(rows, name) {
  const a = el("a", "");
  a.href = URL.createObjectURL(
    new Blob([toICS(rows)], { type: "text/calendar;charset=utf-8" }),
  );
  a.download = name + ".ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
$("personal").onclick = () => download(list, "my-events");
$("annual").onclick = () =>
  download(
    yearFeed(worlds[themes[theme]], +$("year").value, theme),
    themes[theme] + "-" + $("year").value,
  );
$("file").onchange = async () => {
  $("accept").hidden = true;
  try {
    const f = $("file").files[0];
    if (f.size > 5000000) throw Error();
    const { items, skipped } = fromICS(await f.text()),
      ids = new Set(list.map((e) => e.id));
    queued = items.filter((e) => !ids.has(e.id) && ids.add(e.id));
    label(
      "status",
      queued.length +
        " ready to import, " +
        (skipped + items.length - queued.length) +
        " skipped.",
    );
    $("accept").hidden = !queued.length;
  } catch {
    label("status", "Choose a valid .ics file under 5 MB.");
  }
};
$("accept").onclick = () => {
  if (save([...list, ...queued])) {
    selected = queued[0].date;
    $("transfer").close();
    render();
  }
};
render();
