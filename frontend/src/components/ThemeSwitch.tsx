import { Monitor, Moon, Sun } from "lucide-react";
import { THEMES, useTheme } from "@/context/theme";
import type { Theme } from "@/lib/types";

const OPTIONS = {
  system: { label: "System", Icon: Monitor },
  light: { label: "Light", Icon: Sun },
  dark: { label: "Dark", Icon: Moon },
};

export function ThemeSwitch({ onSelect }: { onSelect?: (theme: Theme) => void }) {
  const { theme, setTheme } = useTheme();
  return (
    <div role="group" aria-label="Theme" className="inline-flex rounded-lg border border-line bg-surface p-1">
      {THEMES.map((option) => {
        const { label, Icon } = OPTIONS[option];
        const active = option === theme;
        return (
          <button
            key={option}
            type="button"
            aria-label={`${label} theme`}
            title={`${label} theme`}
            aria-pressed={active}
            onClick={() => {
              setTheme(option);
              onSelect?.(option);
            }}
            className={`flex size-9 items-center justify-center rounded-md transition-colors ${
              active ? "bg-brand text-on-brand" : "text-muted hover:text-ink"
            }`}
          >
            <Icon size={17} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
