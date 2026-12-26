/**
 * The portal's mark: a lock with a person for its keyhole - only they hold the key to
 * their own data (2026-12-26, the user's choice). The console's is a shield with a
 * tick, in a file of the same name.
 *
 * White on its own blue tile, the same picture as the browser's tab (app/icon.svg,
 * app/favicon.ico, app/apple-icon.png). Change it there too. Decorative: the
 * product's name is always beside it, or in the label of the link round it.
 */
import { BrandWord } from "@/components/ui/graphics";
import { config } from "@/lib/config";
import { cn } from "@/lib/format";

export function BrandTile({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("brand-tile", className)}>
      <svg viewBox="-12 -12 120 120">
        <path
          d="M32.5 42V30.5a15.5 15.5 0 0 1 31 0V42"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.8"
          strokeWidth="8.5"
        />
        <path
          fill="#fff"
          fillRule="evenodd"
          d="M32 38.5H64A12 12 0 0 1 76 50.5V70A12 12 0 0 1 64 82H32A12 12 0 0 1 20 70V50.5A12 12 0 0 1 32 38.5ZM48 47.1A6.4 6.4 0 1 0 48 59.9A6.4 6.4 0 1 0 48 47.1ZM35.3 73.5A1 1 0 0 0 36.3 74.5H59.7A1 1 0 0 0 60.7 73.5A12.7 12.7 0 0 0 35.3 73.5Z"
        />
      </svg>
    </span>
  );
}

/** The first line at the head of the help manual (features/help, the same in both apps):
 *  the product's name alone, as beside the mark everywhere else. */
export function ManualName() {
  return (
    <span className="block text-base leading-tight">
      <BrandWord name={config.productName} />
    </span>
  );
}
