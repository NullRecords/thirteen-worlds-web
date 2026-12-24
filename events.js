/* Copyright 2026 NullRecords | SPDX-License-Identifier: GPL-3.0-only */
import ICAL from "./vendor/ical.js";
import { dates, iso } from "./worlds.js";
export const nextDate = (key) => iso(new Date(Date.parse(key) + 86400000));
export function dayName(name, day) {
  return day === 29 ? "Year Day" : day === 30 ? "Leap Day" : name + " " + day;
}
export function yearFeed(names, year, theme) {
  return names.flatMap((name, m) =>
    dates(year, m).map((date, j) => ({
      id: "thirteen-" + theme + "-" + date + "@nullrecords.com",
      date,
      title: dayName(name, j + 1),
      notes: "Thirteen Worlds • " + name + " • " + year,
    })),
  );
}
export function toICS(entries) {
  const cal = new ICAL.Component("vcalendar");
  cal.addPropertyWithValue("version", "2.0");
  cal.addPropertyWithValue("prodid", "-//NullRecords//Thirteen Worlds//EN");
  for (const e of entries) {
    const v = new ICAL.Component("vevent"),
      ev = new ICAL.Event(v);
    ev.uid = e.id;
    ev.summary = e.title;
    ev.description = e.notes || "";
    v.addPropertyWithValue("dtstamp", ICAL.Time.fromJSDate(new Date(), true));
    if (e.start) {
      ev.startDate = ICAL.Time.fromJSDate(new Date(e.start), true);
      ev.endDate = ICAL.Time.fromJSDate(new Date(e.end), true);
    } else {
      ev.startDate = ICAL.Time.fromDateString(e.date);
      ev.endDate = ICAL.Time.fromDateString(e.until || nextDate(e.date));
    }
    cal.addSubcomponent(v);
  }
  return cal.toString() + "\r\n";
}
export function fromICS(source) {
  const cal = new ICAL.Component(ICAL.parse(source));
  if (cal.name !== "vcalendar") throw Error("Expected an iCalendar file.");
  let skipped = 0;
  const items = [];
  for (const v of cal.getAllSubcomponents("vevent")) {
    try {
      if (
        ["rrule", "rdate", "recurrence-id"].some((k) => v.hasProperty(k)) ||
        v.getFirstPropertyValue("status") === "CANCELLED"
      )
        throw Error();
      const e = new ICAL.Event(v),
        a = e.startDate,
        b = e.endDate;
      if (!a || !e.summary || !e.uid || a.year < 1000 || a.year > 9998)
        throw Error();
      const row = { id: e.uid, title: e.summary, notes: e.description || "" };
      if (a.isDate) {
        row.date = a.toString();
        row.until = b.toString();
        if (row.until <= row.date) throw Error();
      } else {
        for (const k of ["dtstart", "dtend"]) {
          const id = v.getFirstProperty(k)?.getParameter("tzid");
          if (id && !cal.getTimeZoneByID(id)) throw Error();
        }
        row.start = a.toJSDate().toISOString();
        row.end = b.toJSDate().toISOString();
        if (row.end < row.start) throw Error();
        row.date = localDate(new Date(row.start));
      }
      items.push(row);
    } catch {
      skipped++;
    }
  }
  return { items, skipped };
}
export function localDate(d = new Date()) {
  return iso(new Date(d.getTime() - 60000 * d.getTimezoneOffset()));
}
export function occurs(e, key) {
  if (!e.start) return e.date <= key && key < (e.until || nextDate(e.date));
  const start = new Date(e.start),
    end = new Date(e.end);
  return (
    localDate(start) <= key &&
    key <= localDate(new Date(Math.max(+start, +end - 1)))
  );
}
