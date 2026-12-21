"use client";

export function SizePicker({ sizes, value, onPick }: { sizes: string[]; value: string; onPick: (size: string) => void }) {
  return (
    <div className="row" role="group" aria-label="Size">
      {sizes.map((size) => (
        <button key={size} type="button" className="size" aria-pressed={size === value} onClick={() => onPick(size)}>{size}</button>
      ))}
    </div>
  );
}
