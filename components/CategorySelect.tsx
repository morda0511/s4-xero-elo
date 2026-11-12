"use client";

import { useRouter } from "next/navigation";

/** Dropdown-Version des Themenfilters (auf dem Handy statt der Knopfreihe). */
export function CategorySelect({ value, options, base }: { value: string; options: string[]; base: string }) {
  const router = useRouter();
  return (
    <select
      className="cat-select"
      value={value}
      aria-label="Thema wählen"
      onChange={(e) => router.push(e.target.value ? `${base}?cat=${encodeURIComponent(e.target.value)}` : base, { scroll: false })}
    >
      <option value="">Alle</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
