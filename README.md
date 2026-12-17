# Purchase Orders: Live Demo

**[Open the live demo](https://demo-inventory-dashboard.vercel.app/)**. Nothing to download or sign into.

This is a public copy of the ordering system I built for a two-store retail business. Each morning the real system reads every store's sales and inventory, works out how many cases to order from about 20 vendors across 5,000+ products, and puts the orders in front of staff for review. It replaced roughly 6 hours a day of manual ordering.

The demo runs the same screens and the same order math on made-up data for two stores, entirely in your browser. You can edit anything, and a refresh resets it.

![Vendor order review](screenshots/demo-review.png)

## What to try

1. Open a vendor. **Review Order** shows each suggested order and the sales, stock and target behind it.
2. Type into **Adjustments** or **Remarks**. **Final Order** and the vendor totals update right away. Copy and paste a block of cells like a spreadsheet.
3. In **G & J Pepsi Co**, one item has no case size, so it can't be ordered. Click **+ Add** to fix it.
4. Under **Master List**, check **Linked Scan Codes**, where **Link Check** flags a pack linked to a barcode that no longer exists. Then open **Change history** to see who changed what, and undo any edit.
5. Switch stores from the menu at top left. Each store keeps its own vendors, schedules and orders.

![Change history with undo](screenshots/demo-history.png)

## How orders are calculated

**Recalculate** updates orders for all active vendors using these formulas for each item.

```text
target units    = units sold in the sales window / window days × target days
suggested cases = round up((target units − inventory credit × stock on hand) / case size)
final cases     = suggested cases + staff adjustment (never below zero)
```

- Items that sold less than one unit, or have no case size, get no suggestion. A missing case size is flagged for someone to fix.
- **Linked packs.** A store may sell a 12-pack and the single can separately but only order the 12-pack. Single sales are converted into packs and added to the pack's demand. If the pack shows no stock, the singles on hand count toward it instead.
- Each vendor has its own sales window, target days and inventory credit. The production system also uses the schedule shown in the Vendors tab.

## How it's built

| | |
| --- | --- |
| App | Next.js 16, React 19, plain CSS |
| Order math | [`lib/ordering.mjs`](lib/ordering.mjs) |
| Screens | [`app/workbook.jsx`](app/workbook.jsx) and [`app/grid.jsx`](app/grid.jsx), with KPI tiles and charts in [`app/dashboard.jsx`](app/dashboard.jsx) (plain SVG and CSS) |
| Data | [`lib/demo-store.mjs`](lib/demo-store.mjs) keeps sample data, edits and change history in browser memory |
| Tests | `npm test` (Node's built-in test runner) |
| Hosting | Vercel, static. No server, database or accounts. |

The production version adds what a real business needs: employee logins limited to their own store, a scheduled job that loads each store's reports every morning, and Excel purchase orders published to a shared drive with every file checked after upload.

## Run it locally

```sh
npm install
npm run dev
```

All product names, vendors, barcodes, sales and inventory here are made up or sample data. No real business data is included.
