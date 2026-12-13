import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { FREE_SHIPPING_FROM, money, totals } from '../lib/store.js';

function QuantityControl({ line }) {
  const { setQty } = useStore();
  const commit = (e) => {
    setQty(line.id, e.target.value);
    e.target.value = Math.max(1, Math.min(Number(e.target.value) || 1, line.product.stock));
  };
  return (
    <div className="input-group input-group-sm qty-group mx-auto">
      <button className="btn btn-outline-secondary" disabled={line.qty <= 1} aria-label="Decrease" onClick={() => setQty(line.id, line.qty - 1)}>−</button>
      {/* key resets the box when the quantity changes, while still allowing free typing */}
      <input key={line.qty} type="number" className="form-control" min="1" max={line.product.stock} aria-label="Quantity"
        defaultValue={line.qty} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(e); }} />
      <button className="btn btn-outline-secondary" disabled={line.qty >= line.product.stock} aria-label="Increase" onClick={() => setQty(line.id, line.qty + 1)}>+</button>
    </div>
  );
}

export default function Cart() {
  const { cart, cartCount, promo, applyPromo, removePromo, removeFromCart, clearCart } = useStore();
  const [code, setCode] = useState('');
  const [promoStatus, setPromoStatus] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const closeConfirm = useCallback(() => setConfirmClear(false), []);
  const t = totals(cart, promo);
  const left = FREE_SHIPPING_FROM - (t.subtotal - t.discount);

  function onApply(e) {
    e.preventDefault();
    const ok = applyPromo(code);
    setPromoStatus(ok ? 'applied' : 'invalid');
    if (ok) setCode('');
  }

  return (
    <main className="container py-5">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item active" aria-current="page">Cart</li>
        </ol>
      </nav>
      <h1 className="fw-bold mb-4">Shopping cart</h1>

      {t.lines.length === 0 ? (
        <div className="text-center py-5">
          <i className="bi bi-cart-x display-1 text-body-secondary" />
          <h2 className="h4 mt-3">Your cart is empty</h2>
          <p className="text-body-secondary">Looks like you haven't added anything yet.</p>
          <Link to="/#shop" className="btn btn-primary btn-lg">Start shopping</Link>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
                <span className="fw-semibold">{cartCount} item{cartCount === 1 ? '' : 's'} in your cart</span>
                <button className="btn btn-sm btn-outline-danger" onClick={() => setConfirmClear(true)}><i className="bi bi-trash" /> Clear cart</button>
              </div>
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead className="table-light small text-uppercase">
                    <tr><th>Product</th><th>Price</th><th className="text-center">Quantity</th><th className="text-end">Total</th><th /></tr>
                  </thead>
                  <tbody>
                    {t.lines.map((line) => (
                      <tr key={line.id}>
                        <td>
                          <div className="d-flex align-items-center gap-3">
                            <div className="thumb"><ProductImage product={line.product} size="fs-2" /></div>
                            <div>
                              <div className="fw-semibold">{line.product.name}</div>
                              <small className="text-body-secondary">{line.product.category} · {line.product.stock} in stock</small>
                            </div>
                          </div>
                        </td>
                        <td className="text-nowrap">{money(line.product.price)}</td>
                        <td><QuantityControl line={line} /></td>
                        <td className="text-end fw-semibold text-nowrap">{money(line.total)}</td>
                        <td className="text-end">
                          <button className="btn btn-sm btn-link link-danger" title="Remove" onClick={() => removeFromCart(line.id)}><i className="bi bi-x-lg" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className={`alert ${left > 0 ? 'alert-info' : 'alert-success'} mt-3 d-flex align-items-center gap-2 py-2`}>
              {left > 0
                ? <><i className="bi bi-truck" /> Add <b>{money(left)}</b> more for free standard delivery.</>
                : <><i className="bi bi-check-circle-fill" /> You qualify for <b>free standard delivery</b>!</>}
            </div>
            <Link to="/#shop" className="btn btn-link px-0"><i className="bi bi-arrow-left" /> Continue shopping</Link>
          </div>

          <div className="col-lg-4">
            <div className="card border-0 shadow-sm sticky-lg-top" style={{ top: 80 }}>
              <div className="card-body">
                <h2 className="h5 fw-bold mb-3">Order summary</h2>
                <form className="input-group mb-1" onSubmit={onApply}>
                  <input type="text" className={`form-control text-uppercase ${promoStatus === 'invalid' ? 'is-invalid' : ''}`} placeholder="Promo code" aria-label="Promo code" value={code} onChange={(e) => setCode(e.target.value)} />
                  <button className="btn btn-outline-dark">Apply</button>
                </form>
                <div className="form-text mb-3">
                  {promoStatus === 'applied' && <span className="text-success"><i className="bi bi-check-circle" /> Promo code applied!</span>}
                  {promoStatus === 'invalid' && <span className="text-danger">That code is not valid. Try FSWD10.</span>}
                  {!promoStatus && <>Try <b>FSWD10</b> for 10% off.</>}
                </div>
                <ul className="list-group list-group-flush mb-3">
                  <li className="list-group-item d-flex justify-content-between px-0"><span>Subtotal</span><span>{money(t.subtotal)}</span></li>
                  {t.code && (
                    <li className="list-group-item d-flex justify-content-between px-0 text-success">
                      <span>Discount ({t.code}) <button className="btn btn-link btn-sm link-danger p-0 ms-1 align-baseline" onClick={() => { removePromo(); setPromoStatus(null); }}>remove</button></span>
                      <span>− {money(t.discount)}</span>
                    </li>
                  )}
                  <li className="list-group-item d-flex justify-content-between px-0">
                    <span>Shipping <small className="text-body-secondary">(standard)</small></span>
                    <span>{t.shipping === 0 ? <span className="text-success fw-semibold">Free</span> : money(t.shipping)}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between px-0 fw-bold fs-5"><span>Total</span><span>{money(t.total)}</span></li>
                </ul>
                <Link to="/checkout" className="btn btn-warning btn-lg w-100 fw-semibold"><i className="bi bi-lock" /> Proceed to checkout</Link>
                <p className="small text-body-secondary text-center mt-2 mb-0"><i className="bi bi-shield-check" /> Cash on delivery available</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmClear && (
        <Modal onClose={closeConfirm} dialogClass="modal-sm">
          <div className="modal-body text-center p-4">
            <i className="bi bi-exclamation-triangle display-5 text-danger" />
            <p className="mt-3 mb-0">Remove all items from your cart?</p>
          </div>
          <div className="modal-footer justify-content-center">
            <button className="btn btn-secondary" onClick={closeConfirm}>Cancel</button>
            <button className="btn btn-danger" onClick={() => { clearCart(); closeConfirm(); }}>Yes, clear it</button>
          </div>
        </Modal>
      )}
    </main>
  );
}
