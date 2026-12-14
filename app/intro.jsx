"use client";
import { useState } from "react";

// Short orientation for first-time visitors. Hidden for the rest of the visit once closed.
export default function Intro() {
  const [open, setOpen] = useState(() => !sessionStorage.getItem("intro-closed"));
  if (!open) return null;
  return (
    <section className="intro">
      <div className="bar">
        <h2>How this works</h2>
        <span className="spacer" />
        <button
          className="bare"
          aria-label="Close"
          onClick={() => {
            sessionStorage.setItem("intro-closed", "1");
            setOpen(false);
          }}
        >
          ✕
        </button>
      </div>
      <p>
        Every morning this system reads each store&apos;s sales and inventory, works out how many cases to
        order from each vendor, and lays it out for staff to review. This copy runs on made-up data for
        two stores. Everything is editable, and a refresh puts it back the way it was.
      </p>
      <ol>
        <li>Open a vendor below. <b>Review Order</b> shows each suggestion and the numbers behind it.</li>
        <li>Type into <b>Adjustments</b> or <b>Remarks</b>. <b>Final Order</b> updates right away.</li>
        <li>
          An orange cell means a problem that needs a person, such as a missing case size. Click{" "}
          <b>+ Add</b> to fix it.
        </li>
        <li>
          Check <b>Master List</b> for the item catalog, linked packs, vendor schedules, and a change
          history where any edit can be undone.
        </li>
      </ol>
    </section>
  );
}
