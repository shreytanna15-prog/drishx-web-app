"use client";

import { CoatingDot } from "@/components/shop/coating-dot";
import type { StorefrontShopProduct } from "@/lib/lenses-api";
import { cn } from "@/lib/utils";

type StorefrontProductCardProps = {
  item: StorefrontShopProduct;
  className?: string;
  onSelect?: (item: StorefrontShopProduct) => void;
};

/** Storefront parent row — optional onSelect opens catalog power buy flow. */
export function StorefrontProductCard({
  item,
  className,
  onSelect,
}: StorefrontProductCardProps) {
  const coating = item.coatingName?.trim() || item.coating?.trim() || null;
  const variants = Math.max(0, Number(item.variantCount) || 0);

  const interactive = Boolean(onSelect);
  const Wrapper = interactive ? "button" : "div";

  return (
    <Wrapper
      type={interactive ? "button" : undefined}
      onClick={onSelect ? () => onSelect(item) : undefined}
      className={cn(
        "w-full rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] px-4 py-4 text-left",
        interactive &&
          "transition-colors hover:border-[color-mix(in_srgb,var(--brand-primary)_55%,var(--brand-card-border))] hover:bg-[color-mix(in_srgb,var(--brand-primary)_6%,var(--brand-card))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-[var(--brand-text)]">
            {item.name}
          </h3>
          {coating ? (
            <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold leading-snug text-[var(--brand-text)]">
              <CoatingDot coating={coating} className="mt-1.5 size-1.5" />
              <span>{coating}</span>
            </p>
          ) : null}
          <p className="mt-1 text-xs font-medium text-[var(--brand-text-muted)]">
            {item.familyName}
          </p>
        </div>
        <p className="shrink-0 text-right text-xs font-semibold text-[var(--brand-text-muted)]">
          {variants} variant{variants === 1 ? "" : "s"}
        </p>
      </div>
    </Wrapper>
  );
}
