import {
  useCallback,
  forwardRef,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";

type Field = HTMLSelectElement | HTMLInputElement;
type Choice = {
  label: string;
  detail?: string;
  group?: string;
  disabled?: boolean;
};
type Menu = {
  field: Field;
  items: Choice[];
  selected: number;
  active: number;
};

// Both the trigger's client rect and the fixed menu use viewport coordinates.
// A modal's top layer must contain its own popup, outside its scrolling form.
function place(field: Field, list: HTMLElement) {
  const rect = field.getBoundingClientRect();
  const view = window.visualViewport;
  const x = view?.offsetLeft ?? 0;
  const y = view?.offsetTop ?? 0;
  const right = x + (view?.width ?? document.documentElement.clientWidth);
  const bottom = y + (view?.height ?? window.innerHeight);
  const gap = 5,
    edge = 6;
  const width = Math.min(rect.width, right - x - 2 * edge);
  list.style.width = width + "px";
  list.style.left =
    Math.max(x + edge, Math.min(rect.left, right - width - edge)) + "px";
  const above = rect.top - y - edge - gap;
  const below = bottom - rect.bottom - edge - gap;
  const height = Math.min(320, list.scrollHeight + 2);
  const up = below < height && above > below;
  list.style.maxHeight = Math.max(0, Math.min(up ? above : below, 320)) + "px";
  list.style.top =
    (up ? rect.top - gap - list.offsetHeight : rect.bottom + gap) + "px";
}

function Listbox({
  id,
  menu,
  close,
  pick,
}: {
  id: string;
  menu: Menu;
  close: () => void;
  pick: (index: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { field, items, selected, active } = menu;
  const firstOpen = useRef(true);
  useLayoutEffect(() => {
    const list = ref.current!;
    const position = (event?: Event) => {
      if (event?.target !== list) place(field, list);
    };
    const dismiss = (event: Event) => {
      if (event.target !== field && !list.contains(event.target as Node))
        close();
    };
    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => position());
    resize?.observe(field);
    const visibility =
      typeof IntersectionObserver === "undefined"
        ? undefined
        : new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) close();
          });
    visibility?.observe(field);
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss, true);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      resize?.disconnect();
      visibility?.disconnect();
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss, true);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
    };
  }, [field, close]);
  useLayoutEffect(() => {
    const list = ref.current!;
    place(field, list);
    // scrollIntoView would also move the page or enclosing dialog.
    const row = document.getElementById(id + "-" + active);
    if (!row) list.scrollTop = 0;
    else if (firstOpen.current)
      list.scrollTop =
        row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    else if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (
      row.offsetTop + row.offsetHeight >
      list.scrollTop + list.clientHeight
    )
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    firstOpen.current = false;
  }, [field, items, active, id]);
  return createPortal(
    <div
      ref={ref}
      id={id}
      role="listbox"
      className="dropdown"
      aria-label={
        field.getAttribute("aria-label") ||
        field.labels?.[0]?.firstChild?.textContent ||
        "Choices"
      }
      onMouseDown={(e) => {
        // Keep focus on the field, without cancelling scrollbar dragging.
        if (e.target !== e.currentTarget) e.preventDefault();
      }}
    >
      {items.map((item, i) => (
        <div key={i} role="presentation">
          {item.group && item.group !== items[i - 1]?.group && (
            <div className="dropdown-group">{item.group}</div>
          )}
          <div
            role="option"
            aria-label={
              item.detail && field instanceof HTMLSelectElement
                ? item.label
                : undefined
            }
            aria-description={
              field instanceof HTMLSelectElement ? item.detail : undefined
            }
            id={id + "-" + i}
            aria-disabled={item.disabled}
            aria-selected={i === selected}
            data-active={i === active}
            onClick={() => pick(i)}
          >
            {item.label}
            {item.detail && <small>{item.detail}</small>}
          </div>
        </div>
      ))}
    </div>,
    field.closest("dialog") ?? document.body,
  );
}

