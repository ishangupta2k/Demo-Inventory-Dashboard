"use client";
import { useState, useMemo, useRef, useEffect } from "react";
import { noVendorFor, departmentLabel } from "@/lib/ordering.mjs";

export function Icon({ name, size = 17 }) {
  const paths = {
    search: "M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 1 1 0 15Zm5.5-2 5 5",
    file: "M5 2h10l4 4v16H5z M14 2v5h5 M8 11h8 M8 15h8 M8 19h8 M11 11v8",
    clock: "M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20Zm0-15v5l4 2",
    edit: "M15 5l4 4 M4 20l4-1L21 6l-3-3L5 16z",
    arrow: "M9 6l6 6-6 6",
    back: "M20 12H4m6-6-6 6 6 6",
    undo: "M9 5l-6 6 6 6 M3 11h11a6 6 0 0 1 6 6v2",
    filter: "M3 4h18l-7 8v6l-4 2v-8z",
    plus: "M4 12h16M12 4v16",
  };
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
const fmt = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });
export const label = (v) => (typeof v === "boolean" ? (v ? "Yes" : "No") : v == null ? "" : String(v));
const show = (r, c) => (c.format ? c.format(r[c.key], r) : label(r[c.key]));
function Filter({ column, values, selected, sort, apply, close, position }) {
  const [search, setSearch] = useState("");
  const [choice, setChoice] = useState(() => new Set(selected ?? values));
  const matching = values.filter((v) => v.toLowerCase().includes(search.toLowerCase()));
  const ref = useRef(null);
  useEffect(() => {
    const off = (e) => {
      if (!ref.current?.contains(e.target)) close();
    };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [close]);
  function toggle(list, checked) {
    const s = new Set(choice);
    for (const v of list) {
      if (checked) s.add(v);
      else s.delete(v);
    }
    setChoice(s);
  }
  return (
    <section
      ref={ref}
      role="dialog"
      aria-label={"Filter " + column.title}
      className="filter-menu"
      style={position}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="bar">
        <button onClick={() => sort(1)}>↑ {column.num ? "Smallest" : "A to Z"}</button>
        <button onClick={() => sort(-1)}>↓ {column.num ? "Largest" : "Z to A"}</button>
      </div>
      <input
        autoFocus
        type="search"
        className="input"
        value={search}
        placeholder={"Search " + column.title.toLowerCase()}
        onChange={(e) => setSearch(e.target.value)}
      />
      <label>
        <input
          type="checkbox"
          checked={!!matching.length && matching.every((v) => choice.has(v))}
          onChange={(e) => toggle(matching, e.target.checked)}
        />
        Select all{search ? " matches" : ""}
      </label>
      <div className="choices">
        {matching.slice(0, 300).map((v) => (
          <label key={v}>
            <input
              type="checkbox"
              checked={choice.has(v)}
              onChange={(e) => toggle([v], e.target.checked)}
            />
            {v || "(Blanks)"}
          </label>
        ))}
        {matching.length > 300 && <small>Search to narrow {matching.length} values.</small>}
      </div>
      <div className="bar">
        <button
          className="primary"
          onClick={() =>
            apply(
              search
                ? matching.filter((v) => choice.has(v))
                : choice.size === values.length
                  ? null
                  : [...choice],
            )
          }
        >
          Apply
        </button>
        <button onClick={() => apply(null)}>Clear</button>
        <button onClick={close}>Cancel</button>
      </div>
    </section>
  );
}
export function SelectOptions({ column, row, value, inline = false }) {
  const { options, itemVendor } = column;
  const choice = itemVendor ? noVendorFor(row.department) : null;
  return (
    <>
      {!options.includes(value) && value !== choice && (
        <option hidden={itemVendor && departmentLabel(value)} disabled={inline} value={value}>
          {value || "Choose…"}
        </option>
      )}
      {options.map((v) => (
        <option key={v}>{v}</option>
      ))}
      {choice && <option>{choice}</option>}
    </>
  );
}
function CellEditor({ row, column, finish, move }) {
  const done = useRef(false);
  function commit(el, cancel = false, dir) {
    if (done.current) return;
    done.current = true;
    finish(cancel ? null : el.value);
    if (dir) move(...dir);
  }
  const props = {
    autoFocus: true,
    defaultValue: label(row[column.key]),
    "aria-label": column.title,
    onBlur: (e) => commit(e.target),
    onKeyDown: (e) => {
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const step = e.shiftKey ? -1 : 1;
        commit(
          e.target,
          e.key === "Escape",
          e.key === "Enter" ? [step, 0] : e.key === "Tab" ? [0, step] : null,
        );
      }
    },
  };
  return column.options ? (
    <select {...props} onChange={(e) => commit(e.target)}>
      <SelectOptions column={column} row={row} value={label(row[column.key])} inline />
    </select>
  ) : (
    <input
      {...props}
      type={column.date ? "date" : "text"}
      inputMode={column.num ? "decimal" : "text"}
      onFocus={(e) => e.target.select()}
    />
  );
}
export default function Grid({
  onMissing,
  resetQuick,
  initialQuery = "",
  quick,
  store,
  columns,
  rows,
  initialSort = "description",
  descending = false,
  searchHint,
  children,
  toolbarEnd,
  open,
  edit,
  inspect,
  write,
  undo,
  footer,
  home = false,
  paginate = true,
}) {
  const [q, setQ] = useState(initialQuery),
    [sort, setSort] = useState([initialSort, descending ? -1 : 1]),
    [filters, setFilters] = useState({});
  const [menu, setMenu] = useState(null),
    [sizes, setSizes] = useState({});
  const [cell, setCell] = useState(null),
    [selection, setSelection] = useState(null),
    [page, setPage] = useState(0),
    [error, setError] = useState("");
  const table = useRef(null),
    selecting = useRef(false);
  const sizesPx = columns.map((c) => sizes[c.key] ?? c.width);
  const [previousQuick, setPreviousQuick] = useState(quick);
  if (quick !== previousQuick) {
    setPreviousQuick(quick);
    setPage(0);
    setSelection(null);
  }
  const storageKey = "vendor-list-" + store;
  useEffect(() => {
    if (!home) return;
    const frame = requestAnimationFrame(() => {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        sessionStorage.removeItem(storageKey);
        const saved = JSON.parse(raw);
        setQ(saved.q);
        setSort(saved.sort);
        setFilters(Object.fromEntries(saved.filters.map(([k, v]) => [k, new Set(v)])));
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [home, storageKey]);
  function openVendor(r) {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ q, sort, filters: Object.entries(filters).map(([k, v]) => [k, [...v]]) }),
    );
    open(r);
  }
  const text = q.toLowerCase().trim();
  const base = useMemo(
    () => rows.filter((r) => !text || columns.some((c) => show(r, c).toLowerCase().includes(text))),
    [rows, text, columns],
  );
  const matches = (r, except) =>
    columns.every((c) => c.key === except || !filters[c.key] || filters[c.key].has(show(r, c)));
  const sorted = base
    .filter((r) => matches(r))
    .sort((a, b) => {
      const [key, dir] = sort;
      const x = a[key],
        y = b[key];
      if (x == null || x === "") return y == null || y === "" ? 0 : 1;
      if (y == null || y === "") return -1;
      return (typeof x === "number" ? x - y : fmt.compare(String(x), String(y))) * dir;
    });
  const per = 100,
    max = paginate ? Math.max(0, Math.ceil(sorted.length / per) - 1) : 0,
    p = Math.min(page, max),
    visible = max > 0 ? sorted.slice(p * per, (p + 1) * per) : sorted;
  const totalWidth = sizesPx.reduce((a, b) => a + b, 0);
  const peaks = Object.fromEntries(
    columns.filter((c) => c.bar).map((c) => [c.key, Math.max(1, ...rows.map((r) => r[c.key] || 0))]),
  );
  function filter(c, e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const position = {
      top: Math.max(4, Math.min(rect.bottom + 3, window.innerHeight - 400)),
      left: Math.max(4, Math.min(rect.left, window.innerWidth - 305)),
    };
    const values = [...new Set(base.filter((r) => matches(r, c.key)).map((r) => show(r, c)))].sort(
      fmt.compare,
    );
    setMenu({ column: c, position, values });
  }
  function resize(e, i) {
    e.preventDefault();
    e.stopPropagation();
    const x = e.clientX,
      w = sizesPx[i];
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) =>
      setSizes((s) => ({ ...s, [columns[i].key]: Math.max(74, w + ev.clientX - x) }));
    el.onlostpointercapture = () => {
      el.onpointermove = null;
    };
  }
  function focus(y, x) {
    const td = table.current?.querySelector('[data-cell="' + y + "-" + x + '"]');
    if (td) {
      td.focus({ preventScroll: true });
      td.scrollIntoView({ block: "nearest", inline: "nearest" });
      setSelection([y, x, y, x]);
    }
  }
  function bounds(y, x) {
    const [a, b, c, d] = selection ?? [y, x, y, x];
    return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
  }
  function copy(e) {
    if (!selection || cell) return;
    const [a, b, c, d] = bounds();
    e.preventDefault();
    e.clipboardData.setData(
      "text/plain",
      visible
        .slice(a, c + 1)
        .map((r) =>
          columns
            .slice(b, d + 1)
            .map((col) => show(r, col))
            .join("\t"),
        )
        .join("\n"),
    );
  }
  function paste(e, y, x) {
    if (!write) return;
    if (cell && e.target.tagName === "INPUT" && !/[\n\t]/.test(e.clipboardData.getData("text/plain")))
      return;
    e.preventDefault();
    e.stopPropagation();
    setError("");
    const values = e.clipboardData
      .getData("text/plain")
      .replace(/\r/g, "")
      .replace(/\n$/, "")
      .split("\n")
      .map((s) => s.split("\t"));
    const rect = bounds(y, x);
    const [a, b, c, d] =
      y >= rect[0] && x >= rect[1] && y <= rect[2] && x <= rect[3] ? rect : [y, x, y, x];
    if (values.length === 1 && values[0].length === 1 && (c > a || d > b)) {
      const v = values[0][0];
      values.length = 0;
      for (let j = a; j <= c; j++) values.push(Array(d - b + 1).fill(v));
    }
    const updates = [];
    for (const [i, line] of values.entries()) {
      if (!visible[a + i])
        return setError(`Paste exceeds the visible ${paginate ? "page" : "rows"}. No cells changed.`);
      const fields = {};
      for (const [j, v] of line.entries()) {
        const col = columns[b + j];
        if (!col?.editable)
          return setError((col?.title ?? "That column") + " is read-only. No cells changed.");
        fields[col.key] = v;
      }
      updates.push({ row: visible[a + i], values: fields });
    }
    setCell(null);
    write(updates);
    setSelection(null);
  }
  function keyboard(e, r, c, y, x) {
    const key = e.key;
    const dir = {
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
      Tab: [0, e.shiftKey ? -1 : 1],
    }[key];
    if (dir) {
      e.preventDefault();
      focus(y + dir[0], x + dir[1]);
    }
    if ((key === "Enter" || key === "F2") && c.editable) {
      e.preventDefault();
      setCell([r.id, c.key]);
    }
    if (key === "Enter" && open) openVendor(r);
  }
  return (
    <>
      <div className="tools">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            placeholder={searchHint || "Search by name, scan code or SKU"}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
              setSelection(null);
            }}
          />
        </label>
        {children}
        {(!home || q || Object.keys(filters).length > 0) && (
          <button
            className="bare"
            onClick={() => {
              resetQuick();
              setFilters({});
              setQ("");
              setPage(0);
              setSelection(null);
            }}
          >
            Clear filters
          </button>
        )}
        {undo && (
          <button onClick={undo}>
            <Icon name="undo" />
            Review undo…
          </button>
        )}
        {error && <span role="alert">{error}</span>}
        {toolbarEnd}
      </div>
      <div
        className={"gridbox " + (home ? "directory" : "")}
        ref={table}
        onCopy={copy}
        onPointerUp={() => (selecting.current = false)}
        onPointerLeave={() => (selecting.current = false)}
      >
        <table className="sheet" style={{ width: totalWidth, minWidth: "100%" }}>
          <colgroup>
            {columns.map((c, i) => (
              <col key={c.key} style={{ width: sizesPx[i] }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={c.key} className={filters[c.key] ? "filtered" : ""}>
                  <div>
                    <button
                      className="sort"
                      onClick={() => {
                        setPage(0);
                        setSort([c.key, sort[0] === c.key ? -sort[1] : 1]);
                        setSelection(null);
                      }}
                    >
                      {c.title}
                      {sort[0] === c.key && (sort[1] === 1 ? " ↑" : " ↓")}
                    </button>
                    <button
                      className="filter"
                      aria-label={"Filter " + c.title}
                      onClick={(e) => filter(c, e)}
                    >
                      {filters[c.key] ? <Icon name="filter" size={15} /> : "▾"}
                    </button>
                  </div>
                  <span className="grip" onPointerDown={(e) => resize(e, i)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, y) => (
              <tr key={r.id} onClick={open ? () => openVendor(r) : undefined}>
                {columns.map((c, x) => {
                  const editing = cell?.[0] === r.id && cell?.[1] === c.key,
                    value = show(r, c);
                  const [a, b, k, d] = bounds(y, x);
                  const selected = selection && y >= a && x >= b && y <= k && x <= d;
                  return (
                    <td
                      key={c.key}
                      data-cell={y + "-" + x}
                      tabIndex={0}
                      title={String(value)}
                      style={c.bar ? { "--bar": ((r[c.key] || 0) / peaks[c.key]) * 100 + "%" } : undefined}
                      className={[
                        c.bar ? "databar" : "",
                        c.num ? "num" : "",
                        c.key,
                        c.editable ? "editable" : "",
                        c.warn?.(r) ? "missing" : "",
                        editing ? "editing" : "",
                        selected ? "selected" : "",
                        c.key === "check" && r.check < 0 ? "negative" : "",
                      ].join(" ")}
                      onPointerDown={(e) => {
                        if (!editing && !open) {
                          selecting.current = e.pointerType === "mouse";
                          setSelection(
                            e.shiftKey && selection ? [selection[0], selection[1], y, x] : [y, x, y, x],
                          );
                        }
                      }}
                      onPointerEnter={(e) => {
                        if (selecting.current && e.buttons === 1)
                          setSelection((s) => (s ? [s[0], s[1], y, x] : null));
                      }}
                      onPaste={(e) => paste(e, y, x)}
                      onKeyDown={(e) => keyboard(e, r, c, y, x)}
                      onClick={(e) => {
                        if (c.editable && !editing && !e.shiftKey && a === k && b === d)
                          setCell([r.id, c.key]);
                      }}
                    >
                      {onMissing && c.missingAction && c.warn(r) ? (
                        <button
                          className="add-qty"
                          aria-label={c.missingAction + " for " + r.description}
                          onClick={() => onMissing(r)}
                        >
                          + Add
                        </button>
                      ) : editing ? (
                        <CellEditor
                          row={r}
                          column={c}
                          move={(dy, dx) => focus(y + dy, x + dx)}
                          finish={(v) => {
                            setCell(null);
                            if (v != null && v !== label(r[c.key]))
                              write([{ row: r, values: { [c.key]: v } }]);
                          }}
                        />
                      ) : (
                        <>
                          {home && x === 0 && <Icon name="file" size={18} />}
                          {inspect && r.hasChanges && c.key === "description" && (
                            <button
                              className="pencil"
                              aria-label={"Item history " + value}
                              title="Item history"
                              onClick={() => inspect(r)}
                            >
                              <Icon name="clock" size={16} />
                            </button>
                          )}
                          {edit && ["description", "packName"].includes(c.key) && (
                            <button
                              className="pencil"
                              aria-label={
                                (c.key === "packName" ? "Edit link " : "Correct item ") + value
                              }
                              onClick={() => edit(r)}
                            >
                              <Icon name="edit" size={16} />
                            </button>
                          )}
                          {value}
                          {home && x === columns.length - 1 && <Icon name="arrow" size={16} />}
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!sorted.length && <p className="empty">No matching items</p>}
        {footer}
      </div>
      <div className="foot">
        <span>
          {sorted.length.toLocaleString("en-US")} {home ? "vendors" : "rows"}
          {sorted.length !== rows.length ? " of " + rows.length.toLocaleString("en-US") : ""}
        </span>
        {max > 0 && (
          <>
            <button
              disabled={!p}
              onClick={() => {
                setPage(p - 1);
                setSelection(null);
                table.current.scrollTop = 0;
              }}
            >
              Previous
            </button>
            <span>
              {p + 1} / {max + 1}
            </span>
            <button
              disabled={p >= max}
              onClick={() => {
                setPage(p + 1);
                setSelection(null);
                table.current.scrollTop = 0;
              }}
            >
              Next
            </button>
          </>
        )}
        {columns.some((c) => c.key === "final") && (
          <strong>Final cases &nbsp; {sorted.reduce((s, r) => s + r.final, 0)}</strong>
        )}
      </div>
      {menu && (
        <Filter
          {...menu}
          selected={filters[menu.column.key]}
          close={() => setMenu(null)}
          sort={(dir) => {
            setSort([menu.column.key, dir]);
            setPage(0);
            setMenu(null);
            setSelection(null);
          }}
          apply={(list) => {
            const next = { ...filters };
            if (list) next[menu.column.key] = new Set(list);
            else delete next[menu.column.key];
            setFilters(next);
            setMenu(null);
            setPage(0);
            setSelection(null);
          }}
        />
      )}
    </>
  );
}
