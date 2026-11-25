export type CatalogDish = { id: string; name: string; description: string; ingredients?: string; price: number; hasPhoto?: boolean; photoVersion?: string };
export type CatalogMenu = { id: string; week: string; price?: number; complete?: boolean; dishes: CatalogDish[] };
export type CatalogProvider = { id: string; name: string; description: string; city: string; state: string; hasLogo?: boolean; logoVersion?: string; rating?: number; ratingCount?: number; menus: CatalogMenu[] };

export function catalogImage(kind: "providers" | "dishes", id: string) {
  return `${import.meta.env.VITE_API_URL || "/api"}/catalog/${kind}/${id}/image`;
}

export function formatPrice(price: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(price);
}
