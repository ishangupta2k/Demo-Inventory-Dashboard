// Each store lives in memory until the page reloads.
import {
  calculate,
  dayET,
  departmentLabel,
  editableItemFields,
  missingVendor,
  noVendorFor,
  norm,
  dayOptions,
  finalQty,
  needsAttention,
  needsVendor,
  resolveLinks,
  salesDay,
  stores,
} from "./ordering.mjs";
import { catalog, links as linkSeed, vendors as vendorSeed } from "./fixtures.mjs";

const actor = "you@demo";
const same = (a, b) => (a ?? null) === (b ?? null);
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
  const items = catalog.map((item) => ({
    ...item, id: item.scan, active: true, notes: "",
  }));
  const vendors = vendorSeed.map((v) => ({
    ...v, id: v.vendor, start: "2026-01-05", interval: 1,
    target: east ? Math.max(7, v.target - 4) : v.target,
    active: true, notes: "",
  }));
  const links = linkSeed.map((link, i) => ({
    ...link, id: "link-" + i, notes: "",
  }));
  // A link to a barcode the store no longer carries, so Link Check has something to flag.
  links.push({ id: "link-x", vendor: "7 UP", pack: "078000039580", single: "078000039599",
    ratio: 6, notes: "Old 6pk barcode" });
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
      previous: pick(row, keys) });
    Object.assign(row, values, { edited: ago(hours), actor: who });
  };
  edit("Coca Cola 20oz btl", { qty: 20, notes: "New case size from the rep" }, 26, "manager@demo");
  edit("Smart Water 1ltr btl", { notes: "Vendor changed pack size in March" }, 30, "manager@demo");
  edit("White Claw Mango 19.2oz Can", { qty: 24, notes: "Now ships 24 per case" }, 50, "clerk@demo");
  const book = { revision: changes.length + 1, date, inventoryDate, refreshed: ago(2),
    items, vendors, links, metrics, changes, orders: [],
    notes: vendors.map((v) => ({ id: v.vendor, vendor: v.vendor, notes: "" })) };
  book.notes[1].notes = "2 cases Coke Zero 20oz (not in the system yet)";
  book.orders = calculate(book);
  const order = (desc, values) => Object.assign(book.orders.find((o) => o.description === desc), values);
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

export function info(store) {
  const { date, inventoryDate, refreshed } = book(store);
  return { date, inventoryDate, refreshed };
}

export function orderDirectory(store) {
  const b = book(store);
  return b.vendors.map((v) => {
    const lines = b.orders.filter((o) => o.vendor === v.vendor);
    const suggested = lines.reduce((n, o) => n + o.suggested, 0);
    const final = lines.reduce((n, o) => n + finalQty(o), 0);
    return { id: v.id, vendor: v.vendor, suggested,
      adjustment: final - suggested, final, lines: lines.length,
      adjusted: lines.filter((o) => o.adjustment).length,
      blocked: lines.filter((o) => o.blocked).length };
  });
}

// Units sold per day for the last 28 days, oldest first. Optionally one vendor's items.
export function salesTrend(store, vendor = null) {
  const b = book(store);
  const days = Array(28).fill(0);
  for (const i of b.items) {
    if (vendor && i.vendor !== vendor) continue;
    const m = b.metrics.find((m) => m.id === norm(i.scan));
    for (const [age, q] of m?.sales || []) days[27 - age] += q;
  }
  return days;
}

export function masterStats(store) {
  const b = book(store);
  const links = resolveLinks(b.items, b.links);
  return { items: b.items.length, active: b.items.filter((i) => i.active).length,
    needsVendor: b.items.filter(needsVendor).length,
    attention: b.items.filter((i) => needsAttention(i, b.vendors)).length,
    links: links.length, linkIssues: links.filter((l) => l.issue).length,
    edited: changesForItems(store).length, inactive: inactiveSellers(store).length };
}

// Items marked inactive that still sold at least one unit in the last 14 days.
export function inactiveSellers(store) {
  const b = book(store);
  return b.items
    .filter((i) => !i.active)
    .map((i) => {
      const m = b.metrics.find((m) => m.id === norm(i.scan));
      const units = (m?.sales || []).reduce((s, [age, q]) => (age < 14 ? s + q : s), 0);
      return { ...pick(i, ["id", "scan", "description", "vendor", "department"]), active: false, units };
    })
    .filter((r) => r.units >= 1)
    .sort((a, b) => b.units - a.units);
}

export function masterItems(store) {
  const b = book(store);
  return b.items.map((row) => ({ ...row, hasChanges: hasChanges(b, row) }));
}

export function loadRows(store, sheet, vendor = null) {
  const b = book(store);
  const rows = b[sheet].filter((r) => vendor === null || r.vendor === vendor);
  if (sheet !== "orders") return rows.map((row) => ({ ...row }));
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
  const raw = String(value ?? "").trim();
  if (key === "day") {
    const day = raw.toUpperCase();
    const match = dayOptions.find((d) => d === day || d.slice(0, 3) === day);
    if (!match) throw Error("Choose a run day.");
    return match;
  }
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
  for (const { id, values } of changes) {
    const row = old.get(id),
      adding = id === "" && ["links", "vendors"].includes(sheet);
    if (!adding && !row) throw Error("Row not found. Refresh and try again.");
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
      if (keys.length) audit.push({ scan: id, previous: pick(row, keys) });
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
    const r = { ...d, edited, actor };
    const i = b[sheet].findIndex((x) => x.id === r.id);
    if (i < 0) b[sheet].push(r);
    else b[sheet][i] = r;
    if (sheet === "vendors" && !old.has(r.id)) b.notes.push({ id: r.vendor, vendor: r.vendor, notes: "" });
    return r;
  });
  for (const a of audit) b.changes.push({ ...a, revision: b.revision, changed: edited, actor });
  return { rows: rows.map((r) => ({ ...r })) };
}

const attempt = (fn) => {
  try {
    return fn();
  } catch (e) {
    return { error: e.message };
  }
};

export const save = (store, sheet, changes) => attempt(() => commit(store, sheet, changes));

export const clearAdjustments = (store, vendor, confirmation) =>
  attempt(() => {
    const b = book(store);
    if (confirmation !== "Clear") throw Error("Type Clear to confirm.");
    b.revision++;
    const rows = [];
    b.orders = b.orders.map((o) => {
      if (o.vendor !== vendor || o.adjustment == null) return o;
      const r = { ...o, adjustment: null };
      rows.push({ ...r });
      return r;
    });
    return { rows };
  });

export const itemDetails = (store, scan) => {
  const row = book(store).items.find((i) => i.id === scan);
  return row && { ...row };
};

// Recalculate every active vendor from the loaded sales and inventory, keeping staff edits.
export const run = (store) =>
  attempt(() => {
    const b = book(store);
    b.orders = calculate(b);
    b.revision++;
    b.refreshed = new Date().toISOString();
    return {};
  });

// Each changed field, from its first recorded value to its current value, newest first.
export const changesForItems = (store, query = "", scan = "") => {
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
      return { scan: id, description: item.description, changes,
        revision: Math.max(0, ...changes.map((f) => f.revision)) };
    })
    .filter((p) => p.changes.length)
    .filter((p) => !term || JSON.stringify([p.scan, p.description, p.changes]).toLowerCase().includes(term))
    .sort((x, y) => y.revision - x.revision || x.scan.localeCompare(y.scan));
};
