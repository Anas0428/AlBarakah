import {
  InventoryMovement,
  InventoryMovementReason,
  ProductStatus,
  ProductVariant,
} from "@/types/domain";
import { apiJson } from "./apiClient";

export interface VariantInventoryRow extends ProductVariant {
  productName: string;
  productStatus: ProductStatus;
  categoryName: string;
  stockState: "in_stock" | "low_stock" | "out_of_stock";
}

export interface MovementHistoryRow extends InventoryMovement {
  variantSku: string;
  variantLabel: string;
  productName: string;
}

export interface RecordMovementInput {
  variantId: string;
  quantityChange: number;
  reason: InventoryMovementReason;
  actorId: string;
  actorName: string;
  note?: string;
}

export const inventoryService = {
  async listVariantInventory(): Promise<VariantInventoryRow[]> {
    const data = await apiJson<{ variants: VariantInventoryRow[] }>(
      "/api/admin/inventory"
    );
    return data.variants;
  },

  async listMovementHistory(): Promise<MovementHistoryRow[]> {
    const data = await apiJson<{ movements: MovementHistoryRow[] }>(
      "/api/admin/inventory"
    );
    return data.movements;
  },

  async recordMovement(input: RecordMovementInput): Promise<InventoryMovement> {
    const data = await apiJson<{ movement: InventoryMovement }>(
      "/api/admin/inventory/movements",
      {
        method: "POST",
        body: JSON.stringify({
          variantId: input.variantId,
          quantityChange: input.quantityChange,
          reason: input.reason,
          note: input.note,
        }),
      }
    );
    return data.movement;
  },

  async updateLowStockThreshold(
    variantId: string,
    threshold: number
  ): Promise<ProductVariant> {
    const data = await apiJson<{ variant: ProductVariant }>(
      `/api/admin/inventory/thresholds/${encodeURIComponent(variantId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ threshold }),
      }
    );
    return data.variant;
  },
};
