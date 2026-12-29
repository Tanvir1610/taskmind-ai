import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayActivity } from "@/lib/types";

const SERIES = [
  { key: "created", label: "Added", color: "var(--chart-created)" },
  { key: "completed", label: "Completed", color: "var(--chart-completed)" },
] as const;

/** "2026-12-29" is a calendar day. Adding a time stops it shifting to the day before. */
const dayName = (date: string, style: "short" | "long") =>
  new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: style,
    ...(style === "long" && { day: "numeric", month: "short" }),
  });

export function WeekChart({ days }: { days: DayActivity[] }) {
  return (
    <div>
      <ul className="mb-3 flex gap-5 text-sm text-muted">
        {SERIES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-2">
            <span className="size-3 rounded-sm" style={{ background: color }} aria-hidden />
            {label}
          </li>
        ))}
      </ul>
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={days}
            barGap={2}
            maxBarSize={18}
            margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="date"
              tickFormatter={(date: string) => dayName(date, "short")}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
              tickLine={false}
              axisLine={{ stroke: "var(--control)" }}
            />
            <YAxis
              allowDecimals={false}
              width={28}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
              tickLine={false}
              axisLine={false}
              domain={[0, (max: number) => Math.max(max, 4)]}
            />
            <Tooltip
              cursor={{ fill: "var(--sunken)" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const day = payload?.[0]?.payload as DayActivity | undefined;
                if (!active || !day) return null;
                return (
                  <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg">
                    <p className="font-semibold">{dayName(day.date, "long")}</p>
                    {SERIES.map(({ key, label, color }) => (
                      <p key={key} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-sm" style={{ background: color }} />
                        {label}: {day[key]}
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {SERIES.map(({ key, color }) => (
              <Bar key={key} dataKey={key} fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* The same numbers for screen readers, which cannot read the drawing. */}
      <div className="sr-only">
        <table>
          <caption>Tasks added and completed in the last 7 days</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Added</th>
              <th scope="col">Completed</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}>
                <th scope="row">{dayName(day.date, "long")}</th>
                <td>{day.created}</td>
                <td>{day.completed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
