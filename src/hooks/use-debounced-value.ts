import { useEffect, useState } from "react";

/** Long enough to swallow a burst of typing, short enough to feel live. */
const DEFAULT_DELAY = 400;

/**
 * Mirrors `value`, but only after it has held still for `delay` ms.
 *
 * Built for search/filter inputs: keep the input itself bound to the raw value
 * so typing stays instant, and feed the debounced copy to the query so one
 * request goes out per pause instead of one per keystroke.
 *
 * ```tsx
 * const debouncedSearch = useDebouncedValue(search);
 * const { data } = useGetStaffStudents({ search: debouncedSearch || undefined });
 * ```
 *
 * The first value is returned as-is — the delay only applies to changes.
 */
export function useDebouncedValue<T>(value: T, delay = DEFAULT_DELAY): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedValue(value), delay);
    // Each new value cancels the pending update, so only the last one in a
    // burst ever lands.
    return () => clearTimeout(timeout);
  }, [value, delay]);

  return debouncedValue;
}
