// In-browser stand-in for the production database (lib/sheets.mjs in the private app).
// Same validation and history rules, but rows live in memory: no server, no database,
// nothing to maintain. A page refresh resets every edit.
// ponytail: module-level state, fine for a single-visitor demo.
import {
  calculate,
  dayET,
  departmentLabel,
  editableItemFields,
  missingVendor,
  noVendorFor,
  norm,
  runDay,
  salesDay,
  stores,
} from "./ordering.mjs";
import { catalog, linked_scan_codes, vendors as vendorSeed } from "./fixtures.mjs";

const actor = "you@demo";
const conflicts = "Someone saved a newer version. Refresh before editing again.";
const clone = (v) => structuredClone(v);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k] ?? null]));

// Small seeded generator so both stores look the same on every visit.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(store) {
  const east = store === "Eastside";
  const rand = rng(east ? 97 : 41);
  const inventoryDate = dayET(),
    date = salesDay(inventoryDate),
    ago = (h) => new Date(Date.now() - h * 3600000).toISOString();
  const items = catalog.map((c) => ({
    id: c.full_scan_code,
    scan: c.full_scan_code,
    vendor: c.vendor_name,
    sku: c.sku ?? "",
    description: c.item_description,
    department: c.department,
    qty: c.case_qty,
    active: c.active,
    orderDisabled: false,
    notes: "",
    version: 1,
  }));
  const days = ["DAILY", "TUESDAY", "DAILY", "THURSDAY", "MONDAY"];
  const vendors = vendorSeed.map((v, i) => ({
    id: v.vendor_name,
    vendor: v.vendor_name,
    start: "2026-01-05",
    day: days[i],
    interval: 1,
    window: v.sales_window_days,
    target: east ? Math.max(7, v.target_days - 4) : v.target_days,
    credit: v.inventory_credit,
    active: true,
    notes: "",
    version: 1,
  }));
  const links = linked_scan_codes.map((l, i) => ({
    id: "link-" + i,
    vendor: l.vendor_name,
    pack: l.orderable_scan_code,
    single: l.linked_scan_code,
    ratio: l.conversion_ratio,
    notes: "",
    version: 1,
  }));
  // A link to a barcode the store no longer carries, so Link Check has something to flag.
  links.push({ id: "link-x", vendor: "7 UP", pack: "078000039580", single: "078000039599",
    ratio: 6, notes: "Old 6pk barcode", version: 1 });
  const metrics = items.map((it) => {
    const multipack = it.qty && it.qty <= 6;
    const rate = multipack ? 0.2 + rand() : 0.6 + rand() * 4;
    const sales = [];
    for (let age = 0; age < 28; age++) {
      const q = Math.round(rate * (0.3 + rand() * 1.4));
      if (q) sales.push([age, q]);
    }
    const inventory = rand() < 0.15 ? 0 : Math.round(rand() * rate * 18);
    return { id: norm(it.scan), inventory, sales };
  });
  const item = (desc) => items.find((i) => i.description === desc);
  // Real-world messes the system has to catch:
  item("Gatorade Cool Blue 28oz btl").qty = null; // no case size yet
  item(east ? "RC cola $1.49 2ltr btl" : "Tahitian Treat $1.49 2ltr btl").active = false; // inactive but selling
  item("Celsius Grape Rush 12oz can").vendor = "SOFT DRINKS"; // vendor never assigned
  const changes = [];
  const edit = (desc, values, hours, who) => {
    const row = item(desc);
    const keys = Object.keys(values);
    changes.push({ scan: row.scan, revision: changes.length + 1, changed: ago(hours), actor: who,
      previous: pick(row, keys), updated: values });
    Object.assign(row, values, { version: row.version + 1, edited: ago(hours), actor: who });
  };
  edit("Coca Cola 20oz btl", { qty: 20, notes: "New case size from the rep" }, 26, "manager@demo");
  edit("Smart Water 1ltr btl", { notes: "Vendor changed pack size in March" }, 30, "manager@demo");
  edit("White Claw Mango 19.2oz Can", { qty: 24, notes: "Now ships 24 per case" }, 50, "clerk@demo");
  const book = { revision: changes.length + 1, date, inventoryDate, refreshed: ago(2), failure: null,
    items, vendors, links, metrics, changes, orders: [],
    notes: vendors.map((v) => ({ id: v.vendor, vendor: v.vendor, notes: "", version: 1 })) };
  book.notes[1].notes = "2 cases Coke Zero 20oz (not in the system yet)";
  book.orders = calculate(clone(book), inventoryDate).map((r) => ({ ...r, version: 1 }));
  const order = (desc, values) => Object.assign(book.orders.find((o) => o.description === desc) ?? {}, values,
    { edited: ago(1), actor: "clerk@demo" });
  order("Coca Cola 2ltr btl", { adjustment: 1, remarks: "Weekend promo" });
  order("Modelo Especial 24oz Can", { adjustment: -1, remarks: "Cooler is full" });
  return book;
}

