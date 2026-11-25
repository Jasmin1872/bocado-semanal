export function validMenuDates(startDate, endDate) {
  function valid(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  return valid(startDate) && valid(endDate) && startDate <= endDate;
}

export function currentMenus() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  return { status: "publicado", startDate: { $lte: today }, endDate: { $gte: today } };
}

// Cada menú cuenta en las semanas de lunes a domingo que cubra su vigencia.
export function mondayOf(value) {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}
export function exceedsWeeklyMenuLimit(menus, startDate, endDate) {
  const start = mondayOf(startDate), end = mondayOf(endDate);
  const events = new Map([[start, 1]]);
  for (const menu of menus) {
    const first = mondayOf(menu.startDate), last = mondayOf(menu.endDate);
    if (last < start || first > end) continue;
    const from = first < start ? start : first;
    events.set(from, (events.get(from) || 0) + 1);
    if (last < end) {
      const next = new Date(last + "T00:00:00Z");
      next.setUTCDate(next.getUTCDate() + 7);
      const key = next.toISOString().slice(0, 10);
      events.set(key, (events.get(key) || 0) - 1);
    }
  }
  let count = 0;
  for (const [, change] of [...events].sort(([a], [b]) => a.localeCompare(b))) {
    count += change;
    if (count > 3) return true;
  }
  return false;
}
