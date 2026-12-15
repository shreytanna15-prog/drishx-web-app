"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart } from "@/contexts/cart-context";
import { useOrderMode } from "@/contexts/order-mode-context";
import { catalogWholesaleCellKey, buildCatalogWholesaleLines } from "@/lib/catalog-wholesale";
import { useGetWholesaleCatalogPowers } from "@/lib/modules/catalog-stock/query/use-get-wholesale-catalog-powers";
import { useGetWholesaleStorefrontProducts } from "@/lib/modules/catalog-stock/query/use-get-wholesale-storefront-products";
import { parseWholesaleCategory } from "@/lib/wholesale-navigation";

export function CatalogWholesaleOrderScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const productId = params.get("productId")?.trim() ?? "";
  const cardId = params.get("cardId")?.trim() ?? "";
  const category = parseWholesaleCategory(params.get("category"));
  const { setMode } = useOrderMode();
  const { bulkSetCartQuantities } = useCart();
  const [variantId, setVariantId] = useState("");
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const { data: products, loading: productsLoading, error: productError } = useGetWholesaleStorefrontProducts(cardId);
  const { data: powers, loading: powersLoading, error: powersError, refetch } = useGetWholesaleCatalogPowers(productId);
  const product = products?.find((row) => row.productId === productId);

  useEffect(() => { setMode("wholesale"); }, [setMode]);

  const variants = useMemo(() => {
    const unique = new Map<string, string>();
    for (const power of powers ?? []) {
      if (!unique.has(power.variantId)) {
        const details = [power.name, power.axis != null ? `Axis ${power.axis}` : null,
          power.addition != null ? `ADD ${power.addition}` : null, power.eye].filter(Boolean);
        unique.set(power.variantId, details.join(" · "));
      }
    }
    return [...unique].map(([id, label]) => ({ id, label }));
  }, [powers]);
  const selectedVariantId = variants.some((row) => row.id === variantId) ? variantId : variants[0]?.id;
  const visible = useMemo(() => (powers ?? []).filter((power) => power.variantId === selectedVariantId), [powers, selectedVariantId]);
  const sphValues = [...new Set(visible.map((power) => power.sph))].sort((a, b) => a - b);
  const cylValues = [...new Set(visible.map((power) => power.cyl))].sort((a, b) => a - b);
  const cells = new Map(visible.map((power) => [catalogWholesaleCellKey(power), power]));
  const selectedCount = Object.values(pairs).filter((value) => Number(value) > 0).length;

  async function addToCart() {
    if (!product || !powers) return;
    setSubmitting(true);
    setMessage("");
    try {
      const lines = buildCatalogWholesaleLines(powers, pairs, product);
      await bulkSetCartQuantities(lines);
      router.push("/cart");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add wholesale powers to cart.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-8 text-[var(--brand-text)]">
      <Link href={`/wholesale/products?category=${category}&cardId=${encodeURIComponent(cardId)}`} className="text-sm font-semibold text-[var(--brand-primary)]">← Products</Link>
      <h1 className="text-2xl font-bold">{product?.name ?? "Wholesale power matrix"}</h1>
      {productsLoading || powersLoading ? <p>Loading available powers…</p> : null}
      {productError || powersError ? <button type="button" onClick={() => void refetch()} className="text-[var(--brand-primary)]">Could not load the catalog matrix. Retry</button> : null}
      {!productsLoading && !product ? <p>Product is unavailable on this storefront card.</p> : null}
      {product && !powersLoading && !powers?.length ? <p>No LIVE stock is available for this product.</p> : null}
      {variants.length > 0 ? (
        <>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Range / axis / addition / eye</span>
            <select className="w-full rounded-xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] p-3" value={selectedVariantId} onChange={(event) => setVariantId(event.target.value)}>
              {variants.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
            </select>
          </label>
          <div className="overflow-x-auto rounded-2xl border border-[var(--brand-card-border)]">
            <table className="w-full min-w-max border-collapse text-sm">
              <thead><tr className="bg-[var(--brand-card)]"><th className="border p-3 text-left">SPH / CYL</th>{cylValues.map((cyl) => <th className="border p-3" key={cyl}>{cyl.toFixed(2)}</th>)}</tr></thead>
              <tbody>{sphValues.map((sph) => <tr key={sph}><th className="border p-3 text-left">{sph.toFixed(2)}</th>{cylValues.map((cyl) => {
                const power = cells.get(`${sph.toFixed(2)}:${cyl.toFixed(2)}`);
                return <td key={cyl} className="border p-2 text-center">{power ? <div className="space-y-1">
                  <Input aria-label={`Pairs for SPH ${sph.toFixed(2)} CYL ${cyl.toFixed(2)}`} inputMode="decimal" className="w-20 text-center" placeholder="0" value={pairs[power.id] ?? ""} onChange={(event) => setPairs((current) => ({ ...current, [power.id]: event.target.value }))} />
                  <span className="block text-xs text-[var(--brand-text-muted)]">{power.available / 2} pairs</span>
                </div> : "—"}</td>;
              })}</tr>)}</tbody>
            </table>
          </div>
          <p className="text-sm text-[var(--brand-text-muted)]">Enter pairs in available cells (0.5 increments). {selectedCount} selected power{selectedCount === 1 ? "" : "s"} across variants.</p>
          {message ? <p role="alert" className="text-sm text-[var(--brand-danger)]">{message}</p> : null}
          <Button onClick={() => void addToCart()} disabled={submitting || !selectedCount}>{submitting ? "Adding…" : "Add wholesale powers to cart"}</Button>
        </>
      ) : null}
    </main>
  );
}