const books = {};
function book(store) {
  if (!stores.includes(store)) throw Error("Unknown store");
  return (books[store] ??= build(store));
}

function hasChanges(b, row) {
  const first = new Map();
  for (const c of b.changes)
    if (c.scan === row.scan)
      for (const k of Object.keys(c.previous)) if (!first.has(k)) first.set(k, c.previous[k]);
  return [...first].some(([k, v]) => !same(v, row[k]));
}
const withFlag = (b, row) => (hasChanges(b, row) ? { ...row, hasChanges: true } : { ...row });

export function info(store) {
  const { revision, date, inventoryDate, refreshed, failure } = book(store);
  return { revision, date, inventoryDate, refreshed, failure };
}

export function orderDirectory(store) {
  const b = book(store);
  return b.vendors.map((v) => {
    const lines = b.orders.filter((o) => o.vendor === v.vendor);
    const suggested = lines.reduce((n, o) => n + o.suggested, 0);
    const final = lines.reduce((n, o) => n + Math.max(0, o.suggested + (o.adjustment || 0)), 0);
    return { id: v.id, vendor: v.vendor, active: v.active, window: v.window, suggested,
      adjustment: final - suggested, final };
  });
}

// Items marked inactive that still sold at least one unit in the last 14 days.
export function inactiveSellers(store) {
  const b = book(store);
  return b.items
    .filter((i) => !i.active)
    .map((i) => {
      const m = b.metrics.find((m) => m.id === norm(i.scan));
      const units = (m?.sales || []).reduce((s, [age, q]) => (age < 14 ? s + q : s), 0);
      return { ...pick(i, ["id", "version", "scan", "description", "vendor", "department"]), active: false, units };
    })
    .filter((r) => r.units >= 1)
    .sort((a, b) => b.units - a.units);
}

export function masterItems(store) {
  const b = book(store);
  return b.items.map((r) => withFlag(b, r));
}

export function loadRows(store, sheet, vendor = null) {
  const b = book(store);
  const rows = b[sheet].filter((r) => vendor === null || r.vendor === vendor);
  if (sheet !== "orders") return clone(rows);
  // Keep each positive suggestion paired with its original case size.
  return rows.map((o) => ({
    ...o,
    qty: o.suggested > 0 ? o.qty : (b.items.find((i) => i.id === o.scan)?.qty ?? o.qty),
  }));
}

