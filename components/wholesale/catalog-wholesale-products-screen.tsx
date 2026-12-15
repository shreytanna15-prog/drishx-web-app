"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { StorefrontProductCard } from "@/components/shop/storefront-product-card";
import { Input } from "@/components/ui/input";
import { useGetWholesaleStorefrontProducts } from "@/lib/modules/catalog-stock/query/use-get-wholesale-storefront-products";
import { parseWholesaleCategory } from "@/lib/wholesale-navigation";

export function CatalogWholesaleProductsScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const cardId = params.get("cardId")?.trim() ?? "";
  const category = parseWholesaleCategory(params.get("category"));
  const [search, setSearch] = useState("");
  const { data, loading, error, refetch } = useGetWholesaleStorefrontProducts(cardId);
  const products = useMemo(() => (data ?? []).filter((product) =>
    `${product.name} ${product.coatingName ?? ""} ${product.familyName}`
      .toLowerCase().includes(search.trim().toLowerCase())
  ), [data, search]);

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8 text-[var(--brand-text)]">
      <Link href={`/wholesale/items?category=${category}`} className="text-sm font-semibold text-[var(--brand-primary)]">← Items</Link>
      <h1 className="text-2xl font-bold">Wholesale products</h1>
      <Input aria-label="Search wholesale products" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product or coating" />
      {!cardId ? <p>Select a storefront card first.</p> : null}
      {loading ? <p>Loading products…</p> : null}
      {error ? <button type="button" onClick={() => void refetch()} className="text-[var(--brand-primary)]">Could not load products. Retry</button> : null}
      {!loading && !error && !products.length ? <p>No catalog products found for this card.</p> : null}
      <div className="space-y-3">
        {products.map((product) => (
          <StorefrontProductCard
            key={product.productId}
            item={product}
            onSelect={() => router.push(`/wholesale/order?category=${category}&cardId=${encodeURIComponent(cardId)}&productId=${encodeURIComponent(product.productId)}`)}
          />
        ))}
      </div>
    </main>
  );
}
