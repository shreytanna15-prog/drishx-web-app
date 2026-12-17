import { fetchWithRetry } from "@/lib/fetch-with-retry";
import type {
  GroupedPickerDto,
  ResolveSelectionResult,
} from "./types";

export async function fetchProductPowerPicker(
  productId: string
): Promise<GroupedPickerDto> {
  const res = await fetchWithRetry(
    `/api/storefront/products/${encodeURIComponent(productId)}/power-picker`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Could not load power picker.");
  return res.json() as Promise<GroupedPickerDto>;
}

export async function resolvePowerSelection(body: {
  productId: string;
  sph: number;
  cyl: number;
  axis?: number | null;
}): Promise<ResolveSelectionResult> {
  const res = await fetchWithRetry(`/api/catalog/powers/resolve-selection`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & Partial<ResolveSelectionResult>;
  if (!res.ok) {
    throw new Error(data.error || "Could not resolve power selection.");
  }
  return data as ResolveSelectionResult;
}
