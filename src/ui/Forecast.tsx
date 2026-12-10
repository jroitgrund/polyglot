import { type CSSProperties, useMemo } from "react";
import "./screens.css";
import { Group } from "./screens.tsx";
import type { ForecastDay } from "./types.ts";

export function Forecast({ days }: Readonly<{ days: readonly ForecastDay[] }>) {
  const max = Math.max(1, ...days.map((day) => day.due));
  return (
    <Group>
      <div className="scr-forecast">
        {days.map((day) => (
          <ForecastBar key={day.label} day={day} max={max} />
        ))}
      </div>
    </Group>
  );
}

function ForecastBar({ day, max }: Readonly<{ day: ForecastDay; max: number }>) {
  const height = useMemo(
    (): CSSProperties => ({ height: `${String((day.due / max) * 100)}%` }),
    [day.due, max],
  );
  return (
    <div className="scr-day">
      <span>{day.due}</span>
      <span className="scr-day-track">
        <span className="scr-day-bar" style={height} />
      </span>
      <span>{day.label}</span>
    </div>
  );
}
