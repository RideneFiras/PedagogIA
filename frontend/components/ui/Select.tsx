"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { FieldError } from "./FieldError";

/* ─────────────────────────────────────────────────────────────────────────────
 * <Select> — custom dark-themed dropdown that mirrors the native <select> API
 * so wave-2 leaf agents can swap mechanically.
 *
 * - Desktop (≥ 640 px): anchored popover below the trigger.
 * - Mobile (< 640 px):  framer-motion bottom-sheet with dimmed overlay.
 * - Trigger reuses `.input` so visual parity with the rest of the form is free.
 *   Error state is delegated to `[aria-invalid="true"]` from globals.css — we
 *   do NOT restyle borders/rings here.
 * ────────────────────────────────────────────────────────────────────────── */

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
  description?: string;
};

export type SelectProps<T extends string = string> = {
  value: T | null;
  onChange: (value: T | null) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  name?: string;
  id?: string;
  className?: string;
};

const MOBILE_BREAKPOINT = "(max-width: 639px)";

/** Small inline hook — kept here to avoid adding a new file/dep. */
function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia(MOBILE_BREAKPOINT);
    const handler = (e: MediaQueryListEvent | MediaQueryList) =>
      setIsMobile(e.matches);
    handler(mql);
    // Safari < 14 fallback
    if (mql.addEventListener) {
      mql.addEventListener("change", handler as (e: MediaQueryListEvent) => void);
      return () =>
        mql.removeEventListener(
          "change",
          handler as (e: MediaQueryListEvent) => void,
        );
    }
    mql.addListener(handler as (e: MediaQueryListEvent) => void);
    return () =>
      mql.removeListener(handler as (e: MediaQueryListEvent) => void);
  }, []);

  return isMobile;
}

