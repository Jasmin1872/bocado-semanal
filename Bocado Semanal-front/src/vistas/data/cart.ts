import type { CatalogDish } from "./catalog";
export type CartItem = { dish: CatalogDish; quantity: number; providerId: string; providerName: string; comment?: string; requestId?: string; pendingMessageId?: string };
export type CartMenu = { menuId: string; providerId: string; week: string; dishIds: string[]; price: number; quantity: number };
export type CartData = { items: CartItem[]; menuBundles?: CartMenu[] };

export function normalizeCart(cart: CartData): CartData {
  const remaining = new Map(cart.items.map((item) => [item.dish.id, item.quantity]));
  const bundles: CartMenu[] = [];
  for (const menu of cart.menuBundles || []) {
    if (!Array.isArray(menu.dishIds) || !menu.dishIds.length || !Number.isInteger(menu.quantity) || menu.quantity < 1) continue;
    const quantity = Math.min(menu.quantity, ...menu.dishIds.map((id) => remaining.get(id) || 0));
    if (!quantity) continue;
    menu.dishIds.forEach((id) => remaining.set(id, (remaining.get(id) || 0) - quantity));
    bundles.push({ ...menu, quantity });
  }
  return { ...cart, menuBundles: bundles };
}

export function estimateCart(cart: CartData): number {
  let total = cart.items.reduce((sum, item) => sum + Math.round(item.dish.price * 100) * item.quantity, 0);
  for (const menu of cart.menuBundles || []) {
    for (const id of menu.dishIds) total -= Math.round((cart.items.find((item) => item.dish.id === id)?.dish.price || 0) * 100) * menu.quantity;
    total += Math.round(menu.price * 100) * menu.quantity;
  }
  return total / 100;
}
export function readCart(): CartData | null {
  try {
    const cart = JSON.parse(localStorage.getItem("bocado-cart") || "null");
    if (!cart || !Array.isArray(cart.items)) return null;
    return normalizeCart({ items: cart.items.map((item: CartItem) => ({ ...item, providerId: item.providerId || cart.providerId, providerName: item.providerName || cart.providerName })), menuBundles: Array.isArray(cart.menuBundles) ? cart.menuBundles : [] });
  } catch { return null; }
}
export function writeCart(cart: CartData | null) {
  if (cart) localStorage.setItem("bocado-cart", JSON.stringify(cart));
  else localStorage.removeItem("bocado-cart");
}
