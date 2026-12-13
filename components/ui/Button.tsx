import Link from "next/link";
import { cn } from "@/lib/utils/cn";
type Props = {
  href?: string; onClick?: () => void; children: React.ReactNode;
  variant?: "primary" | "ghost"; className?: string; type?: "button" | "submit";
  disabled?: boolean;
  /** Work started by this button is running: the button is disabled (no second
   *  AI call or launch from a double click) and announced as busy. */
  busy?: boolean;
  /** Accessible name when the visible text alone is ambiguous (for example
   *  "Archive" repeated on every row). */
  "aria-label"?: string;
};
export function Button({ href, onClick, children, variant = "primary", className, type = "button", disabled = false, busy = false, "aria-label": ariaLabel }: Props) {
  const off = disabled || busy;
  const styles = cn(
    "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
    variant === "primary" ? "bg-forge text-on-forge hover:bg-forge-bright" : "border border-line text-ink hover:bg-surface-2",
    off && "opacity-50 pointer-events-none",
    className,
  );
  if (href) return <Link href={href} className={styles} aria-disabled={off} aria-label={ariaLabel}>{children}</Link>;
  return <button type={type} onClick={onClick} disabled={off} aria-busy={busy || undefined} aria-label={ariaLabel} className={styles}>{children}</button>;
}
