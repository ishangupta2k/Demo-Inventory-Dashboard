"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Grid, { Icon, label, SelectOptions } from "./grid";
import { save, itemDetails, changesForItems, run, clearAdjustments } from "@/lib/demo-store.mjs";
import {
  editableItemFields,
  finalQty,
  missingVendor,
  needsAttention,
  needsVendor,
  resolveLinks,
  salesDay,
  warning,
  dayET,
} from "@/lib/ordering.mjs";

const dayOptions = [
  "DAILY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];
const stamp = (v) =>
  v
    ? new Date(v.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")).toLocaleString("en-US", {
        timeZone: "America/New_York",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
const titles = {
  review: "Review Order",
  final: "Final Order",
  top: "Top Selling",
  blocked: "Blocked Items",
  detail: "Calculation Detail",
  summary: "Summary",
};
const sheets = {
  items: "Items Master",
  links: "Linked Scan Codes",
  vendors: "Vendors",
  inactive: "Inactive but Selling",
};
const num = (key, title, width = 108) => ({ key, title, width, num: true });
const col = (key, title, width, extra = {}) => ({ key, title, width, ...extra });
const updated = col("edited", "Last edited", 174, { format: stamp });
const scan = col("scan", "Scan Code", 154),
  sku = col("sku", "SKU", 103),
  description = col("description", "Item Description", 275);
const qty = num("qty", "Case Qty", 112),
  inventory = num("inventory", "Inventory", 116),
  sales = num("sales", "Sales", 93),
  target = num("target", "Target", 99);
const missingCaseQty = (r) => !r.qty;
const orderDescription = { ...description, warn: missingCaseQty };
const orderQty = { ...qty, warn: missingCaseQty, missingAction: "Add case qty" };
const suggested = num("suggested", "Suggested", 119),
  adj = num("adjustment", "Adjustments", 142),
  final = num("final", "Final", 91),
  remarks = col("remarks", "Remarks", 177);
const yesno = ["Yes", "No"],
  active = col("active", "Active", 106, { options: yesno });
const notes = col("notes", "Notes", 230);
const settings = [
  col("vendor", "Vendor Name", 256),
  col("start", "Start Date", 158, { date: true }),
  col("day", "Run Day", 150, { options: dayOptions }),
  num("interval", "Interval Weeks", 155),
  num("window", "Sales Window Days", 184),
  num("target", "Target Days", 136),
  num("credit", "Inventory Credit", 164),
  active,
  notes,
];
const defaults = {
  start: dayET(),
  day: "DAILY",
  interval: 1,
  window: 14,
  target: 21,
  credit: 0.8,
  active: "Yes",
  notes: "",
};
const review = [
  scan,
  sku,
  orderDescription,
  inventory,
  sales,
  target,
  suggested,
  { ...adj, editable: true },
  final,
  { ...remarks, editable: true },
  orderQty,
  {
    ...num("check", "CHECK", 100),
    format: (v) => (v < 0 ? "(" + Math.round(-v) + ")" : String(Math.round(v))),
  },
  num("daily", "Daily Rate", 120),
];
const directory = [
  col("vendor", "Vendor", 330),
  num("suggested", "Suggested cases", 166),
  { ...num("adjustment", "Adjustments", 148), format: (v) => (v > 0 ? "+" + v : String(v)) },
  num("final", "Final cases", 132),
];

function Modal({ heading, close, children, busy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={(e) => (busy ? e.preventDefault() : close())} aria-label={heading}>
      <div className="bar">
        <h2>{heading}</h2>
        <span className="spacer" />
        <button type="button" className="bare" aria-label="Close" disabled={busy} onClick={close}>
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}
function ClearDialog({ store, vendor, count, close, confirm, busy, error }) {
  const [word, setWord] = useState("");
  return (
    <Modal heading="Clear adjustments?" close={close} busy={busy}>
      <p>
        This will clear {count} {count === 1 ? "adjustment" : "adjustments"} for{" "}
        <b>
          {vendor} at {store}
        </b>
        , including rows hidden by filters. Final quantities will return to the
        suggested amounts. Remarks and additional items will stay.
      </p>
      <form
        className="formgrid"
        onSubmit={(e) => {
          e.preventDefault();
          if (word === "Clear" && !busy) confirm(word);
        }}
      >
        <label className="wide">
          Type <strong>Clear</strong> to confirm
          <input
            className="input"
            autoFocus
            required
            autoComplete="off"
            spellCheck={false}
            autoCorrect="off"
            value={word}
            disabled={busy}
            onChange={(e) => setWord(e.target.value)}
          />
        </label>
        {error && (
          <div className="wide" role="alert">
            {error}
          </div>
        )}
        <div className="wide bar">
          <span className="spacer" />
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="confirm-clear" type="submit" disabled={busy || word !== "Clear"}>
            {busy ? "Clearing…" : "Clear Adjustments"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function ScanInput({ name, title, items, initial }) {
  const [value, setValue] = useState(initial || "");
  const matches = value
    ? items
        .filter(
          (i) => i.scan.includes(value) || i.description.toLowerCase().includes(value.toLowerCase()),
        )
        .slice(0, 6)
    : [];
  const match = items.find((i) => i.scan === value);
  return (
    <div className="wide">
      <label>
        {title}
        <input
          className="input"
          name={name}
          autoComplete="off"
          value={value}
          required
          placeholder="Enter barcode or search item name"
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {match ? (
        <small>{match.description}</small>
      ) : (
        matches.map((i) => (
          <button key={i.id} type="button" className="option" onClick={() => setValue(i.scan)}>
            {i.scan} · {i.description}
          </button>
        ))
      )}
    </div>
  );
}
function Editor({ modal, close, write, vendors, items, busy, error }) {
  const { sheet, row } = modal,
    link = sheet === "links",
    item = sheet === "items";
  const fields = item
    ? [
        col("vendor", "Vendor", 0, { options: vendors, itemVendor: true }),
        sku,
        qty,
        active,
        col("notes", "Review Notes"),
      ]
    : link
      ? [col("vendor", "Vendor", 0, { options: vendors }), num("ratio", "Conversion Ratio"), notes]
      : settings;
  return (
    <Modal
      heading={
        item ? "Correct master item" : link ? (row.id ? "Edit link" : "Link scan codes") : "Add vendor"
      }
      close={close}
    >
      {item && (
        <p>
          <b>{row.description}</b>
          <br />
          {row.scan} · {row.department || "No department reported"}
          <br />
          Changes apply to future orders.
        </p>
      )}
      <form
        className="formgrid"
        onSubmit={async (e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          if (await write([{ row, values }], sheet)) close();
        }}
      >
        {link && (
          <>
            <ScanInput name="pack" title="Orderable pack" items={items} initial={row.pack} />
            <ScanInput name="single" title="Linked single" items={items} initial={row.single} />
          </>
        )}
        {fields.map((c) => {
          const value = row[c.key] ?? (sheet === "vendors" ? defaults[c.key] : "");
          const val = typeof value === "boolean" ? (value ? "Yes" : "No") : value;
          return (
            <label key={c.key}>
              {c.title}
              {c.options ? (
                <select className="input" name={c.key} defaultValue={val} required={!item}>
                  <SelectOptions column={c} row={row} value={val} />
                </select>
              ) : (
                <input
                  className="input"
                  name={c.key}
                  type={c.date ? "date" : c.num ? "number" : "text"}
                  step={c.num ? "any" : undefined}
                  defaultValue={val}
                  required={!item && c.key !== "notes"}
                />
              )}
            </label>
          );
        })}
        {error && (
          <p role="alert" className="wide">
            {error}
          </p>
        )}
        <div className="bar wide">
          <span className="spacer" />
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}
const fieldTitles = Object.fromEntries(
  [
    ...settings,
    sku,
    qty,
    adj,
    remarks,
    notes,
    col("ratio", "Conversion ratio"),
    col("pack", "Orderable scan"),
    col("single", "Linked scan"),
  ].map((c) => [c.key, c.title]),
);
const displayValue = (v) => label(v) || "(blank)";
function Differences({ before, after }) {
  return Object.keys(after)
    .filter((k) => k !== "fresh")
    .map((k) => (
      <div key={k} className="change-line">
        <strong>{fieldTitles[k] ?? k}</strong>
        <span>{displayValue(before[k])}</span>
        <span aria-label="changes to">→</span>
        <b>{displayValue(after[k])}</b>
      </div>
    ));
}
function UndoPreview({ entry, store, cancel, confirm, busy, error }) {
  const { batch, sheet } = entry;
  return (
    <>
      <p>
        {store} · {sheets[sheet] || "Review Order"} · {batch.length}{" "}
        {batch.length === 1 ? "row" : "rows"}
      </p>
      <p>Review the current values and what will replace them.</p>
      <div className="change-scroll">
        {batch.map(({ row, values }) => (
          <section key={row.id} className="history">
            <strong>
              {row.description || row.vendor} {row.scan && " · " + row.scan}{" "}
              {row.pack && " · " + row.pack + " / " + row.single}
            </strong>
            <Differences before={row} after={values} />
          </section>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="bar change-footer">
        <button type="button" onClick={cancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={busy} onClick={confirm}>
          Confirm undo
        </button>
      </div>
    </>
  );
}
function History({ store, scan = "", close, write, busy, error, showItem, clearError, batch }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const loading = result?.search !== search || result?.page !== page;
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      async () => {
        try {
          const rows = await changesForItems(store, search, scan, page * 50);
          if (live) setResult({ search, page, rows });
        } catch {
          if (live) setResult({ search, page, failed: true });
        }
      },
      search ? 220 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [search, scan, store, page]);
  const rows = result?.rows || [];
  const cancel = () => {
    clearError();
    setPreview(null);
  };
  const confirm = async () => {
    if (await write(preview.batch, "items", true)) {
      if (preview.batch.length === 1) showItem(preview.batch[0].row.scan);
      else close();
    }
  };
  return (
    <Modal
      heading={preview ? "Review undo" : "Change history"}
      close={preview ? cancel : close}
      busy={busy}
    >
      {preview ? (
        <UndoPreview entry={preview} {...{ store, cancel, confirm, busy, error }} />
      ) : (
        <>
          <p>
            {store} · {scan || "All master list items"} · Original → Current
          </p>
          <input
            className="input change-search"
            type="search"
            aria-label="Search change history"
            placeholder="Search name, barcode, vendor or login"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          {batch && !scan && !page && !search && !loading && rows.length > 0 && (
            <button onClick={() => setPreview(batch)}>
              Review last edit to {batch.batch.length} items
            </button>
          )}
          {loading ? (
            <p>Loading changes…</p>
          ) : result.failed ? (
            <p role="alert">Could not load changes. Please reopen history.</p>
          ) : (
            <>
              {!rows.length && (
                <p>{search ? "No matching changes." : "All values match their original settings."}</p>
              )}
              <div key={page + search} className="change-scroll">
                {rows.slice(0, 50).map(({ scan, description, version, changes }) => (
                  <section className="history" key={scan}>
                    <div className="bar">
                      <strong>
                        {description} · {scan}
                      </strong>
                      <span className="spacer" />
                      <button type="button" onClick={() => showItem(scan)}>
                        Show item
                      </button>
                    </div>
                    {changes.map(({ key, original, current, actor, changed }) => (
                      <div className="history-field" key={key}>
                        <Differences before={{ [key]: original }} after={{ [key]: current }} />
                        <div className="bar">
                          <small>
                            {stamp(changed)} · {actor}
                          </small>
                          <span className="spacer" />
                          <button
                            type="button"
                            className="bare"
                            onClick={() =>
                              setPreview({
                                sheet: "items",
                                batch: [
                                  {
                                    row: { id: scan, scan, description, version, [key]: current },
                                    values: { [key]: original },
                                  },
                                ],
                              })
                            }
                          >
                            Review undo…
                          </button>
                        </div>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
              {(page > 0 || rows.length > 50) && (
                <div className="bar change-footer">
                  <button disabled={!page} onClick={() => setPage(page - 1)}>
                    Newer
                  </button>
                  <button disabled={rows.length <= 50} onClick={() => setPage(page + 1)}>
                    Older
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
function Extras({ row, write, busy }) {
  const [draft, setDraft] = useState(row.notes);
  return (
    <div className="extras">
      <label>
        Additional items for this vendor
        <textarea
          className="input"
          rows="3"
          placeholder="Type products you couldn’t find, with quantities…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== row.notes) write([{ row, values: { notes: draft } }], "notes");
          }}
        />
      </label>
      <div className="bar">
        <small>Kept until cleared · Excluded from case totals</small>
        <span className="spacer" />
        <button
          disabled={busy || !draft}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (confirm("Clear all additional items for this vendor?")) {
              setDraft("");
              write([{ row, values: { notes: "" } }], "notes");
            }
          }}
        >
          Clear notes
        </button>
      </div>
    </div>
  );
}
export default function Workbook({ refresh, store, admin, vendor, tab, data, meta }) {
  const router = useRouter();
  const [book, setBook] = useState(data),
    [view, setView] = useState(tab),
    [quick, setQuick] = useState("");
  const [modal, setModal] = useState(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [focusItem, setFocusItem] = useState({ scan: "", sequence: 0 });
  function showItem(scan) {
    setModal(null);
    setQuick("");
    setFocusItem((old) => ({ scan, sequence: old.sequence + 1 }));
  }
  function openHistory(scan = "") {
    setError("");
    setModal({ sheet: "history", scan });
  }
  const [today] = useState(() => Date.now());
  const [loaded, setLoaded] = useState(meta.revision);
  const revision = useRef(meta.revision),
    lock = useRef(false);
  if (loaded !== meta.revision) {
    setLoaded(meta.revision);
    setBook(data);
    setHistory([]);
    setMessage("Updated");
  }
  useEffect(() => {
    revision.current = meta.revision;
  }, [meta.revision]);
  const home = view === "home",
    master = !!sheets[view],
    inactive = view === "inactive",
    order = !!vendor;
  const vendors = book.vendors.map((v) => v.vendor).sort();
  const issues = (r) => needsAttention(r, book.vendors);
  const url = "/?store=" + store;
  const masterUrl = "/master-list?store=" + store;
  function showModal(sheet, row = { id: "", version: 0 }) {
    setError("");
    setModal({ sheet, row });
  }
  async function write(
    batch,
    sheet = inactive ? "items" : master ? view : "orders",
    undoing = false,
    clear = null,
  ) {
    if (lock.current) {
      setError("Wait for the current save before editing again.");
      return false;
    }
    lock.current = true;
    setBusy(true);
    setMessage("Saving…");
    setError("");
    try {
      const result = clear
        ? await clearAdjustments(store, vendor, clear.revision, clear.word)
        : await save(
            store,
            sheet,
            batch.map(({ row, values }) => ({ id: row.id, version: row.version, values })),
          );
      if (result.error) {
        setError(result.error);
        setMessage("");
        return false;
      }
      const saved = new Map(result.rows.map((r) => [r.id, r]));
      if (result.revision === revision.current + 1) revision.current = result.revision;
      setBook((prev) => {
        if (order && sheet === "items") {
          const orders = prev.orders.map((r) =>
            r.suggested === 0 && saved.has(r.scan) ? { ...r, qty: saved.get(r.scan).qty } : r,
          );
          return { ...prev, orders };
        }
        const table = prev[sheet].map((r) => {
          const changed = saved.get(r.id);
          if (!changed) return r;
          if (inactive) return { ...r, active: changed.active, version: changed.version };
          return sheet === "orders" ? { ...changed, qty: r.qty } : changed;
        });
        for (const r of saved.values()) if (!prev[sheet].some((x) => x.id === r.id)) table.push(r);
        return { ...prev, [sheet]: table };
      });
      if (undoing) setHistory([]);
      else if (batch.every((b) => b.row.id) && sheet !== "notes") {
        const changes = batch.flatMap(({ row, values }) => {
          const after = saved.get(row.id);
          if (!after) return [];
          const keys = Object.keys(values).filter((k) => label(after[k]) !== label(row[k]));
          return keys.length
            ? [{ row: after, values: Object.fromEntries(keys.map((k) => [k, row[k] ?? ""])) }]
            : [];
        });
        setHistory(changes.length ? [{ sheet, batch: changes }] : []);
      } else setHistory([]);
      const who =
        batch.length === 1 ? batch[0].row.description || batch[0].row.vendor : batch.length + " rows";
      setMessage(
        undoing
          ? "Restored · " + who
          : clear
            ? "Adjustments cleared"
            : "Saved · " +
              new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      );
      return true;
    } catch {
      setError("Save failed. Check the connection and retry.");
      setMessage("");
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const last = history.at(-1);
  const undo = last && {
    enabled: true,
    action: () => {
      setError("");
      setModal({ sheet: "preview", entry: last });
    },
  };
  async function correct(r) {
    const item = await itemDetails(store, r.scan);
    if (item) showModal("items", item);
    else setError("Item no longer available.");
  }
  const tables = useMemo(() => {
    const items = book.items.map((i) => ({ ...i })),
      links = resolveLinks(items, book.links);
    const orders = book.orders.map((o) => ({
      ...o,
      final: finalQty(o),
      check: 0.9 * o.inventory - o.target,
    }));
    return { items, links, orders };
  }, [book]);
  const homeWarning =
    (meta.date !== salesDay(meta.inventoryDate)
      ? "Check sales before ordering. Inventory dated " +
        meta.inventoryDate +
        " needs sales through " +
        salesDay(meta.inventoryDate) +
        ". The loaded sales end on " +
        meta.date +
        "."
      : "") ||
    meta.failure ||
    (warning(store, meta.inventoryDate, new Date(today))
      ? "Morning reports are overdue. Showing the last successful update."
      : "");
  const vcol = col("vendor", "Vendor Name", 240, {
    options: vendors,
    warn: (r) => r.active !== false && missingVendor(r.vendor),
  });
  const linkCols = [
    vcol,
    col("issue", "Link Check", 185, { warn: (r) => !!r.issue }),
    col("pack", "Orderable Scan Code", 196),
    col("packName", "Orderable Item Name", 245),
    col("single", "Linked Scan Code", 177),
    col("singleName", "Linked Item Name", 245),
    { ...num("ratio", "Conversion Ratio", 168), warn: (r) => !r.ratio },
    notes,
    updated,
  ];
  const itemCols = [
    { ...vcol, itemVendor: true },
    { ...scan, title: "Full Scan Code", width: 164 },
    sku,
    description,
    { ...qty, warn: (r) => issues(r) && !r.qty },
    active,
    col("allow", "Allow Order", 134),
    col("notes", "Review Notes", 270),
    col("department", "Department", 190),
    updated,
  ];
  const enabled = (cols, keys) => cols.map((c) => ({ ...c, editable: keys.includes(c.key) }));
  const current = book.vendors.find((v) => v.vendor === vendor);
  const summary = order
    ? [
        ["Vendor", vendor],
        ["Report date", meta.date],
        ["Sales window", current.window + " days"],
        ["Target", current.target + " days"],
        ["Inventory credit", current.credit],
        ["Review items", tables.orders.length],
        ["Suggested cases", tables.orders.reduce((n, r) => n + r.suggested, 0)],
        ["Final cases", tables.orders.reduce((n, r) => n + r.final, 0)],
      ]
    : [];
  const result = {
    home: [directory, book.vendors, "vendor"],
    inactive: [
      [
        scan,
        description,
        num("units", "Units Sold", 129),
        { ...active, editable: true },
        col("vendor", "Vendor", 175),
        col("department", "Department", 157),
      ],
      inactive ? book.items.filter((r) => !r.active) : [],
      "units",
    ],
    items: [
      enabled(itemCols, editableItemFields),
      quick === "issues"
        ? tables.items.filter(issues)
        : quick === "vendor"
          ? tables.items.filter(needsVendor)
          : tables.items,
      "description",
    ],
    vendors: [
      enabled([...settings, updated], admin ? settings.slice(1).map((c) => c.key) : []),
      book.vendors,
      "vendor",
    ],
    links: [enabled(linkCols, ["vendor", "ratio", "notes"]), tables.links, "vendor"],
    review: [review, tables.orders.filter((r) => !quick || r.final > 0), "description"],
    final: [
      [orderDescription, final, orderQty, remarks, sku, scan],
      tables.orders.filter((r) => r.final > 0),
      "description",
    ],
    top: [[orderDescription, scan, inventory, sales], tables.orders.filter((r) => r.sales > 0), "sales"],
    blocked: [
      [orderDescription, scan, orderQty, inventory, sales, col("blocked", "Reason", 280)],
      tables.orders.filter((r) => r.blocked),
      "description",
    ],
    detail: [
      [
        orderDescription,
        scan,
        orderQty,
        num("direct", "Direct inventory", 175),
        num("loose", "Linked inventory", 177),
        inventory,
        num("linked", "Linked sales", 144),
        sales,
        num("daily", "Daily rate", 123),
        target,
        suggested,
      ],
      tables.orders,
      "description",
    ],
    summary: [
      [col("field", "Field", 300), col("value", "Value", 400)],
      summary.map(([field, value], i) => ({ field, value, id: String(i) })),
      "id",
    ],
  }[view];
  const editable = (master && (view !== "vendors" || admin)) || view === "review";
  const [columns, rows, sort] = result;
  const adjusted = book.orders.filter((r) => r.adjustment != null);
  return (
    <div className={"workbook " + view}>
      <div className="heading">
        {order && (
          <Link className="back" href={url}>
            <Icon name="back" />
            All vendors
          </Link>
        )}
        <h1>{home ? "Purchase Orders" : master ? "Master List" : vendor}</h1>
        {home && <span className="muted">{vendors.length} vendors</span>}
        <span className="spacer" />
        {message && <span role="status">{message}</span>}
        {!master && (
          <span className="muted stamp">
            <Icon name="clock" />
            Sales · {meta.date}{" "}
            {meta.inventoryDate !== meta.date && " · Inventory · " + meta.inventoryDate}
            {home ? "  ·  Updated " + stamp(meta.refreshed) : ""}
          </span>
        )}
        {home && admin && (
          <button
            title="Recalculate from the latest imported data"
            disabled={busy}
            onClick={async () => {
              if (
                !confirm(
                  "Recalculate all vendor orders from the last imported report? Adjustments and remarks will be kept.",
                )
              )
                return;
              setBusy(true);
              try {
                const r = await run(store);
                if (r.error) setError(r.error);
                else refresh();
              } catch {
                setError("Could not recalculate. Try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Recalculate
          </button>
        )}
      </div>
      {home && (homeWarning || book.gaps?.length > 0) && (
        <div className="warning">
          {homeWarning && <div>{homeWarning}</div>}
          {book.gaps?.length > 0 && (
            <div>
              Missing sales for {book.gaps.slice(0, 5).join(", ")}
              {book.gaps.length > 5 ? " and other dates" : ""}. Suggested quantities may be too low.
            </div>
          )}
        </div>
      )}
      {error && !modal && (
        <div className="warning" role="alert">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              refresh();
            }}
          >
            Refresh
          </button>
        </div>
      )}
      {!home && (
        <div className="tabs">
          {Object.entries(master ? sheets : titles).map(([k, t]) =>
            master ? (
              <Link
                key={k}
                href={masterUrl + "&tab=" + k}
                prefetch={k === "inactive" ? false : null}
                className={view === k ? "active-tab" : ""}
              >
                {t}
              </Link>
            ) : (
              <button
                key={k}
                className={view === k ? "active-tab" : ""}
                onClick={() => {
                  setView(k);
                  setQuick("");
                }}
              >
                {t}
              </button>
            ),
          )}
        </div>
      )}
      {view === "vendors" && (
        <p className="muted">
          {admin
            ? "Settings apply on the next calculation."
            : "Only an administrator can change vendor settings."}
        </p>
      )}
      <Grid
        key={view + focusItem.sequence}
        initialQuery={view === "items" ? focusItem.scan : ""}
        resetQuick={() => setQuick("")}
        quick={quick}
        store={store}
        columns={columns}
        rows={rows}
        initialSort={sort}
        descending={view === "top" || inactive}
        searchHint={
          inactive
            ? "Search items or vendors"
            : home || view === "vendors"
              ? "Search vendors"
              : undefined
        }
        home={home}
        paginate={!order}
        busy={busy}
        onMissing={order ? correct : null}
        undo={editable && view !== "items" ? undo : null}
        toolbarEnd={
          order && (
            <button
              className="btn-danger clear-adjustments"
              disabled={busy || !adjusted.length}
              onClick={() => {
                setError("");
                setModal({ sheet: "clear", revision: revision.current, adjusted });
              }}
            >
              Clear Adjustments
            </button>
          )
        }
        open={home ? (r) => router.push(url + "&vendor=" + encodeURIComponent(r.vendor)) : null}
        inspect={view === "items" ? (row) => openHistory(row.scan) : null}
        edit={view === "review" ? correct : view === "links" ? (r) => showModal("links", r) : null}
        write={editable ? write : null}
        footer={
          view === "final" && book.notes[0] ? (
            <Extras key={book.notes[0].version} row={book.notes[0]} write={write} busy={busy} />
          ) : null
        }
      >
        {inactive && (
          <span className="muted">
            14 days through {meta.date} · Set <strong>Active</strong> to Yes to reactivate.
          </span>
        )}
        {view === "items" &&
          [
            ["vendor", "Needs Vendor"],
            ["issues", "Needs attention"],
          ].map(([key, name]) => (
            <button
              key={key}
              aria-pressed={quick === key}
              onClick={() => setQuick(quick === key ? "" : key)}
            >
              {name}
            </button>
          ))}
        {view === "items" && (
          <button type="button" disabled={busy} onClick={() => openHistory()}>
            <Icon name="clock" /> Change history
          </button>
        )}
        {view === "links" && (
          <button className="primary" onClick={() => showModal("links")}>
            <Icon name="plus" />
            Link items
          </button>
        )}
        {view === "vendors" && admin && (
          <button className="primary" onClick={() => showModal("vendors")}>
            <Icon name="plus" />
            Add vendor
          </button>
        )}
        {view === "review" && (
          <button aria-pressed={!!quick} onClick={() => setQuick(quick ? "" : "final")}>
            Final quantities only
          </button>
        )}
      </Grid>
      {modal?.sheet === "clear" ? (
        <ClearDialog
          {...{ store, vendor, busy, error }}
          count={modal.adjusted.length}
          close={() => setModal(null)}
          confirm={async (word) => {
            const batch = modal.adjusted.map((row) => ({ row, values: { adjustment: null } }));
            if (await write(batch, "orders", false, { word, revision: modal.revision })) setModal(null);
          }}
        />
      ) : modal?.sheet === "history" ? (
        <History
          {...modal}
          {...{ store, busy, error, write, showItem }}
          clearError={() => setError("")}
          batch={last?.sheet === "items" && last.batch.length > 1 ? last : null}
          close={() => setModal(null)}
        />
      ) : modal?.sheet === "preview" ? (
        <Modal heading="Review undo" close={() => setModal(null)} busy={busy}>
          <UndoPreview
            {...{ store, busy, error }}
            entry={modal.entry}
            cancel={() => setModal(null)}
            confirm={async () => {
              if (await write(modal.entry.batch, modal.entry.sheet, true)) setModal(null);
            }}
          />
        </Modal>
      ) : (
        modal && (
          <Editor
            {...{ modal, busy, error, write, vendors }}
            items={tables.items}
            close={() => setModal(null)}
          />
        )
      )}
    </div>
  );
}
