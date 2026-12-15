"use client";

import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Package,
  RefreshCw,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LensProductCard } from "@/components/shop/lens-product-card";
import { fetchCatalogPowers, type CatalogPower } from "@/lib/catalog-stock-api";
import { catalogFamilyForFilter, catalogPowerToLensItem } from "@/lib/catalog-power-lens";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DEFAULT_LENS_SORT,
  LENS_SORT_OPTIONS,
  LOAD_MORE_AT_INDEX,
  type LensSortOption,
} from "@/lib/lenses-api";
import {
  shopCategoryToFilter,
  type ShopCategoryId,
} from "@/lib/shop-navigation";
import { cn } from "@/lib/utils";

const TYPE_FILTERS: { key: "all" | ShopCategoryId; label: string }[] = [
  { key: "all", label: "All" },
  { key: "sv", label: "Single Vision" },
  { key: "kt", label: "Kryptok" },
  { key: "v2", label: "Progressive" },
];

const CATEGORY_SHORTCUTS: Record<string, ShopCategoryId> = {
  sv: "sv",
  kt: "kt",
  v2: "v2",
  prog: "v2",
  progressive: "v2",
  kryptok: "kt",
  "single-vision": "sv",
  singlevision: "sv",
};

function productHref(item: CatalogPower): string {
  const category = item.familyCode === "KT" ? "kt" : item.familyCode === "V2" ? "v2" : "sv";
  return `/shop/storefront/product?${new URLSearchParams({ productId: item.productId, category })}`;
}

function syncTypeChipFromQuery(query: string): ShopCategoryId | null {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, "");
  return CATEGORY_SHORTCUTS[normalized] ?? null;
}

