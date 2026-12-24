import { useEffect, useRef, useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

export function useDismiss(
  open: boolean,
  ref: React.RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    if (!open) return;
    function down(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, ref, onClose]);
}

export function SelectButton<T extends string | number = string>({
  label,
  value,
  options,
  open,
  onToggle,
  active,
  className,
}: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  open: boolean;
  onToggle: () => void;
  active?: boolean;
  className?: string;
}) {
  const current =
    options.find((o) => o.value === value)?.label ?? String(value);
  return (
    <button
      type="button"
      className={
        "select-trigger" +
        (active ? " active" : "") +
        (open ? " open" : "") +
        (className ? " " + className : "")
      }
      aria-label={label}
      aria-expanded={open}
      aria-haspopup="listbox"
      data-value={String(value)}
      onClick={onToggle}
    >
      <span className="select-text">{current}</span>
      <ChevronDown className="select-caret" size={15} aria-hidden="true" />
    </button>
  );
}

export function SelectTray<T extends string | number = string>({
  label,
  value,
  options,
  onChange,
  onClose,
}: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLElement>(".select-opt.active")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [label]);
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const buttons = [
      ...(ref.current?.querySelectorAll<HTMLButtonElement>(".select-opt") ??
        []),
    ];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const next =
      buttons[
        (i + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) %
          buttons.length
      ];
    next?.focus();
    next?.scrollIntoView({ block: "nearest", inline: "center" });
  }
  return (
    <div
      ref={ref}
      className="select-tray"
      role="listbox"
      aria-label={label + "选项"}
      onKeyDown={onKeyDown}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            type="button"
            role="option"
            key={String(o.value)}
            aria-selected={selected}
            data-value={String(o.value)}
            className={"select-opt" + (selected ? " active" : "")}
            onClick={() => {
              onChange(o.value);
              onClose();
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Select<T extends string | number = string>({
  label,
  value,
  options,
  onChange,
  active,
  className,
}: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  active?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(open, box, () => setOpen(false));
  return (
    <div
      ref={box}
      className={
        "select-field" +
        (open ? " open" : "") +
        (className ? " " + className : "")
      }
    >
      <SelectButton
        label={label}
        value={value}
        options={options}
        open={open}
        active={active}
        onToggle={() => setOpen((o) => !o)}
      />
      {open && (
        <SelectTray
          label={label}
          value={value}
          options={options}
          onChange={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

export function Stepper({
  label,
  value,
  min = 1,
  max = 8,
  unit = "人份",
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={"减少" + label}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus size={14} />
      </button>
      <span className="stepper-val">
        {value}
        {unit}
      </span>
      <button
        type="button"
        aria-label={"增加" + label}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