function useDropdown(
  suggestions?: readonly (Choice | string)[],
  write?: (text: string) => void,
) {
  const id = useId();
  const [menu, setMenu] = useState<Menu | null>(null);
  const prefix = useRef({ text: "", at: 0 });
  const close = useCallback(() => {
    setMenu(null);
    prefix.current.text = "";
  }, []);
  function choices(field: Field, typing = false): Menu {
    if (field instanceof HTMLSelectElement) {
      const items = Array.from(field.options, (option) => ({
        label: option.label,
        detail: option.dataset.detail,
        disabled: option.matches(":disabled"),
        group:
          option.parentElement instanceof HTMLOptGroupElement
            ? option.parentElement.label
            : undefined,
      }));
      return {
        field,
        items,
        selected: field.selectedIndex,
        active: field.selectedIndex,
      };
    }
    const query = field.value.trim().toLowerCase();
    if (typing && !query) return { field, items: [], selected: -1, active: -1 };
    const all = (suggestions ?? []).map((item) =>
      typeof item === "string" ? { label: item } : item,
    );
    const selected = all.findIndex(
      (item) => item.label.toLowerCase() === query,
    );
    if (selected !== -1)
      return { field, items: typing ? [] : all, selected, active: selected };
    return {
      field,
      items: all.filter((item) => item.label.toLowerCase().includes(query)),
      selected: -1,
      active: -1,
    };
  }
  function show(field: Field, typing = false) {
    const next = choices(field, typing);
    setMenu(next.items.length ? next : null);
  }
  function pick(index: number) {
    if (!menu || !menu.items[index] || menu.items[index].disabled) return;
    close();
    const { field } = menu;
    field.focus({ preventScroll: true });
    if (field instanceof HTMLSelectElement) {
      if (index !== field.selectedIndex) {
        field.selectedIndex = index;
        field.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else write?.(menu.items[index].label);
  }
  function onKeyDown(e: KeyboardEvent<Field>) {
    if (e.nativeEvent.isComposing) return;
    const field = e.currentTarget;
    const select = field instanceof HTMLSelectElement;
    const key = e.key;
    if (key === "Tab") {
      close();
      return;
    }
    if (key === "Escape") {
      if (menu) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
      return;
    }
    if (key === "Enter" || (select && (key === " " || key === "F4"))) {
      if (!select && (!menu || menu.active === -1)) {
        close();
        return;
      }
      e.preventDefault();
      if (!menu) show(field);
      else pick(menu.active);
      return;
    }
    if (e.metaKey || e.ctrlKey) return;
    const arrow = key === "ArrowDown" || key === "ArrowUp";
    const jump = ["Home", "End", "PageUp", "PageDown"].includes(key);
    const search = select && key.length === 1 && !e.altKey;
    if (!select && !arrow && !(menu && jump)) return;
    if (!arrow && !jump && !search) {
      if (select && (key === "ArrowLeft" || key === "ArrowRight"))
        e.preventDefault();
      return;
    }
    e.preventDefault();
    const next = menu ?? choices(field);
    const { items, active } = next;
    if (!items.length) return;
    if (search) {
      const now = Date.now();
      const previous = now - prefix.current.at < 700 ? prefix.current.text : "";
      const text = previous + key.toLowerCase();
      prefix.current = { text, at: now };
      const match = items.findIndex(
        (item) => !item.disabled && item.label.toLowerCase().startsWith(text),
      );
      if (match >= 0) setMenu({ ...next, active: match });
      return;
    }
    if (e.altKey && arrow) {
      if (key === "ArrowUp") close();
      else setMenu(next);
      return;
    }
    const step =
      key === "ArrowUp" || key === "PageUp" || key === "End" ? -1 : 1;
    let index =
      key === "Home"
        ? 0
        : key === "End" || (active < 0 && step < 0)
          ? items.length - 1
          : Math.min(
              items.length - 1,
              Math.max(0, active + step * (key.startsWith("Page") ? 7 : 1)),
            );
    while (items[index]?.disabled) index += step;
    if (items[index]) setMenu({ ...next, active: index });
  }
  return {
    show,
    close,
    attributes: {
      "aria-haspopup": "listbox" as const,
      "aria-expanded": !!menu,
      "aria-controls": menu ? id : undefined,
      "aria-activedescendant":
        menu && menu.active >= 0 ? id + "-" + menu.active : undefined,
      onKeyDown,
    },
    list: menu && <Listbox id={id} menu={menu} close={close} pick={pick} />,
  };
}

// Keep the form control, labels, optgroups and validation. Cancel native
// activation on both pointer and keyboard paths so only our menu opens.
export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function Select(props, ref) {
  const { show, close, attributes, list } = useDropdown();
  return (
    <>
      <select
        {...props}
        ref={ref}
        {...attributes}
        onPointerDown={(e) => {
          if (e.button === 0) e.preventDefault();
        }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.preventDefault();
          e.currentTarget.focus({ preventScroll: true });
          if (list) close();
          else show(e.currentTarget);
        }}
      />
      {list}
    </>
  );
});

type SuggestProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "list" | "value" | "defaultValue" | "onChange"
> & {
  choices: readonly (string | Choice)[];
  value?: string;
  defaultValue?: string;
  onValue?: (text: string) => void;
};
export function SuggestInput({
  choices,
  value,
  defaultValue,
  onValue,
  ...props
}: SuggestProps) {
  const [text, setText] = useState(defaultValue ?? "");
  const update = onValue ?? setText;
  const { show, attributes, list } = useDropdown(choices, update);
  if (props.readOnly || !choices.length)
    return (
      <input
        {...props}
        value={value ?? text}
        onChange={(e) => update(e.target.value)}
      />
    );
  return (
    <>
      <input
        {...props}
        {...attributes}
        role="combobox"
        aria-autocomplete="list"
        autoComplete="off"
        value={value ?? text}
        onClick={(e) => show(e.currentTarget)}
        onChange={(e) => {
          update(e.target.value);
          show(e.currentTarget, true);
        }}
      />
      {list}
    </>
  );
}
