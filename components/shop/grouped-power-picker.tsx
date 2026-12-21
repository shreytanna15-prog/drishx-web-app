"use client";

import { useEffect, useState } from "react";
import { Loader2, ShoppingCart } from "lucide-react";
import { PrescriptionWheelPicker } from "@/components/shop/prescription-wheel-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CatalogPower } from "@/lib/catalog-stock-api";
import { sanitizePairQuantityInput } from "@/lib/cart-utils";
import { LENS_PRICE_PER_PAIR_LABEL } from "@/lib/lens-display";
import type { StorefrontShopProduct } from "@/lib/lenses-api";
import { resolvePowerSelection } from "@/lib/modules/product-sku-group/api";
import type { GroupedPickerGrouped } from "@/lib/modules/product-sku-group/types";
import {
  piecesFromDisplayQuantity,
  validateDisplayQuantityForMode,
} from "@/lib/order-quantity";
import { snapCylForSph } from "@/lib/product-sku-group-snap";

type Props = {
  product: StorefrontShopProduct;
  picker: GroupedPickerGrouped;
  onAddResolved: (power: CatalogPower, pieceQty: number) => Promise<void>;
};

function allowedForAxis(
  picker: GroupedPickerGrouped,
  axis: number | null
): Record<string, number[]> {
  if (axis == null) return picker.allowedCylBySph;
  return (
    picker.allowedCylBySphByAxis[String(axis)] ??
    picker.allowedCylBySph
  );
}

export function GroupedPowerPicker({ product, picker, onAddResolved }: Props) {
  const axes = picker.group.axes;
  // Auto-select only when there is exactly one axis (plan B5); multi-axis needs a choice.
  const [axis, setAxis] = useState<number | null>(axes.length === 1 ? axes[0]! : null);
  const needsAxisChoice = axes.length > 1 && axis === null;
  const allowedMap = needsAxisChoice ? {} : allowedForAxis(picker, axis);
  const sphOptions = needsAxisChoice
    ? []
    : picker.sphValues.filter(
        (sph) => (allowedMap[sph.toFixed(2)] ?? []).length > 0
      );
  const [sph, setSph] = useState(sphOptions[0] ?? picker.sphValues[0] ?? 0);
  const cylOptions = allowedMap[sph.toFixed(2)] ?? [];
  const [cyl, setCyl] = useState(cylOptions[0] ?? 0);
  const [snapNotice, setSnapNotice] = useState(false);
  const [quantityInput, setQuantityInput] = useState("1");
  const [available, setAvailable] = useState<number | null>(null);
  const [resolving, setResolving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const legal = allowedMap[sph.toFixed(2)] ?? [];
    const next = snapCylForSph(cyl, legal);
    setSnapNotice(legal.length > 0 && next !== cyl);
    setCyl(next);
    // Snap only when SPH / axis map changes — not on every CYL tweak.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [sph, axis]);

  useEffect(() => {
    let cancelled = false;
    setResolving(true);
    setError(null);
    void (async () => {
      try {
        const res = await resolvePowerSelection({
          productId: product.productId,
          sph,
          cyl,
          axis,
        });
        if (!cancelled) setAvailable(res.available);
      } catch (err) {
        if (!cancelled) {
          setAvailable(null);
          setError(err instanceof Error ? err.message : "Invalid selection.");
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [product.productId, sph, cyl, axis]);

  async function handleAdd() {
    const displayQty = Number(quantityInput);
    const qtyError = validateDisplayQuantityForMode(displayQty, "pair", "retail");
    if (qtyError) {
      setError(qtyError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await resolvePowerSelection({
        productId: product.productId,
        sph,
        cyl,
        axis,
      });
      if (res.available <= 0) {
        setError("No stock available for this power.");
        setAvailable(0);
        return;
      }
      if (!res.lensProductPowerId) {
        setError("This power is not stocked yet. Please pick another.");
        return;
      }
      const power: CatalogPower = {
        id: res.lensProductPowerId,
        productId: product.productId,
        variantId: res.variantId,
        skuCode: "",
        name: res.name,
        family: product.familyName,
        familyCode: product.familyCode,
        base: product.baseCode || product.name,
        coating: product.coatingName ?? product.coating,
        createdAt: new Date().toISOString(),
        sph: res.sph,
        cyl: res.cyl,
        axis: res.axis,
        addition: res.addition,
        eye: res.eye,
        price: res.sellingPrice,
        available: res.available,
      };
      await onAddResolved(power, piecesFromDisplayQuantity(displayQty, "pair"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add to cart.");
    } finally {
      setSubmitting(false);
    }
  }

  const canAdd =
    !submitting &&
    !resolving &&
    cylOptions.length > 0 &&
    available != null &&
    available > 0;

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] p-5">
        <p className="text-lg font-bold">
          ₹{picker.group.sellingPrice.toFixed(2)} {LENS_PRICE_PER_PAIR_LABEL}
        </p>
        <p className="mt-1 text-xs text-[var(--brand-text-muted)]">
          One card · powers across grouped ranges
        </p>
      </div>

      {axes.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {axes.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAxis(a)}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                axis === a
                  ? "border-[var(--brand-primary)] bg-[color-mix(in_srgb,var(--brand-primary)_12%,var(--brand-card))]"
                  : "border-[var(--brand-card-border)]"
              }`}
            >
              Axis {a}
            </button>
          ))}
        </div>
      ) : null}

      <div className="rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] p-5">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--brand-text-muted)]">
          Prescription
        </h2>
        {sphOptions.length === 0 ? (
          <p className="text-sm text-[var(--brand-text-muted)]">
            {needsAxisChoice ? "Choose an axis to see powers." : "No powers in this band."}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--brand-text-muted)]">
                SPH
              </p>
              <PrescriptionWheelPicker
                options={sphOptions}
                value={sph}
                onChange={setSph}
              />
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--brand-text-muted)]">
                CYL
              </p>
              {cylOptions.length === 0 ? (
                <p className="text-sm text-[var(--brand-text-muted)]">
                  No CYL for this SPH.
                </p>
              ) : cylOptions.length === 1 && cylOptions[0] === 0 ? (
                <span className="inline-flex items-center rounded-xl border border-dashed border-[var(--brand-card-border)] px-3 py-2 text-sm text-[var(--brand-text-muted)]">
                  CYL 0.00 (only option)
                </span>
              ) : (
                <PrescriptionWheelPicker
                  options={cylOptions}
                  value={cyl}
                  onChange={setCyl}
                />
              )}
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-[var(--brand-text-muted)]">
          {snapNotice
            ? "CYL adjusted to the closest available power."
            : "Higher SPH may reduce available CYL."}
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] p-5">
        <p className="text-sm">
          {resolving
            ? "Checking availability…"
            : available != null
              ? `${available} available`
              : "—"}
        </p>
        <label className="block space-y-1 text-sm">
          Quantity (pairs)
          <Input
            inputMode="decimal"
            value={quantityInput}
            onChange={(e) =>
              setQuantityInput(sanitizePairQuantityInput(e.target.value))
            }
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
        <Button
          disabled={!canAdd}
          onClick={() => void handleAdd()}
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
      </div>
    </section>
  );
}
