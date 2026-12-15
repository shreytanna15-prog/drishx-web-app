"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { StorefrontProductBuyScreen } from "@/components/shop/storefront-product-buy-screen";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchStorefrontProducts, type StorefrontShopProduct } from "@/lib/lenses-api";
import { fetchCatalogPowers } from "@/lib/catalog-stock-api";
import { catalogPowerToShopProduct } from "@/lib/catalog-power-lens";
import { parseShopCategory } from "@/lib/shop-navigation";

export default function StorefrontProductBuyPage() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("productId")?.trim() ?? "";
  const cardId = searchParams.get("cardId")?.trim() ?? "";
  const category = parseShopCategory(searchParams.get("category"));
  const [product, setProduct] = useState<StorefrontShopProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) {
      return;
    }

    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const match = cardId
          ? (await fetchStorefrontProducts(cardId)).find((row) => row.productId === productId) ?? null
          : (await fetchCatalogPowers({ productId, limit: 1 })).items[0];
        const resolved = match && "variantId" in match
          ? catalogPowerToShopProduct(match)
          : match;
        if (!cancelled) {
          setProduct(resolved ?? null);
          if (!resolved) setError("Product not available in the catalog.");
        }
      } catch {
        if (!cancelled) setError("Unable to load product.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [productId, cardId]);

  if (!productId) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8 text-sm">
        <Link href="/shop" className="text-[var(--brand-primary)]">
          ← Back to shop
        </Link>
        <p className="mt-4">This product link is incomplete.</p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </main>
    );
  }

  if (!product || error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8 text-sm">
        <Link
          href={cardId ? `/shop/products?category=${category}&cardId=${encodeURIComponent(cardId)}` : "/shop/search"}
          className="text-[var(--brand-primary)]"
        >
          ← Back to products
        </Link>
        <p className="mt-4">{error ?? "Product unavailable."}</p>
      </main>
    );
  }

  return (
    <StorefrontProductBuyScreen product={product} category={category} cardId={cardId} />
  );
}
