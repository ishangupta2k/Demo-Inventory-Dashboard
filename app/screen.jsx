"use client";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveLinks, stores } from "@/lib/ordering.mjs";
import * as db from "@/lib/demo-store.mjs";
import Workbook from "./workbook";
import Intro from "./intro";

export default function Screen() {
  const params = useSearchParams();
  const master = usePathname().startsWith("/master-list");
  const [, setTick] = useState(0);
  const store = stores.includes(params.get("store")) ? params.get("store") : stores[0];
  const vendors = db.loadRows(store, "vendors");
  const vendor = master ? "" : vendors.find((v) => v.vendor === params.get("vendor"))?.vendor || "";
  const tab = master
    ? ["links", "vendors", "inactive"].includes(params.get("tab")) ? params.get("tab") : "items"
    : vendor ? "review" : "home";

  const book = { vendors, items: [], links: [], orders: [], notes: [] };
  if (tab === "home") book.vendors = db.orderDirectory(store);
  else if (tab === "inactive") book.items = db.inactiveSellers(store);
  else if (tab === "items" || tab === "links") {
    book.items = tab === "items" ? db.masterItems(store) : db.loadRows(store, "items");
    book.links = resolveLinks(book.items, db.loadRows(store, "links"));
  } else if (vendor) {
    book.orders = db.loadRows(store, "orders", vendor);
    book.notes = db.loadRows(store, "notes", vendor);
  }

  return (
    <>
      {tab === "home" && <Intro />}
      <Workbook
        key={[store, vendor, tab].join("/")}
        refresh={() => setTick((t) => t + 1)}
        meta={db.info(store)}
        {...{ store, vendor, tab, book }}
      />
    </>
  );
}