export function Select<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = "Choisis…",
  label,
  hint,
  error,
  required = false,
  disabled = false,
  searchable,
  clearable,
  name,
  id,
  className = "",
}: SelectProps<T>) {
  const autoId = useId();
  const triggerId = id ?? `select-${autoId}`;
  const listboxId = `${triggerId}-listbox`;
  const errorId = `${triggerId}-error`;
  const hintId = `${triggerId}-hint`;

  const isMobile = useIsMobile();
  const isSearchable = searchable ?? options.length > 8;
  const isClearable = clearable ?? !required;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<number>(-1);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);
  const typeBuffer = useRef<{ text: string; t: number }>({ text: "", t: 0 });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.description?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query]);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  /* Open/close housekeeping --------------------------------------------------*/
  const openMenu = useCallback(() => {
    if (disabled) return;
    setOpen(true);
    const selectedIdx = filtered.findIndex((o) => o.value === value);
    setHighlight(selectedIdx >= 0 ? selectedIdx : filtered.length > 0 ? 0 : -1);
  }, [disabled, filtered, value]);

  const closeMenu = useCallback(
    (refocus = true) => {
      setOpen(false);
      setQuery("");
      setHighlight(-1);
      if (refocus) triggerRef.current?.focus();
    },
    [],
  );

  const commit = useCallback(
    (next: T | null) => {
      onChange(next);
      closeMenu();
    },
    [onChange, closeMenu],
  );

  /* Outside click + Esc on the document --------------------------------------*/
  useEffect(() => {
    if (!open) return;

    const onPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, closeMenu]);

  /* Body scroll lock while mobile sheet is open ------------------------------*/
  useEffect(() => {
    if (!open || !isMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, isMobile]);

  /* Focus the search input when the panel opens ------------------------------*/
  useEffect(() => {
    if (open && isSearchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, isSearchable]);

  /* Keep highlighted option in view ------------------------------------------*/
  useEffect(() => {
    if (!open || highlight < 0) return;
    optionRefs.current[highlight]?.scrollIntoView({ block: "nearest" });
  }, [open, highlight]);

  /* Type-ahead when search box is hidden -------------------------------------*/
  const handleTypeAhead = useCallback(
    (char: string) => {
      if (isSearchable) return;
      const now = Date.now();
      const buf =
        now - typeBuffer.current.t > 600 ? char : typeBuffer.current.text + char;
      typeBuffer.current = { text: buf, t: now };
      const idx = filtered.findIndex((o) =>
        o.label.toLowerCase().startsWith(buf.toLowerCase()),
      );
      if (idx >= 0) setHighlight(idx);
    },
    [filtered, isSearchable],
  );

  /* Keyboard handler on the trigger and the listbox --------------------------*/
  const onKeyboard = useCallback(
    (e: ReactKeyboardEvent<HTMLElement>) => {
      if (disabled) return;

      if (!open) {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
          e.preventDefault();
          openMenu();
        }
        return;
      }

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setHighlight((h) => (filtered.length === 0 ? -1 : (h + 1) % filtered.length));
          break;
        case "ArrowUp":
          e.preventDefault();
          setHighlight((h) =>
            filtered.length === 0
              ? -1
              : (h - 1 + filtered.length) % filtered.length,
          );
          break;
        case "Home":
          e.preventDefault();
          if (filtered.length > 0) setHighlight(0);
          break;
        case "End":
          e.preventDefault();
          if (filtered.length > 0) setHighlight(filtered.length - 1);
          break;
        case "Enter":
          e.preventDefault();
          if (highlight >= 0 && filtered[highlight]) {
            commit(filtered[highlight].value);
          }
          break;
        case "Tab":
          // Let focus leave; close the menu.
          closeMenu(false);
          break;
        default:
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            handleTypeAhead(e.key);
          }
      }
    },
    [
      disabled,
      open,
      openMenu,
      filtered,
      highlight,
      commit,
      closeMenu,
      handleTypeAhead,
    ],
  );

  const activeOptionId =
    open && highlight >= 0 && filtered[highlight]
      ? `${triggerId}-opt-${filtered[highlight].value}`
      : undefined;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  /* List markup — shared between popover and bottom-sheet --------------------*/
  const renderList = () => (
    <>
      {isSearchable && (
        <div className="p-2 border-b border-white/10">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              className="input pl-9"
              type="text"
              placeholder="Rechercher…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlight(0);
              }}
              onKeyDown={(e) => {
                // Forward navigation keys to the listbox handler, let typing flow normally.
                if (
                  [
                    "ArrowDown",
                    "ArrowUp",
                    "Home",
                    "End",
                    "Enter",
                    "Escape",
                    "Tab",
                  ].includes(e.key)
                ) {
                  onKeyboard(e);
                }
              }}
              aria-label="Filtrer les options"
              aria-controls={listboxId}
              autoComplete="off"
            />
          </div>
        </div>
      )}
      <ul
        id={listboxId}
        role="listbox"
        aria-label={label ?? placeholder}
        aria-activedescendant={activeOptionId}
        tabIndex={-1}
        className="overflow-y-auto py-1"
        style={{ maxHeight: isMobile ? "60vh" : "min(20rem, 60vh)" }}
      >
        {filtered.length === 0 ? (
          <li
            className="px-4 py-3 text-caption text-white/55"
            aria-disabled="true"
          >
            Aucun résultat.
          </li>
        ) : (
          filtered.map((opt, i) => {
            const isSelected = opt.value === value;
            const isHighlighted = i === highlight;
            return (
              <li
                key={opt.value}
                id={`${triggerId}-opt-${opt.value}`}
                ref={(el) => {
                  optionRefs.current[i] = el;
                }}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlight(i)}
                onMouseDown={(e) => {
                  // mousedown so we beat the blur/outside-click handler.
                  e.preventDefault();
                  commit(opt.value);
                }}
                className={[
                  "flex items-start gap-3 px-4 py-2.5 cursor-pointer select-none",
                  "min-h-[44px]",
                  isHighlighted ? "bg-white/[0.06]" : "bg-transparent",
                  isSelected ? "text-white" : "text-text",
                ].join(" ")}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-body leading-tight truncate">
                    {opt.label}
                  </div>
                  {opt.description && (
                    <div className="text-caption text-white/55 mt-0.5 truncate">
                      {opt.description}
                    </div>
                  )}
                </div>
                {isSelected && (
                  <Check
                    size={18}
                    className="text-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })
        )}
      </ul>
    </>
  );

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={triggerId}
          className="block text-caption text-white/70 mb-1.5"
        >
          {label}
          {required && <span className="text-[var(--danger)] ml-0.5">*</span>}
        </label>
      )}

      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          id={triggerId}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-disabled={disabled || undefined}
          disabled={disabled}
          onClick={() => (open ? closeMenu(false) : openMenu())}
          onKeyDown={onKeyboard}
          className="input flex items-center justify-between text-left gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span
            className={`flex-1 min-w-0 truncate ${
              selected ? "text-white" : "text-white/40"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
          <span className="flex items-center gap-1 shrink-0 text-white/55">
            {isClearable && selected && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Effacer la sélection"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(null);
                }}
                onMouseDown={(e) => e.preventDefault()}
                className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </span>
            )}
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={`transition-transform duration-200 ${
                open ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        {/* Hidden field so the component participates in native <form> submits */}
        {name && (
          <input type="hidden" name={name} value={value ?? ""} readOnly />
        )}

        {/* Desktop popover */}
        <AnimatePresence>
          {open && !isMobile && (
            <motion.div
              ref={popoverRef}
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              className="absolute z-50 mt-1 w-full rounded-xl border border-white/10 bg-surface shadow-card overflow-hidden"
              style={{ backgroundColor: "#1c3148" }}
            >
              {renderList()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile bottom-sheet (rendered outside the relative box so it can full-screen) */}
      <AnimatePresence>
        {open && isMobile && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-[60] bg-black/55"
              onClick={() => closeMenu(false)}
              aria-hidden="true"
            />
            <motion.div
              ref={popoverRef}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "tween", duration: 0.24, ease: "easeOut" }}
              className="fixed inset-x-0 bottom-0 z-[61] rounded-t-2xl border-t border-white/10 bg-surface shadow-card max-h-[85vh] flex flex-col"
              style={{ backgroundColor: "#1c3148" }}
              role="dialog"
              aria-modal="true"
              aria-label={label ?? placeholder}
            >
              <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-white/10">
                <div className="text-h3 text-white">
                  {label ?? placeholder}
                </div>
                <button
                  type="button"
                  onClick={() => closeMenu(true)}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Fermer"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 min-h-0 flex flex-col">{renderList()}</div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {hint && !error && (
        <p id={hintId} className="text-caption text-white/55 mt-1.5">
          {hint}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

export default Select;
