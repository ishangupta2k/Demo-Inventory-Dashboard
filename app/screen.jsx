"use client";
// Client-side version of the production screen.tsx: same tabs and data, read from
// the in-memory demo store instead of Postgres.
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveLinks, stores } from "@/lib/ordering.mjs";
import * as db from "@/lib/demo-store.mjs";
import Workbook from "./workbook";
import Intro from "./intro";

export default function Screen() {
  const params = useSearchParams(),
    master = usePathname().startsWith("/master-list");
  const [, setTick] = useState(0);
  const store = stores.includes(params.get("store")) ? params.get("store") : stores[0];
  const meta = db.info(store);
  const known = db.loadRows(store, "vendors").some((v) => v.vendor === params.get("vendor"));
  const vendor = master || !known ? "" : params.get("vendor");
  const tab = master
    ? ["items", "links", "vendors", "inactive"].includes(params.get("tab")) ? params.get("tab") : "items"
    : vendor ? "review" : "home";
  const data = { vendors: [], items: [], links: [], orders: [], notes: [], gaps: [] };
  data.vendors = tab === "home" ? db.orderDirectory(store) : tab === "inactive" ? [] : db.loadRows(store, "vendors");
  if (tab === "inactive") data.items = db.inactiveSellers(store);
  else if (master && tab !== "vendors") {
    data.items = tab === "items" ? db.masterItems(store) : db.loadRows(store, "items");
    data.links = resolveLinks(data.items, db.loadRows(store, "links"));
  } else if (vendor) {
    data.orders = db.loadRows(store, "orders", vendor);
    data.notes = db.loadRows(store, "notes", vendor);
  }
  return (
    <>
      {tab === "home" && <Intro />}
      <Workbook
        key={[store, vendor, tab].join("/")}
        refresh={() => setTick((t) => t + 1)}
        canSync={false}
        admin
        {...{ store, vendor, tab, data, meta }}
      />
    </>
  );
}
