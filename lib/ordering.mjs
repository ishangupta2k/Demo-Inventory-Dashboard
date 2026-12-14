export const stores = ["Northside", "Eastside"];
export const editableItemFields = ["vendor", "sku", "qty", "active", "notes"];
export const norm = (code) =>
  String(code ?? "")
    .trim()
    .replace(/^0+(?=\d)/, "");
export const pair = (vendor, scan) => JSON.stringify([vendor, scan]);
export const finalQty = (row) => Math.max(0, row.suggested + (row.adjustment || 0));
export const missingVendor = (value) => !value?.trim() || /^no vendor$/i.test(value.trim());
const vendorPlaceholders = new Set([
  "WRAPS & CIGAR",
  "WRAPS & CIGARS",
  "GENERIC CIGARETTE",
  "BEER & WINE",
  "SOFT DRINKS",
  "TOBACCO PRODUCTS",
]);
export const needsVendor = (row) => vendorPlaceholders.has(row.vendor?.trim().toUpperCase());
export const departmentLabel = (vendor) => /^no vendor\s+\S/i.test(vendor?.trim() ?? "");
export function departmentName(department) {
  const name = typeof department === "string" ? department.trim() : "";
  return /^Missing DeptID\b/i.test(name) ? "" : name;
}
export function noVendorFor(department) {
  const name = departmentName(department);
  return name ? "No Vendor " + name : null;
}
export function needsAttention(row, vendors) {
  return (
    row.active &&
    (missingVendor(row.vendor) ||
      (!departmentLabel(row.vendor) &&
        row.allow &&
        !row.qty &&
        vendors.some((v) => v.vendor === row.vendor && v.active)))
  );
}
export const dayET = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
// Subtract a calendar day from the local date, including across DST and year boundaries.
export function salesDay(inventoryDate) {
  return new Date(Date.parse(inventoryDate) - 86400000).toISOString().slice(0, 10);
}
export function currentReport(report, today = dayET()) {
  return report.inventoryDate === today && report.date === salesDay(today);
}
export function warning(store, date, now = new Date()) {
  const time = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/New_York",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(now)
      .replace(":", ""),
  );
  const today = dayET(now);
  return date < (time < (store === "Northside" ? 645 : 715) ? salesDay(today) : today);
}
export function resolveLinks(items, links) {
  const byScan = new Map(items.map((r) => [r.scan, r]));
  const singles = new Set(), seen = new Map(), held = new Set();
  const checked = links.map((l) => {
    const pack = byScan.get(l.pack), single = byScan.get(l.single);
    const key = pair(l.pack, norm(l.single));
    let issue = "";
    if (!pack || !single) issue = "Unknown barcode";
    else if (!l.vendor || pack.vendor !== l.vendor) issue = "Check pack vendor";
    else if (norm(l.pack) === norm(l.single)) issue = "Same barcode";
    else if (!Number.isFinite(l.ratio) || l.ratio <= 0) issue = "Check conversion ratio";
    else if (!pack.active || departmentLabel(pack.vendor)) issue = "Pack unavailable";
    else if (seen.has(key)) {
      if (seen.get(key) !== l.ratio) issue = "Conflicting ratios";
      else issue = "Duplicate link";
    }
    if (!issue) {
      seen.set(key, l.ratio);
      singles.add(l.single);
    } else held.add(l.single);
    return { ...l, issue, packName: pack?.description ?? "Unknown barcode",
      singleName: single?.description ?? "Unknown barcode" };
  });
  for (const r of items) {
    // Older imports only stored the resulting Allow Order flag. Preserve an
    // existing No on unresolved links until the master is corrected.
    if (r.orderDisabled === undefined) r.orderDisabled = held.has(r.scan) && !singles.has(r.scan) && r.allow === false;
    r.allow = !r.orderDisabled && !singles.has(r.scan);
  }
  return checked;
}

export function runDay(value) {
  const day = String(value ?? "").trim().toUpperCase();
  const days = ["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"];
  return days.find((name) => day === name.slice(0, 3)) ?? day;
}

const round = (n) => Math.round(n * 100) / 100;
export function calculate({ items, vendors, links, metrics, orders = [] }, date, scheduled = false) {
  const vendorMap = new Map(vendors.map((v) => [v.vendor, v]));
  const old = new Map(orders.map((r) => [r.id, r]));
  const measures = new Map(metrics.map((m) => [m.id, m]));
  const packs = new Map();
  for (const l of resolveLinks(items, links)) {
    if (l.issue === "Conflicting ratios") throw Error("Check conflicting ratios for pack " + l.pack);
    if (l.issue) continue;
    const k = pair(l.vendor, l.pack);
    if (!packs.has(k)) packs.set(k, []);
    packs.get(k).push(l);
  }
  const due = (v) => {
    if (!scheduled || v.day === "DAILY") return true;
    const days = (Date.parse(date) - Date.parse(v.start)) / 86400000;
    const weekday = new Date(date + "T12:00:00Z")
      .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
      .toUpperCase();
    return days >= 0 && weekday === runDay(v.day) && Math.floor(days / 7) % v.interval === 0;
  };
  const result = scheduled
    ? orders.filter((o) => {
        const v = vendorMap.get(o.vendor);
        return v?.active && !due(v);
      })
    : [];
  const sales = (m, n) => (m?.sales || []).reduce((s, [age, qty]) => (age < n ? s + qty : s), 0);
  for (const item of items) {
    const { scan, vendor, qty } = item,
      v = vendorMap.get(vendor);
    if (departmentLabel(vendor) || !v?.active || !item.active || !item.allow || !due(v)) continue;
    const id = pair(vendor, scan),
      prev = old.get(id);
    const m = measures.get(norm(scan)),
      direct = m?.inventory || 0;
    let extra = 0,
      loose = 0,
      hasInventory = m && m.hasInventory !== false;
    for (const l of packs.get(id) || []) {
      const other = measures.get(norm(l.single));
      if (other && other.hasInventory !== false) hasInventory = true;
      extra += sales(other, v.window) / l.ratio;
      loose += (other?.inventory || 0) / l.ratio;
    }
    const inventory = direct > 0 ? direct : loose,
      sold = sales(m, v.window) + extra,
      daily = sold / v.window;
    const target = sold >= 1 ? daily * v.target : 0;
    const needed = target - inventory * v.credit;
    const suggested = qty && needed > 0 ? Math.ceil(needed / qty) : 0;
    result.push({
      id,
      scan,
      vendor,
      sku: item.sku,
      description: item.description,
      qty,
      inventory: round(inventory),
      sales: round(sold),
      target: round(target),
      daily: round(daily),
      direct,
      linked: round(extra),
      loose: round(loose),
      suggested,
      adjustment: prev?.adjustment ?? null,
      remarks: prev?.remarks ?? "",
      blocked: [
        !hasInventory && "Missing current inventory row",
        !qty && target > 0 && "Missing case quantity",
      ]
        .filter(Boolean)
        .join(" · "),
      edited: prev?.edited,
      actor: prev?.actor,
    });
  }
  return result;
}
