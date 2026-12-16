import test from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./ordering.mjs";
import * as db from "./demo-store.mjs";

const vendor = { vendor: "V", active: true, window: 14, target: 21, credit: 0.8 };
const item = (scan, extra) => ({ scan, vendor: "V", description: scan, active: true, qty: 12, ...extra });

test("order formula: target stock minus credited inventory, rounded up to whole cases", () => {
  // 28 sold over 14 days = 2/day, 42 target units, 10 on hand credited at 80% = 34 needed -> 3 cases
  const [row] = calculate({ items: [item("1")], vendors: [vendor], links: [],
    metrics: [{ id: "1", inventory: 10, sales: [[0, 28]] }] });
  assert.equal(row.suggested, 3);
});

test("linked singles roll into their pack and are not ordered themselves", () => {
  const rows = calculate({
    items: [item("100"), item("200", { qty: null })],
    vendors: [vendor],
    links: [{ vendor: "V", pack: "100", single: "200", ratio: 12 }],
    metrics: [{ id: "100", inventory: 0, sales: [[0, 14]] }, { id: "200", inventory: 24, sales: [[0, 168]] }],
  });
  assert.deepEqual(rows.map((r) => r.scan), ["100"]);
  assert.equal(rows[0].sales, 28); // 14 packs + 168 singles / 12
  assert.equal(rows[0].inventory, 2); // no pack stock, so 24 singles / 12
});

test("edits validate, record history, and undo back to the original", () => {
  const store = "Northside";
  const row = db.masterItems(store).find((i) => i.description === "SPRITE 20oz btl");
  assert.match(db.save(store, "items", [{ id: row.id, version: row.version, values: { qty: "-3" } }]).error, /Invalid/);
  const saved = db.save(store, "items", [{ id: row.id, version: row.version, values: { qty: "12" } }]);
  assert.equal(saved.rows[0].qty, 12);
  assert.equal(db.masterItems(store).find((i) => i.id === row.id).hasChanges, true);
  const [entry] = db.changesForItems(store, "", row.id);
  assert.deepEqual([entry.changes[0].original, entry.changes[0].current], [24, 12]);
  const stale = db.save(store, "items", [{ id: row.id, version: row.version, values: { qty: "6" } }]);
  assert.match(stale.error, /newer version/);
  db.save(store, "items", [{ id: row.id, version: saved.rows[0].version, values: { qty: "24" } }]);
  assert.deepEqual(db.changesForItems(store, "", row.id), []);
});

test("clearing adjustments needs the typed confirmation", () => {
  const store = "Eastside";
  const v = db.orderDirectory(store).find((r) => r.adjustment);
  assert.match(db.clearAdjustments(store, v.vendor, db.info(store).revision, "yes").error, /Type Clear/);
  db.clearAdjustments(store, v.vendor, db.info(store).revision, "Clear");
  assert.equal(db.orderDirectory(store).find((r) => r.vendor === v.vendor).adjustment, 0);
});

test("recalculating preserves edits without changing the other store", () => {
  const vendor = "Coca Cola Consolidated";
  const orders = (store) => db.loadRows(store, "orders", vendor);
  const east = orders("Eastside");
  const { id, version } = orders("Northside")[0];
  const values = { adjustment: 3, remarks: "Test order" };
  db.save("Northside", "orders", [{ id, version, values }]);
  db.run("Northside");
  const row = orders("Northside").find((r) => r.id === id);
  assert.equal(row.adjustment, values.adjustment);
  assert.equal(row.remarks, values.remarks);
  assert.equal(row.version, version + 2);
  assert.deepEqual(orders("Eastside"), east);
});
