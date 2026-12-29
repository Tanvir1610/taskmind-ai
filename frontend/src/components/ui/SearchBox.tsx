import { Search } from "lucide-react";
import { useEffect, useRef } from "react";

/** Waits until typing pauses, so we don't send a request per letter. */
export function SearchBox({
  label,
  initial,
  onSearch,
}: {
  label: string;
  initial: string;
  onSearch: (text: string) => void;
}) {
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="relative min-w-0 flex-1 basis-56">
      <Search
        size={18}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        defaultValue={initial}
        maxLength={200}
        onChange={(event) => {
          const text = event.target.value;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => onSearch(text), 300);
        }}
        className="h-10 w-full rounded-lg border border-control bg-surface pr-3 pl-10 text-[0.9375rem] placeholder:text-muted"
      />
    </div>
  );
}
