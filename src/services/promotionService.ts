import { DiscountType, Promotion, StoreContent } from "@/types/domain";
import { apiJson } from "./apiClient";

export interface SavePromotionInput {
  id?: string;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount?: number;
  validFrom: string;
  validTo: string;
  usageLimit: number;
  isActive: boolean;
}

export const promotionService = {
  async listPromotions(): Promise<Promotion[]> {
    const data = await apiJson<{ promotions: Promotion[] }>(
      "/api/admin/promotions"
    );
    return data.promotions;
  },

  async savePromotion(input: SavePromotionInput): Promise<Promotion> {
    const data = await apiJson<{ promotion: Promotion }>(
      "/api/admin/promotions",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    return data.promotion;
  },

  async togglePromotion(promotionId: string): Promise<Promotion> {
    const data = await apiJson<{ promotion: Promotion }>(
      `/api/admin/promotions/${encodeURIComponent(promotionId)}/toggle`,
      {
        method: "PATCH",
      }
    );
    return data.promotion;
  },

  async getStoreContent(): Promise<StoreContent> {
    const data = await apiJson<{ storeContent: StoreContent }>(
      "/api/admin/store-content"
    );
    return data.storeContent;
  },

  async updateStoreContent(content: StoreContent): Promise<StoreContent> {
    const data = await apiJson<{ storeContent: StoreContent }>(
      "/api/admin/store-content",
      {
        method: "PUT",
        body: JSON.stringify(content),
      }
    );
    return data.storeContent;
  },
};
