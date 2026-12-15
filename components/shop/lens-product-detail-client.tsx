"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ShopCategoryId } from "@/lib/shop-navigation";

/** Old customer product bookmarks now lead into the catalog-native search/buy path. */
export function LensProductDetailClient({
  category,
  catalogItem,
}: {
  lensId: string;
  category: ShopCategoryId;
  catalogItem: string;
}) {
  const router = useRouter();
  const query = catalogItem.trim() || category;
  const target = `/shop/search?q=${encodeURIComponent(query)}`;

  useEffect(() => {
    router.replace(target);
  }, [router, target]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-sm text-[var(--brand-text)]">
      Opening the current catalog… <Link href={target} className="text-[var(--brand-primary)] underline">Continue to products</Link>
    </main>
  );
}
