import type { CSSProperties } from 'react';

/** A range input drawn as a thick track, filled up to a round thumb (`.slider` in `index.css`). */
export default function Slider({ id, min, max, step, value, valueText, describedBy, disabled, onChange, className = '' }: {
  id: string;
  min: number;
  max: number;
  step: number;
  value: number;
  valueText?: string;
  describedBy?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
  className?: string;
}) {
  return (
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-valuetext={valueText}
      aria-describedby={describedBy}
      onChange={(event) => onChange(Number(event.target.value))}
      style={{ '--fill': (value - min) / (max - min) } as CSSProperties}
      className={`slider ${className}`}
    />
  );
}
