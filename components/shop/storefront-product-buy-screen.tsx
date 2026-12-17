"use client";

import { ArrowLeft, Loader2, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CoatingDot } from "@/components/shop/coating-dot";
import { GroupedPowerPicker } from "@/components/shop/grouped-power-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart } from "@/contexts/cart-context";
import type { CatalogPower } from "@/lib/catalog-stock-api";
import { buildCartLineId, sanitizePairQuantityInput } from "@/lib/cart-utils";
import { LENS_PRICE_PER_PAIR_LABEL } from "@/lib/lens-display";
import type { StorefrontShopProduct } from "@/lib/lenses-api";
import { useGetCatalogPowers } from "@/lib/modules/catalog-stock/query/use-get-catalog-powers";
import { useGetProductPowerPicker } from "@/lib/modules/product-sku-group/query/use-get-product-power-picker";
import {
  catalogPowerToLensItem,
  formatCatalogPowerLabel,
  isStorefrontCutoverFamily,
} from "@/lib/storefront-buy";
import {
  piecesFromDisplayQuantity,
  validateDisplayQuantityForMode,
} from "@/lib/order-quantity";
import type { ShopCategoryId } from "@/lib/shop-navigation";

type StorefrontProductBuyScreenProps = {
  product: StorefrontShopProduct;
  category: ShopCategoryId;
  cardId: string;
};

