import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";

export type PickerOption = {
  value: string;
  label: string;
  hint?: string;
};

/**
 * Custom TripsForge picker replacing native OS/Android <select> dialogs.
 * Renders a crisp bottom-sheet card on mobile and an anchored warm-stone
 * popover on desktop, matching our editorial design system everywhere.
 */
export function TripsForgePicker({
  value,
  options,
  onChange,
  title = "Choose an option",
  placeholder = "Select",
  leadingIcon,
  prefix,
  ariaLabel,
  className = "",
  compact = false,
}: {
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  title?: string;
  placeholder?: string;
  leadingIcon?: ReactNode;
  prefix?: string;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find(opt => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  const displayLabel = selected ? (prefix ? `${prefix}${selected.label}` : selected.label) : placeholder;

  return (
    <div ref={containerRef} className={`relative ${compact ? "inline-flex" : "w-full"}`}>
      <button
        type="button"
        aria-label={ariaLabel || title}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={event => {
          event.stopPropagation();
          setOpen(true);
        }}
        className={
          className ||
          (compact
            ? "inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#202b28]/16 bg-[#faf9f6] px-2.5 text-xs font-semibold text-[#17312b] transition-colors hover:border-[#17312b]"
            : "flex h-10 w-full items-center justify-between gap-2 rounded-full border border-[#202b28]/16 bg-[#faf9f6] px-3.5 text-xs font-semibold text-[#17312b] transition-colors hover:border-[#17312b]")
        }
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
          {leadingIcon}
          <span className="truncate">{displayLabel}</span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#52645b]" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1750] flex items-end justify-center bg-[#0c211d]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
            role="presentation"
            onClick={event => {
              event.stopPropagation();
              setOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel || title}
              onClick={event => event.stopPropagation()}
              className="flex max-h-[75dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#202b28]/12 bg-[#faf9f6] text-[#17312b] shadow-2xl sm:rounded-2xl"
            >
              {/* Drag indicator for mobile */}
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#202b28]/15 sm:hidden" />

              <div className="flex items-center justify-between gap-3 border-b border-[#202b28]/10 px-5 py-3.5">
                <h3 className="font-display text-xl tracking-[-.025em] text-[#17312b]">{title}</h3>
                <button
                  type="button"
                  aria-label="Close selector"
                  onClick={() => setOpen(false)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#202b28]/12 bg-[#fdfcf9] text-[#52645b] hover:border-[#17312b] hover:text-[#17312b]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div role="listbox" className="flex-1 overflow-y-auto p-2.5">
                {options.map(option => {
                  const active = option.value === value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelect(option.value)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors ${
                        active
                          ? "bg-[#17312b] text-[#faf9f6]"
                          : "text-[#202b28] hover:bg-[#efeee8]"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{option.label}</span>
                        {option.hint && (
                          <span
                            className={`mt-0.5 block truncate text-xs ${
                              active ? "text-white/75" : "text-[#66766e]"
                            }`}
                          >
                            {option.hint}
                          </span>
                        )}
                      </span>
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                          active
                            ? "border-[#e6d5b8] bg-[#e6d5b8] text-[#17312b]"
                            : "border-[#202b28]/20 text-transparent"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