const editable = {
  orders: ["adjustment", "remarks"],
  items: editableItemFields,
  links: ["vendor", "pack", "single", "ratio", "notes"],
  vendors: ["start", "day", "interval", "window", "target", "credit", "active", "notes"],
  notes: ["notes"],
};
const numbers = ["qty", "adjustment", "interval", "window", "target", "credit", "ratio"];
function parseValue(key, value) {
  const raw = key === "day" ? runDay(value) : String(value ?? "").trim();
  if (key === "active") {
    if (!/^(true|false|yes|no)$/i.test(raw)) throw Error("Active must be Yes or No.");
    return /^(true|yes)$/i.test(raw);
  }
  if (numbers.includes(key)) {
    if (!raw && ["qty", "adjustment"].includes(key)) return null;
    const n = Number(raw);
    if (
      !raw ||
      !Number.isFinite(n) ||
      Math.abs(n) > 1000000 ||
      (!["ratio", "credit", "target"].includes(key) && !Number.isInteger(n)) ||
      (key !== "adjustment" && n < 0) ||
      (!["credit", "adjustment"].includes(key) && n === 0)
    )
      throw Error("Invalid value for " + key + ". Check the number and try again.");
    return n;
  }
  if (key === "start" && (!/^\d{4}-\d\d-\d\d$/.test(raw) || !Number.isFinite(Date.parse(raw))))
    throw Error("Enter a valid start date.");
  if (key === "day" && !["DAILY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].includes(raw))
    throw Error("Choose a run day.");
  if (raw.length > (key === "notes" ? 4000 : 500)) throw Error("Text is too long.");
  return raw;
}

function commit(store, sheet, changes) {
  const b = book(store);
  if (!Object.hasOwn(editable, sheet) || !Array.isArray(changes) || changes.length < 1 || changes.length > 1000)
    throw Error("Edit between 1 and 1,000 rows at once.");
  const ids = changes.map((c) => c.id);
  if (new Set(ids).size !== ids.length) throw Error("Duplicate edit.");
  const old = new Map(b[sheet].map((r) => [r.id, r]));
  const valid = new Set(b.vendors.map((v) => v.vendor));
  const output = [],
    audit = [];
  for (const { id, version, values } of changes) {
    const row = old.get(id),
      adding = id === "" && version === 0 && ["links", "vendors"].includes(sheet);
    if (!adding && (!row || row.version !== version)) throw Error(conflicts);
    const data = { ...row };
    for (const [k, val] of Object.entries(values)) {
      if (!editable[sheet].includes(k) && !(adding && sheet === "vendors" && k === "vendor"))
        throw Error("This column is read-only.");
      data[k] = k === "vendor" && adding ? String(val).trim() : parseValue(k, val);
    }
    if (sheet === "items" && data.vendor !== row.vendor) {
      if (departmentLabel(data.vendor) && data.vendor !== noVendorFor(data.department))
        throw Error("Choose a vendor or the No Vendor option for this item's department.");
      if (!valid.has(data.vendor) && !departmentLabel(data.vendor) &&
        !b.changes.some((c) => c.scan === id && c.previous.vendor === data.vendor))
        throw Error("Choose a vendor from the Vendors sheet.");
      if (!departmentLabel(data.vendor) &&
        b.links.some((l) => (l.pack === id || l.single === id) && l.vendor && l.vendor !== data.vendor))
        throw Error("Update the linked scan assignment before changing vendor.");
    }
    if (sheet === "items") {
      const keys = editableItemFields.filter((k) => !same(data[k], row[k]));
      if (keys.length) audit.push({ scan: id, previous: pick(row, keys), updated: pick(data, keys) });
    }
    if (sheet === "vendors" && adding && (missingVendor(data.vendor) || departmentLabel(data.vendor) ||
      b.vendors.some((v) => v.vendor.toLowerCase() === data.vendor.toLowerCase()) ||
      editable.vendors.some((k) => k !== "notes" && data[k] == null)))
      throw Error("Use a unique name and complete the settings.");
    if (sheet === "links" && (!valid.has(data.vendor) || !(data.ratio > 0) || norm(data.pack) === norm(data.single)))
      throw Error("Choose a vendor, two different barcodes and a positive conversion ratio.");
    if (adding) data.id = sheet === "links" ? crypto.randomUUID() : data.vendor;
    output.push(data);
  }
  if (sheet === "links") {
    const items = new Map(b.items.map((i) => [i.id, i]));
    const others = b.links.filter((l) => !ids.includes(l.id));
    for (const l of output) {
      if (!items.has(l.pack) || !items.has(l.single)) throw Error("Both barcodes must exist in this store.");
      const pack = items.get(l.pack);
      if (!pack.active) throw Error("Choose an active orderable pack.");
      if (pack.vendor !== l.vendor) throw Error("Choose the vendor assigned to the orderable pack.");
      if (others.some((r) => r.pack === l.pack && norm(r.single) === norm(l.single)))
        throw Error("This pack and single are already linked.");
      others.push(l);
    }
  }
  b.revision++;
  const edited = new Date().toISOString();
  const rows = output.map((d) => {
    const r = { ...d, version: (old.get(d.id)?.version ?? 0) + 1, edited, actor };
    const i = b[sheet].findIndex((x) => x.id === r.id);
    if (i < 0) b[sheet].push(r);
    else b[sheet][i] = r;
    if (sheet === "vendors" && !old.has(r.id)) b.notes.push({ id: r.vendor, vendor: r.vendor, notes: "", version: 1 });
    return r;
  });
  for (const a of audit) b.changes.push({ ...a, revision: b.revision, changed: edited, actor });
  return { revision: b.revision, rows: clone(sheet === "items" ? rows.map((r) => withFlag(b, r)) : rows) };
}

const attempt = (fn) => {
  try {
    return fn();
  } catch (e) {
    return { error: e.message };
  }
};

// Same signatures as the production server actions, so workbook.jsx is unchanged.
export const save = async (store, sheet, changes) => attempt(() => commit(store, sheet, changes));

export const clearAdjustments = async (store, vendor, revision, confirmation) =>
  attempt(() => {
    const b = book(store);
    if (confirmation !== "Clear") throw Error("Type Clear to confirm.");
    if (revision !== b.revision) throw Error(conflicts);
    b.revision++;
    const edited = new Date().toISOString();
    const rows = [];
    b.orders = b.orders.map((o) => {
      if (o.vendor !== vendor || o.adjustment == null) return o;
      const r = { ...o, adjustment: null, version: o.version + 1, edited, actor };
      rows.push(r);
      return r;
    });
    return { revision: b.revision, rows: clone(rows) };
  });

export const version = async (store) => book(store).revision;

export const itemDetails = async (store, scan) => {
  const row = book(store).items.find((i) => i.id === scan);
  return row ? clone(row) : null;
};

// Recalculate every active vendor from the loaded sales and inventory, keeping staff edits.
export const run = async (store) =>
  attempt(() => {
    const b = book(store);
    const prev = new Map(b.orders.map((o) => [o.id, o]));
    b.orders = calculate(clone(b), b.inventoryDate).map((r) => ({ ...r, version: (prev.get(r.id)?.version ?? 0) + 1 }));
    b.revision++;
    b.refreshed = new Date().toISOString();
    return { count: b.orders.length };
  });

// Each changed field, from its first recorded value to its current value, newest first.
export const changesForItems = async (store, query = "", scan = "", offset = 0) => {
  const b = book(store);
  const fields = new Map();
  for (const c of b.changes) {
    if (scan && c.scan !== scan) continue;
    const byKey = fields.get(c.scan) ?? new Map();
    fields.set(c.scan, byKey);
    for (const key of Object.keys(c.previous)) {
      const f = byKey.get(key);
      byKey.set(key, { key, original: f ? f.original : c.previous[key], revision: c.revision, changed: c.changed, actor: c.actor });
    }
  }
  const term = query.trim().toLowerCase();
  return [...fields]
    .map(([id, byKey]) => {
      const item = b.items.find((i) => i.id === id);
      const changes = [...byKey.values()]
        .filter((f) => !same(f.original, item[f.key]))
        .sort((x, y) => y.revision - x.revision)
        .map((f) => ({ ...f, current: item[f.key] }));
      return { scan: id, description: item.description, version: item.version, changes,
        revision: Math.max(0, ...changes.map((f) => f.revision)) };
    })
    .filter((p) => p.changes.length)
    .filter((p) => !term || JSON.stringify([p.scan, p.description, p.changes]).toLowerCase().includes(term))
    .sort((x, y) => y.revision - x.revision || x.scan.localeCompare(y.scan))
    .slice(offset, offset + 51);
};