export function StorefrontProductBuyScreen({
  product,
  category,
  cardId,
}: StorefrontProductBuyScreenProps) {
  const router = useRouter();
  const { addToCart, updateQuantity, items: cartItems } = useCart();
  const [page, setPage] = useState(1);
  const [powerSearch, setPowerSearch] = useState("");
  const [selectedPowerId, setSelectedPowerId] = useState("");
  const [quantityInput, setQuantityInput] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cutoverFamily = isStorefrontCutoverFamily(product.familyCode);
  const {
    data: picker,
    loading: pickerLoading,
  } = useGetProductPowerPicker(product.productId, cutoverFamily);
  const groupedMode = picker?.mode === "grouped";
  const { data, loading, error: loadError, refetch, refreshing } = useGetCatalogPowers({
    productId: product.productId,
    q: powerSearch.trim() || undefined,
    page,
    limit: 24,
    enabled: cutoverFamily && !groupedMode && !pickerLoading,
  });

  const selectedPower = useMemo(
    () => data?.items.find((row) => row.id === selectedPowerId),
    [data?.items, selectedPowerId]
  );

  const coating = product.coatingName?.trim() || product.coating?.trim() || null;
  const backHref = cardId
    ? `/shop/products?category=${category}&cardId=${encodeURIComponent(cardId)}`
    : "/shop/search";

  async function addPowerToCart(power: CatalogPower, pieceQty: number) {
    const lensItem = catalogPowerToLensItem(power, product);
    const lineId = buildCartLineId({
      id: lensItem.id,
      sph: lensItem.sph,
      cyl: lensItem.cyl,
      add: lensItem.add,
      axis: lensItem.axis,
      eye: lensItem.eye,
    });
    const existing = cartItems.find((entry) => entry.cartLineId === lineId);
    if (existing) {
      await updateQuantity(lineId, pieceQty);
    } else {
      await addToCart(lensItem, pieceQty);
    }
    router.push("/cart");
  }

  async function handleAddToCart(power: CatalogPower) {
    const displayQty = Number(quantityInput);
    const qtyError = validateDisplayQuantityForMode(displayQty, "pair", "retail");
    if (qtyError) {
      setError(qtyError);
      return;
    }
    const pieceQty = piecesFromDisplayQuantity(displayQty, "pair");
    setSubmitting(true);
    setError(null);
    try {
      await addPowerToCart(power, pieceQty);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add to cart.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!cutoverFamily) {
    return (
      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8">
        <Link href={backHref} className="inline-flex items-center gap-2 text-sm text-[var(--brand-primary)]">
          <ArrowLeft className="size-4" />
          Back to products
        </Link>
        <p className="text-sm text-[var(--brand-text-muted)]">
          This product is not available for online purchase here yet. Please contact support or
          browse another category.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 text-[var(--brand-text)]">
      <Link href={backHref} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-primary)]">
        <ArrowLeft className="size-4" />
        Back to products
      </Link>

      <header className="space-y-2 rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] p-5">
        <h1 className="text-2xl font-bold">{product.name}</h1>
        {coating ? (
          <p className="flex items-center gap-2 text-sm font-semibold">
            <CoatingDot coating={coating} className="size-1.5" />
            {coating}
          </p>
        ) : null}
        <p className="text-xs font-medium text-[var(--brand-text-muted)]">
          {product.familyName}
        </p>
      </header>

      {pickerLoading ? (
        <p className="text-sm text-[var(--brand-text-muted)]">Loading…</p>
      ) : null}

      {groupedMode && picker?.mode === "grouped" ? (
        <GroupedPowerPicker
          product={product}
          picker={picker}
          onAddResolved={async (power, pieceQty) => {
            await addPowerToCart(power, pieceQty);
          }}
        />
      ) : null}

      {!groupedMode && !pickerLoading ? (
        <>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSelectedPowerId("");
            }}
          >
            <Input
              aria-label="Filter powers"
              value={powerSearch}
              onChange={(event) => setPowerSearch(event.target.value)}
              placeholder="Filter by power…"
            />
            <Button type="submit" variant="outline">
              Apply
            </Button>
          </form>

          {loading ? (
            <p className="text-sm text-[var(--brand-text-muted)]">
              Loading available powers…
            </p>
          ) : null}
          {refreshing ? (
            <p className="text-xs text-[var(--brand-text-muted)]">Refreshing…</p>
          ) : null}
          {loadError ? (
            <p role="alert" className="text-sm">
              {loadError.message}{" "}
              <button
                type="button"
                className="underline"
                onClick={() => void refetch()}
              >
                Retry
              </button>
            </p>
          ) : null}

          <PowerList
            items={data?.items ?? []}
            selectedPowerId={selectedPowerId}
            onSelect={setSelectedPowerId}
          />

          {data && data.items.length === 0 && !loading ? (
            <p className="text-sm text-[var(--brand-text-muted)]">
              {powerSearch.trim()
                ? "No in-stock powers match that filter. Clear the filter or try another power (e.g. axis or RIGHT)."
                : "Nothing in stock for this product right now. Try another product, or check back after restock."}
            </p>
          ) : null}

          {data && (data.total ?? 0) > (data.limit ?? 0) ? (
            <div className="flex items-center gap-3 text-sm">
              <Button
                type="button"
                variant="outline"
                disabled={page <= 1}
                onClick={() => {
                  setPage((value) => value - 1);
                  setSelectedPowerId("");
                }}
              >
                Previous
              </Button>
              Page {page} of{" "}
              {Math.max(
                1,
                Math.ceil((data.total ?? 0) / Math.max(1, data.limit ?? 1))
              )}
              <Button
                type="button"
                variant="outline"
                disabled={!data.hasMore}
                onClick={() => {
                  setPage((value) => value + 1);
                  setSelectedPowerId("");
                }}
              >
                Next
              </Button>
            </div>
          ) : null}

          {selectedPower ? (
            <section className="space-y-4 rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] p-5">
              <h2 className="text-lg font-semibold">
                {formatCatalogPowerLabel(selectedPower)}
              </h2>
              <p className="text-sm">
                ₹{selectedPower.price.toFixed(2)} {LENS_PRICE_PER_PAIR_LABEL} ·{" "}
                {selectedPower.available} available
              </p>
              <label className="block space-y-1 text-sm">
                Quantity (pairs)
                <Input
                  inputMode="decimal"
                  value={quantityInput}
                  onChange={(event) =>
                    setQuantityInput(sanitizePairQuantityInput(event.target.value))
                  }
                />
              </label>
              {error ? (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              ) : null}
              <Button
                disabled={submitting || selectedPower.available <= 0}
                onClick={() => void handleAddToCart(selectedPower)}
                className="w-full rounded-xl font-bold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Adding…
                  </>
                ) : (
                  <>
                    <ShoppingCart className="size-4" />
                    Add to cart
                  </>
                )}
              </Button>
            </section>
          ) : data && data.items.length > 0 && !loading ? (
            <p className="text-sm text-[var(--brand-text-muted)]">
              Select a power above to add it to your cart.
            </p>
          ) : null}
        </>
      ) : null}
    </main>
  );
}

function PowerList({
  items,
  selectedPowerId,
  onSelect,
}: {
  items: CatalogPower[];
  selectedPowerId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((power) => {
        const selected = power.id === selectedPowerId;
        return (
          <button
            key={power.id}
            type="button"
            onClick={() => onSelect(power.id)}
            className={`rounded-xl border p-4 text-left transition-colors ${
              selected
                ? "border-[var(--brand-primary)] bg-[color-mix(in_srgb,var(--brand-primary)_10%,var(--brand-card))]"
                : "border-[var(--brand-card-border)] bg-[var(--brand-card)]"
            }`}
          >
            <span className="block text-sm font-semibold">{formatCatalogPowerLabel(power)}</span>
            <span className="mt-1 block text-xs text-[var(--brand-text-muted)]">
              ₹{power.price.toFixed(2)} per pair · {power.available} available
            </span>
          </button>
        );
      })}
    </div>
  );
}
