import { catalogImage, formatPrice } from "../data/catalog";
import type { CartData } from "../data/cart";

type Props = {
  cart: CartData | null;
  open: boolean;
  onClose: () => void;
  updateCart: (cart: CartData | null) => void;
  go: (page: string) => void;
};

export default function CartDrawer({ cart, open, onClose, updateCart, go }: Props) {
  if (!open || !cart) return null;

  const activeCart = cart;
  const total = activeCart.items.reduce((sum, item) => sum + item.dish.price * item.quantity, 0);
  const itemCount = activeCart.items.reduce((sum, item) => sum + item.quantity, 0);

  function changeQuantity(id: string, quantity: number) {
    if (sessionStorage.getItem("bocado-checkout-attempt")) return;
    const items = activeCart.items
      .map((item) => item.dish.id === id ? { ...item, quantity } : item)
      .filter((item) => item.quantity > 0);
    updateCart(items.length ? { ...activeCart, items } : null);
  }

  function openCart() {
    onClose();
    go("carrito");
  }

  return (
    <div className="cart-drawer-layer" role="presentation">
      <button className="cart-drawer-backdrop" type="button" aria-label="Cerrar carrito" onClick={onClose} />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Carrito de compra">
        <header className="cart-drawer-header">
          <div>
            <p>Tu carrito</p>
            <span>{itemCount} {itemCount === 1 ? "platillo" : "platillos"}</span>
          </div>
          <button className="cart-drawer-close" type="button" onClick={onClose} aria-label="Cerrar">×</button>
        </header>

        <p className="cart-drawer-provider">Platillos de tus proveedores</p>

        <div className="cart-drawer-items">
          {activeCart.items.map((item) => (
            <article className="cart-drawer-item" key={item.dish.id}>
              {item.dish.hasPhoto ? (
                <img src={catalogImage("dishes", item.dish.id)} alt={item.dish.name} />
              ) : <div className="cart-drawer-image-placeholder">🥗</div>}
              <div className="cart-drawer-item-copy">
                <div className="cart-drawer-item-title">
                  <h3>{item.dish.name}</h3>
                  <button type="button" onClick={() => changeQuantity(item.dish.id, 0)} aria-label={`Quitar ${item.dish.name}`}>×</button>
                </div>
                <p>{item.providerName} · {formatPrice(item.dish.price)}</p>
                <div className="cart-drawer-quantity" aria-label={`Cantidad de ${item.dish.name}`}>
                  <button type="button" onClick={() => changeQuantity(item.dish.id, item.quantity - 1)} aria-label="Reducir cantidad">−</button>
                  <span>{item.quantity}</span>
                  <button type="button" onClick={() => changeQuantity(item.dish.id, Math.min(99, item.quantity + 1))} aria-label="Aumentar cantidad">+</button>
                </div>
              </div>
              <strong>{formatPrice(item.dish.price * item.quantity)}</strong>
            </article>
          ))}
        </div>

        <footer className="cart-drawer-footer">
          <div className="cart-drawer-total"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
          <p>Los comentarios y el pago se agregan antes de confirmar el pedido.</p>
          <button className="btn primary" type="button" onClick={openCart}>Completar pedido</button>
          <button className="cart-drawer-view" type="button" onClick={openCart}>Ver carrito</button>
        </footer>
      </aside>
    </div>
  );
}
