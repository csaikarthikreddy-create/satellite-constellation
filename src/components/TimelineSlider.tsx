"use client";

import { useMemo } from "react";

interface TimelineSliderProps {
  minYear: number;
  maxYear: number;
  value: number;
  onChange: (year: number) => void;
}

export function TimelineSlider({
  minYear,
  maxYear,
  value,
  onChange,
}: TimelineSliderProps) {
  const label = useMemo(() => `${value}`, [value]);

  return (
    <div className="pointer-events-auto rounded-xl border border-white/10 bg-black/60 px-5 py-4 backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between text-sm text-zinc-300">
        <span>Launch timeline</span>
        <span className="font-mono text-cyan-300">{label}</span>
      </div>
      <input
        aria-label="Filter satellites by launch year"
        className="timeline-slider w-full"
        max={maxYear}
        min={minYear}
        onChange={(event) => onChange(Number.parseInt(event.target.value, 10))}
        type="range"
        value={value}
      />
      <div className="mt-2 flex justify-between text-xs text-zinc-500">
        <span>{minYear}</span>
        <span>{maxYear}</span>
      </div>
    </div>
  );
}
