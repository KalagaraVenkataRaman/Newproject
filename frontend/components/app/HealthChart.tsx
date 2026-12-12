"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CountItem } from "@/types";

const STATUS_COLORS: Record<string, string> = {
  completed: "#2d663c",
  uncertain: "#d9b24a",
  rejected: "#b98d5c",
  failed: "#b42318",
  processing: "#5c9d6c",
};

export function StatusChart({ data }: { data: CountItem[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label={`Reports by result: ${data.map((d) => `${d.label} ${d.count}`).join(", ")}`}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e7e1" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#56635a" }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#56635a" }} />
          <Tooltip cursor={{ fill: "#f0f7f1" }} contentStyle={{ borderRadius: 12, border: "1px solid #e5e7e1", fontSize: 13 }} />
          <Bar dataKey="count" name="Reports" radius={[8, 8, 0, 0]} maxBarSize={48}>
            {data.map((d) => <Cell key={d.key} fill={STATUS_COLORS[d.key] ?? "#3d7f4e"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
