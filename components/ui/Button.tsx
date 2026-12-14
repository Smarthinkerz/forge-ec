import Link from "next/link";
import { cn } from "@/lib/utils/cn";
type Props = {
  href?: string; onClick?: () => void; children: React.ReactNode;
  variant?: "primary" | "ghost"; className?: string; type?: "button" | "submit";
  disabled?: boolean;
  /** Work started by this button is running: clicks are ignored (no second AI
   *  call or launch from a double click), it keeps keyboard focus and is
   *  announced as busy and unavailable. */
  busy?: boolean;
  /** The button's one job is finished (for example Saved): like busy it
   *  ignores clicks and stays focusable, but it is not announced as busy. */
  done?: boolean;
  /** Accessible name when the visible text alone is ambiguous (for example
   *  "Archive" repeated on every row). */
  "aria-label"?: string;
};
export function Button({ href, onClick, children, variant = "primary", className, type = "button", disabled = false, busy = false, done = false, "aria-label": ariaLabel }: Props) {
  const off = disabled || busy || done;
  const soft = busy || done;
  const styles = cn(
    "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
    variant === "primary" ? "bg-forge text-on-forge hover:bg-forge-bright" : "border border-line text-ink hover:bg-surface-2",
    off && "opacity-50 pointer-events-none",
    className,
  );
  if (href) return <Link href={href} className={styles} aria-disabled={off} aria-label={ariaLabel}>{children}</Link>;
  // A disabled button gives up keyboard focus, so pressing Enter on Generate or
  // Launch dropped focus to the page start. A busy button stays focusable,
  // tells assistive tech it is unavailable and ignores clicks; for a submit
  // button that also stops Enter in a field from sending the form again.
  const ignore = (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault();
  return <button type={type} onClick={soft ? ignore : onClick} disabled={off && !soft} aria-disabled={soft || undefined} aria-busy={busy || undefined} aria-label={ariaLabel} className={styles}>{children}</button>;
}
