import {
  Category,
  Product,
  ProductImage,
  ProductStatus,
  ProductVariant,
} from "@/types/domain";
import { apiJson } from "./apiClient";

export interface ProductWithVariants extends Product {
  variants: ProductVariant[];
  totalStock: number;
  categoryName: string;
}

export interface SaveProductInput {
  id?: string;
  name: string;
  sku: string;
  description: string;
  categoryId: string;
  collectionIds: string[];
  basePrice: number;
  salePrice?: number;
  status: ProductStatus;
  visibility: "visible" | "hidden";
  isFeatured: boolean;
  images: ProductImage[];
  variants: Array<{
    id?: string;
    sku: string;
    size: string;
    color: string;
    colorHex?: string;
    priceOverride?: number;
    availableQuantity: number;
    lowStockThreshold: number;
  }>;
}

export interface SaveCategoryInput {
  id?: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  kind: "category" | "collection";
}

export const catalogService = {
  async listProducts(): Promise<ProductWithVariants[]> {
    const data = await apiJson<{ products: ProductWithVariants[] }>(
      "/api/admin/products"
    );
    return data.products;
  },

  async saveProduct(input: SaveProductInput): Promise<ProductWithVariants> {
    const data = await apiJson<{ product: ProductWithVariants }>(
      "/api/admin/products",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    return data.product;
  },

  async setProductStatus(
    productId: string,
    status: ProductStatus
  ): Promise<Product> {
    const data = await apiJson<{ product: Product }>(
      `/api/admin/products/${encodeURIComponent(productId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    );
    return data.product;
  },

  async listCategories(): Promise<Category[]> {
    const data = await apiJson<{ categories: Category[] }>(
      "/api/admin/categories"
    );
    return data.categories;
  },

  async saveCategory(input: SaveCategoryInput): Promise<Category> {
    const data = await apiJson<{ category: Category }>(
      "/api/admin/categories",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    return data.category;
  },
};
