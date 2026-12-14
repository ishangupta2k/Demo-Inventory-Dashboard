"use client";
import dynamic from "next/dynamic";
// Dates and edits live in the browser, so skip server rendering.
export default dynamic(() => import("./screen"), { ssr: false });
