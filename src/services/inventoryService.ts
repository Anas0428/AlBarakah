import {
  InventoryMovement,
  InventoryMovementReason,
  Product,
  ProductStatus,
} from "@/types/domain";
import { apiJson } from "./apiClient";

export interface ProductInventoryRow extends Product {
  productName: string;
  productStatus: ProductStatus;
  categoryName: string;
  stockState: "in_stock" | "low_stock" | "out_of_stock";
  thresholdMeters: number;
}

export interface MovementHistoryRow extends InventoryMovement {
  productSku: string;
  productName: string;
}

export interface RecordMovementInput {
  productId: string;
  /** Meter delta (positive = stock in, negative = stock out). */
  quantityChange: number;
  reason: InventoryMovementReason;
  note?: string;
}

export const inventoryService = {
  async listProductInventory(): Promise<ProductInventoryRow[]> {
    const data = await apiJson<{ products: ProductInventoryRow[] }>(
      "/api/admin/inventory"
    );
    return data.products;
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
          productId: input.productId,
          quantityChange: input.quantityChange,
          reason: input.reason,
          note: input.note,
        }),
      }
    );
    return data.movement;
  },

  async updateLowStockThreshold(
    productId: string,
    percent: number
  ): Promise<Product> {
    const data = await apiJson<{ product: Product }>(
      `/api/admin/inventory/thresholds/${encodeURIComponent(productId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ percent }),
      }
    );
    return data.product;
  },
};