export function CatalogSearchScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q")?.trim() ?? "";

  const [typeFilter, setTypeFilter] = useState<"all" | ShopCategoryId>(() => {
    return syncTypeChipFromQuery(urlQuery) ?? "all";
  });
  const [powers, setPowers] = useState<CatalogPower[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(urlQuery);
  const [sort, setSort] = useState<LensSortOption>(DEFAULT_LENS_SORT);

  const pageRef = useRef(1);
  const hasMoreRef = useRef(false);
  const [hasMore, setHasMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const requestIdRef = useRef(0);
  const debouncedSearchRef = useRef(urlQuery);
  const sortRef = useRef(sort);
  const typeRef = useRef(typeFilter);
  const skipUrlSyncRef = useRef(false);
  debouncedSearchRef.current = debouncedSearch;
  sortRef.current = sort;
  typeRef.current = typeFilter;

  useEffect(() => {
    skipUrlSyncRef.current = true;
    setSearchQuery(urlQuery);
    setDebouncedSearch(urlQuery);
    const synced = syncTypeChipFromQuery(urlQuery);
    if (synced) {
      setTypeFilter(synced);
    } else if (!urlQuery) {
      setTypeFilter("all");
    }
  }, [urlQuery]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 450);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Always align type chip with category shortcuts; clear chip when search is emptied.
  useEffect(() => {
    const synced = syncTypeChipFromQuery(debouncedSearch);
    if (synced) {
      setTypeFilter(synced);
      return;
    }
    if (!debouncedSearch.trim()) {
      setTypeFilter("all");
    }
  }, [debouncedSearch]);

  // Keep URL ?q= in sync with the live search box.
  useEffect(() => {
    if (skipUrlSyncRef.current) {
      skipUrlSyncRef.current = false;
      return;
    }
    const next = debouncedSearch.trim();
    if (next === urlQuery) return;
    const href = next
      ? `/shop/search?q=${encodeURIComponent(next)}`
      : "/shop/search";
    router.replace(href);
  }, [debouncedSearch, router, urlQuery]);

  const loadPage = useCallback(async (pageToLoad: number, replace: boolean) => {
    const q = debouncedSearchRef.current.trim();
    // Prefer shortcut type so "kt" never races against a stale "sv" chip.
    const shortcutType = syncTypeChipFromQuery(q);
    const typeForRequest = shortcutType ?? typeRef.current;

    if (pageToLoad > 1) {
      if (loadingMoreRef.current || !hasMoreRef.current) return;
      loadingMoreRef.current = true;
      setLoadingMore(true);
    }

    const currentRequestId = ++requestIdRef.current;
    setError(null);

    try {
      const data = await fetchCatalogPowers({
        page: pageToLoad,
        family: typeForRequest === "all" ? undefined : catalogFamilyForFilter(shopCategoryToFilter(typeForRequest)),
        q: shortcutType ? undefined : q,
        sort: sortRef.current,
      });

      if (currentRequestId !== requestIdRef.current) return;

      setPowers((current) => (replace ? data.items : [...current, ...data.items]));
      setTotalCount(data.total ?? 0);
      pageRef.current = data.page;
      hasMoreRef.current = data.hasMore;
      setHasMore(data.hasMore);
    } catch {
      if (currentRequestId !== requestIdRef.current) return;
      if (pageToLoad === 1) {
        setPowers([]);
        setTotalCount(0);
      }
      setError("Unable to load search results.");
    } finally {
      if (currentRequestId === requestIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
        setInitialLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    pageRef.current = 1;
    hasMoreRef.current = true;
    setHasMore(false);
    setInitialLoading(true);
    void loadPage(1, true);
  }, [loadPage, debouncedSearch, sort, typeFilter]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries[0]?.isIntersecting &&
          hasMoreRef.current &&
          !loadingMoreRef.current &&
          !initialLoading
        ) {
          void loadPage(pageRef.current + 1, false);
        }
      },
      { rootMargin: "200px" }
    );

    const sentinel = document.getElementById("catalog-search-sentinel");
    if (sentinel) observer.observe(sentinel);

    return () => observer.disconnect();
  }, [loadPage, initialLoading, powers.length, hasMore]);

  const hasQuery = debouncedSearch.trim().length > 0;

  return (
    <div className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="relative space-y-6">
        <div className="flex flex-col gap-4">
          <Button
            variant="ghost"
            asChild
            className="w-fit rounded-xl px-0 font-semibold text-[var(--brand-link)] hover:bg-[var(--brand-primary)]/10"
          >
            <Link href="/shop">
              <ArrowLeft className="size-4" />
              Back to Shop
            </Link>
          </Button>

          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--brand-text)] sm:text-3xl">
              Search catalog
            </h1>
            <p className="mt-1 text-sm font-medium text-[var(--brand-text-muted)]">
              Search across Single Vision, Kryptok, and Progressive products
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:max-w-xl">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--brand-text-muted)]" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="sv, kt, v2, coating, brand, or -0.25/-0.25…"
                className="h-11 rounded-xl border-[var(--brand-input-border)] bg-[var(--brand-input-bg)] pl-10"
                autoFocus
              />
            </div>
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as LensSortOption)}
                aria-label="Sort products"
                className="h-11 w-full appearance-none rounded-xl border border-[var(--brand-input-border)] bg-[var(--brand-input-bg)] px-3 pr-10 text-sm font-semibold text-[var(--brand-text)] outline-none"
              >
                {LENS_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[var(--brand-text-muted)]" />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {TYPE_FILTERS.map((filter) => {
              const active = typeFilter === filter.key;
              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setTypeFilter(filter.key)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-bold transition-colors sm:text-sm",
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/12 text-[var(--brand-primary)]"
                      : "border-[var(--brand-card-border)] bg-[var(--brand-card)] text-[var(--brand-text-muted)] hover:text-[var(--brand-text)]"
                  )}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {initialLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] px-6 py-16 text-center">
            <AlertCircle className="size-10 text-[var(--brand-danger)]" />
            <p className="text-sm font-medium text-[var(--brand-text-muted)]">
              {error}
            </p>
            <Button
              onClick={() => {
                setInitialLoading(true);
                void loadPage(1, true);
              }}
              className="rounded-xl bg-[var(--brand-primary)] font-bold text-[var(--brand-primary-text)]"
            >
              <RefreshCw className="size-4" />
              Retry
            </Button>
          </div>
        ) : powers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--brand-card-border)] bg-[var(--brand-card)] px-6 py-16 text-center">
            <Package className="size-10 text-[var(--brand-text-muted)]" />
            <p className="text-sm font-medium text-[var(--brand-text-muted)]">
              {hasQuery
                ? `No products found for "${debouncedSearch}".`
                : "No products found."}
            </p>
            <p className="max-w-md text-xs font-medium text-[var(--brand-text-muted)]">
              Shortcuts: sv (Single Vision), kt (Kryptok), v2 (Progressive). Power
              search uses SPH/CYL like -1.00/-0.50.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[var(--brand-text-muted)]">
                {totalCount} result{totalCount === 1 ? "" : "s"}
                {hasQuery ? ` for "${debouncedSearch}"` : ""}
              </p>
            </div>
            {powers.map((item) => {
              const lens = catalogPowerToLensItem(item);
              return lens ? (
                <LensProductCard key={item.id} item={lens} href={productHref(item)} />
              ) : null;
            })}
            {loadingMore && (
              <div className="space-y-3 pt-2">
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
              </div>
            )}
            {hasMore && powers.length >= LOAD_MORE_AT_INDEX && (
              <div id="catalog-search-sentinel" className="h-4" />
            )}
            {hasMore && !loadingMore && powers.length > 0 && (
              <div className="flex justify-center pt-4">
                <Button
                  variant="outline"
                  onClick={() => void loadPage(pageRef.current + 1, false)}
                  className="rounded-xl border-[var(--brand-input-border)] font-semibold"
                >
                  Load more results
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
