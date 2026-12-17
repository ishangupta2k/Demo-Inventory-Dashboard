"use client";
import Link from "next/link";
import { salesTrend, masterStats } from "@/lib/demo-store.mjs";

const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] || 0), 0);
const signed = (n) => (n > 0 ? "+" : "") + n;
const shortDate = (iso, back) =>
  new Date(Date.parse(iso) - back * 86400000).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });

function Tiles({ tiles }) {
  return (
    <div className="tiles">
      {tiles.map(([label, value, note, tone]) => (
        <div key={label} className={"tile " + (tone || "")}>
          <span>{label}</span>
          <b>{value}</b>
          {note && <small>{note}</small>}
        </div>
      ))}
    </div>
  );
}

// Axis from a rounded floor below the data to a rounded ceiling above it.
const bounds = (days) => [Math.floor((Math.min(...days) * 0.8) / 10) * 10, Math.ceil(Math.max(...days) / 10) * 10];
const path = (vals, [lo, hi]) =>
  vals.map((v, i) => (i ? "L" : "M") + ((i / 27) * 300).toFixed(1) + " " + (100 - ((v - lo) / (hi - lo || 1)) * 100).toFixed(1)).join("");

function Trend({ days, mini = false }) {
  const range = bounds(days),
    line = path(days, range);
  const avg = days.map((_, i) => {
    const w = days.slice(Math.max(0, i - 6), i + 1);
    return w.reduce((a, b) => a + b, 0) / w.length;
  });
  return (
    <svg className={"trend" + (mini ? " mini" : "")} viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden>
      {!mini && [25, 50, 75].map((g) => <line key={g} x1="0" x2="300" y1={g} y2={g} />)}
      <path className="area" d={line + "L300 100L0 100Z"} />
      <path className={mini ? "line" : "daily"} d={line} />
      {!mini && <path className="line" d={path(avg, range)} />}
    </svg>
  );
}

function SalesPanel({ store, date }) {
  const days = salesTrend(store),
    recent = days.slice(14).reduce((a, b) => a + b, 0),
    prior = days.slice(0, 14).reduce((a, b) => a + b, 0);
  const change = prior ? Math.round(((recent - prior) / prior) * 100) : 0;
  return (
    <section className="panel">
      <header>
        <h3>Units sold · last 28 days</h3>
        <span className="legend">
          <i className="ghost" /> Daily <i /> 7-day average
        </span>
        <span className={change < 0 ? "up down" : "up"}>{signed(change)}% vs prior 14 days</span>
      </header>
      <div className="chart">
        <div className="axis">
          {bounds(days).reverse().map((v) => (
            <span key={v}>{v}</span>
          ))}
        </div>
        <Trend days={days} />
      </div>
      <div className="dates">
        <span>{shortDate(date, 27)}</span>
        <span>{shortDate(date, 0)}</span>
      </div>
    </section>
  );
}

export function HomeBoard({ store, vendors, meta }) {
  const final = sum(vendors, "final"),
    suggested = sum(vendors, "suggested"),
    blocked = sum(vendors, "blocked");
  const peak = Math.max(1, ...vendors.map((v) => Math.max(v.final, v.suggested)));
  return (
    <div className="board">
      <Tiles
        tiles={[
          ["Cases to order", final, suggested + " suggested by the model", "accent"],
          ["Vendors ordering", vendors.filter((v) => v.final > 0).length + " / " + vendors.length, "with a case on order"],
          ["Order lines", sum(vendors, "lines"), sum(vendors, "adjusted") + " adjusted by staff"],
          ["Net staff change", signed(final - suggested), "cases vs the suggestion"],
          ["Blocked items", blocked, blocked ? "missing a case size" : "nothing blocked", blocked ? "warn" : ""],
        ]}
      />
      <div className="panels">
        <section className="panel">
          <header>
            <h3>Cases by vendor</h3>
            <span className="legend">
              <i className="ghost" /> Suggested <i /> Final
            </span>
          </header>
          {[...vendors]
            .sort((a, b) => b.final - a.final)
            .map((v) => (
              <Link key={v.vendor} className="hbar" href={"/?store=" + store + "&vendor=" + encodeURIComponent(v.vendor)}>
                <span>{v.vendor}</span>
                <span className="track">
                  <i className="ghost" style={{ width: (v.suggested / peak) * 100 + "%" }} />
                  <i style={{ width: (v.final / peak) * 100 + "%" }} />
                </span>
                <b>{v.final}</b>
              </Link>
            ))}
        </section>
        <SalesPanel store={store} date={meta.date} />
      </div>
    </div>
  );
}

export function VendorStrip({ store, vendor, orders }) {
  const adjusted = orders.filter((o) => o.adjustment).length,
    blocked = orders.filter((o) => o.blocked).length;
  return (
    <div className="board strip">
      <Tiles
        tiles={[
          ["Order lines", orders.length, orders.filter((o) => o.final > 0).length + " with a case ordered"],
          ["Suggested", sum(orders, "suggested"), "cases"],
          ["Final", sum(orders, "final"), "cases", "accent"],
          ["Adjusted", adjusted, adjusted === 1 ? "line" : "lines"],
          ["Blocked", blocked, blocked ? "missing a case size" : "none", blocked ? "warn" : ""],
        ]}
      />
      <div className="tile spark">
        <span>Units sold · 28 days</span>
        <Trend days={salesTrend(store, vendor)} mini />
      </div>
    </div>
  );
}

export function MasterStrip({ store }) {
  const s = masterStats(store);
  return (
    <div className="board strip">
      <Tiles
        tiles={[
          ["Items", s.items, s.active + " active"],
          ["Need a vendor", s.needsVendor, "placeholder vendor", s.needsVendor ? "warn" : ""],
          ["Need attention", s.attention, "can't be ordered yet", s.attention ? "warn" : ""],
          ["Linked packs", s.links, s.linkIssues + " failing Link Check", s.linkIssues ? "warn" : ""],
          ["Inactive but selling", s.inactive, "last 14 days"],
          ["Edited items", s.edited, "see Change history", "accent"],
        ]}
      />
    </div>
  );
}
