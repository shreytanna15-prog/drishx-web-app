import { redirect } from "next/navigation";

/** PHASE-C: customer catalog stock sidecar (NON_LIVE place) removed — use storefront buy. */
export default function CatalogStockShopPage() {
  redirect("/shop");
}