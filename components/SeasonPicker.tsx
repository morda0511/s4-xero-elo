"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Season } from "@/lib/types";

export function SeasonPicker({ seasons, current }: { seasons: Season[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  if (!seasons.length) return null;
  return (
    <select
      aria-label="Saison"
      value={current}
      onChange={(e) => {
        const p = new URLSearchParams(params.toString());
        p.set("season", e.target.value);
        router.push(`${pathname}?${p.toString()}`);
      }}
    >
      {[...seasons].reverse().map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
          {s.endsAt ? "" : " (laufend)"}
        </option>
      ))}
      <option value="all">Allzeit</option>
    </select>
  );
}
