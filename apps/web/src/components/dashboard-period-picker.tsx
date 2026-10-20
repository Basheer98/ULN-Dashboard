"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

export function DashboardPeriodPicker({
  value,
  options,
}: {
  value: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleChange(next: string) {
    startTransition(() => {
      router.push(next === "this-month" ? "/dashboard" : `/dashboard?period=${encodeURIComponent(next)}`);
    });
  }

  return (
    <label className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
      <span>Showing</span>
      <select
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        disabled={pending}
        aria-busy={pending}
        className="w-full sm:w-auto sm:min-w-[200px]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
