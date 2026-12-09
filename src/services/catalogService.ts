import {
  Category,
  Product,
  ProductColor,
  ProductImage,
  ProductStatus,
} from "@/types/domain";
import { apiJson } from "./apiClient";

export interface StorefrontProduct extends Product {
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
  colors: ProductColor[];
  waistcoatEnabled: boolean;
  stockMeters: number;
  stockTotalMeters: number;
  lowStockThresholdPercent: number;
}

export interface SaveCategoryInput {
  id?: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  kind: "category" | "collection";
  seasons: string[];
}

export const catalogService = {
  async listProducts(): Promise<StorefrontProduct[]> {
    const data = await apiJson<{ products: StorefrontProduct[] }>(
      "/api/admin/products"
    );
    return data.products;
  },

  async saveProduct(input: SaveProductInput): Promise<StorefrontProduct> {
    const data = await apiJson<{ product: StorefrontProduct }>(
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
