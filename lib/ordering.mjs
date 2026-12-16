export const stores = ["Northside", "Eastside"];
export const editableItemFields = ["vendor", "sku", "qty", "active", "notes"];
export const norm = (code) =>
  String(code ?? "")
    .trim()
    .replace(/^0+(?=\d)/, "");
const pair = (vendor, scan) => JSON.stringify([vendor, scan]);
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
function departmentName(department) {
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
export function resolveLinks(items, links) {
  const byScan = new Map(items.map((r) => [r.scan, r]));
  const singles = new Set(), seen = new Map();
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
    }
    return { ...l, issue, packName: pack?.description ?? "Unknown barcode",
      singleName: single?.description ?? "Unknown barcode" };
  });
  for (const item of items) item.allow = !singles.has(item.scan);
  return checked;
}

export const dayOptions = [
  "DAILY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY",
];

const round = (n) => Math.round(n * 100) / 100;
export function calculate({ items, vendors, links, metrics, orders = [] }) {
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
  const result = [];
  const sales = (m, n) => (m?.sales || []).reduce((s, [age, qty]) => (age < n ? s + qty : s), 0);
  for (const item of items) {
    const { scan, vendor, qty } = item,
      v = vendorMap.get(vendor);
    if (departmentLabel(vendor) || !v?.active || !item.active || !item.allow) continue;
    const id = pair(vendor, scan),
      prev = old.get(id);
    const m = measures.get(norm(scan)),
      direct = m?.inventory || 0;
    let extra = 0,
      loose = 0;
    for (const l of packs.get(id) || []) {
      const other = measures.get(norm(l.single));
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
      blocked: !qty && target > 0 ? "Missing case quantity" : "",
    });
  }
  return result;
}
