"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { stores } from "@/lib/ordering.mjs";

export default function Nav() {
  const path = usePathname(),
    params = useSearchParams(),
    router = useRouter();
  const store = stores.includes(params.get("store") ?? "") ? params.get("store")! : stores[0];
  const master = path.startsWith("/master-list");
  return (
    <>
      <select
        className="store"
        aria-label="Switch store"
        value={store}
        onChange={(e) => router.push((master ? "/master-list/" : "/") + "?store=" + e.target.value)}
      >
        {stores.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <nav>
        <Link href={"/?store=" + store} className={path === "/" ? "on" : ""}>
          Purchase Orders
        </Link>
        <Link href={"/master-list/?store=" + store} className={master ? "on" : ""}>
          Master List
        </Link>
      </nav>
      <span className="spacer" />
    </>
  );
}
