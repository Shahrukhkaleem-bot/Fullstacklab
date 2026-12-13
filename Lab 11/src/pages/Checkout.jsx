import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { money, totals } from '../lib/store.js';

const CITIES = ['Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Peshawar', 'Quetta', 'Multan', 'Faisalabad'];
const Free = () => <span className="text-success fw-semibold">Free</span>;

function Field({ className, label, error, id, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="form-label">{label}</label>
      {children}
      <div className="invalid-feedback">{error}</div>
    </div>
  );
}

export default function Checkout() {
  const { user, cart, promo, placeOrder } = useStore();
  const [fields, setFields] = useState({
    fullName: user?.name ?? '', email: user?.email ?? '', phone: '', city: '', address: '', postal: '',
    shipping: 'standard', payment: 'Cash on delivery', ccName: '', ccNumber: '', ccExp: '', ccCvv: '', agree: false
  });
  const [validated, setValidated] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState(null);
  const [placedTotals, setPlacedTotals] = useState(null);

  // checkout needs an account and something to buy
  if (!user) return <Navigate to="/login?next=/checkout" replace />;
  if (cart.length === 0 && !order) return <Navigate to="/cart" replace />;

  const bind = (key) => ({ id: key, value: fields[key], onChange: (e) => setFields({ ...fields, [key]: e.target.value }) });
  const radio = (key, value) => ({ type: 'radio', name: key, value, checked: fields[key] === value, onChange: () => setFields({ ...fields, [key]: value }) });
  const byCard = fields.payment === 'Card (demo)';
  // after ordering the cart is empty, so keep showing what was ordered
  const t = placedTotals ?? totals(cart, promo, fields.shipping);
  const standardFree = totals(cart, promo, 'standard').shipping === 0;

  // card number in groups of four
  const onCardNumber = (e) => setFields({ ...fields, ccNumber: e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ') });

  function onSubmit(e) {
    e.preventDefault();
    setValidated(true);
    const form = e.currentTarget;
    if (!form.checkValidity()) { form.querySelector(':invalid')?.focus(); return; }
    setPlacing(true);
    setTimeout(() => {
      setPlacedTotals(t);
      setValidated(false);
      setOrder(placeOrder({
        name: fields.fullName.trim(), phone: '+92 ' + fields.phone.trim(), address: fields.address.trim(),
        city: fields.city, postal: fields.postal.trim(), shippingMethod: fields.shipping, payment: fields.payment
      }));
      // never keep card data around
      setFields((f) => ({ ...f, ccName: '', ccNumber: '', ccExp: '', ccCvv: '' }));
    }, 900);
  }

  return (
    <main className="container py-5">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><Link to="/cart">Cart</Link></li>
          <li className="breadcrumb-item active" aria-current="page">Checkout</li>
        </ol>
      </nav>

      <div className="d-flex justify-content-between text-center small mb-4">
        <div className="flex-fill"><span className="badge rounded-pill text-bg-success"><i className="bi bi-check" /></span><div>Cart</div></div>
        <div className="flex-fill"><span className="badge rounded-pill text-bg-primary">2</span><div className="fw-semibold">Details &amp; payment</div></div>
        <div className="flex-fill"><span className="badge rounded-pill text-bg-secondary">3</span><div className="text-body-secondary">Confirmation</div></div>
      </div>

      <form noValidate className={validated ? 'was-validated' : ''} onSubmit={onSubmit}>
        <div className="row g-4">
          <div className="col-lg-7">
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-body p-4">
                <h2 className="h5 fw-bold mb-3"><i className="bi bi-geo-alt" /> Delivery details</h2>
                <div className="row g-3">
                  <Field className="col-md-6" id="fullName" label="Full name" error="Please enter your full name.">
                    <input type="text" className="form-control" required minLength="3" autoComplete="name" {...bind('fullName')} />
                  </Field>
                  <Field className="col-md-6" id="email" label="Email" error="Please enter a valid email.">
                    <input type="email" className="form-control" required autoComplete="email" {...bind('email')} />
                  </Field>
                  <div className="col-md-6">
                    <label htmlFor="phone" className="form-label">Phone</label>
                    <div className="input-group has-validation">
                      <span className="input-group-text">+92</span>
                      <input type="tel" className="form-control" placeholder="3XX XXXXXXX" required pattern="3[0-9]{2}\s?[0-9]{7}" autoComplete="tel-national" {...bind('phone')} />
                      <div className="invalid-feedback">Enter a mobile number like 312 3456789.</div>
                    </div>
                  </div>
                  <Field className="col-md-6" id="city" label="City" error="Please select a city.">
                    <select className="form-select" required {...bind('city')}>
                      <option value="">Choose…</option>
                      {CITIES.map((city) => <option key={city}>{city}</option>)}
                    </select>
                  </Field>
                  <Field className="col-md-9" id="address" label="Street address" error="Please enter your delivery address.">
                    <input type="text" className="form-control" placeholder="House 12, Street 4, Sector …" required minLength="8" autoComplete="street-address" {...bind('address')} />
                  </Field>
                  <Field className="col-md-3" id="postal" label="Postal code" error="5 digits.">
                    <input type="text" className="form-control" required pattern="[0-9]{5}" inputMode="numeric" autoComplete="postal-code" {...bind('postal')} />
                  </Field>
                </div>
              </div>
            </div>

            <div className="card border-0 shadow-sm mb-4">
              <div className="card-body p-4">
                <h2 className="h5 fw-bold mb-3"><i className="bi bi-truck" /> Shipping method</h2>
                <div className="list-group">
                  <label className="list-group-item d-flex gap-3 align-items-center">
                    <input className="form-check-input flex-shrink-0" {...radio('shipping', 'standard')} />
                    <span className="flex-grow-1"><b>Standard</b><br /><small className="text-body-secondary">3–5 working days · free over Rs 10,000</small></span>
                    <span className="fw-semibold">{standardFree ? <Free /> : 'Rs 250'}</span>
                  </label>
                  <label className="list-group-item d-flex gap-3 align-items-center">
                    <input className="form-check-input flex-shrink-0" {...radio('shipping', 'express')} />
                    <span className="flex-grow-1"><b>Express</b><br /><small className="text-body-secondary">Next working day in major cities</small></span>
                    <span className="fw-semibold">Rs 500</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="card border-0 shadow-sm">
              <div className="card-body p-4">
                <h2 className="h5 fw-bold mb-3"><i className="bi bi-credit-card" /> Payment</h2>
                <div className="form-check mb-2">
                  <input className="form-check-input" id="payCod" {...radio('payment', 'Cash on delivery')} />
                  <label className="form-check-label" htmlFor="payCod"><i className="bi bi-cash" /> Cash on delivery</label>
                </div>
                <div className="form-check mb-3">
                  <input className="form-check-input" id="payCard" {...radio('payment', 'Card (demo)')} />
                  <label className="form-check-label" htmlFor="payCard"><i className="bi bi-credit-card-2-front" /> Debit / credit card <span className="badge text-bg-secondary">demo</span></label>
                </div>
                {byCard && (
                  <>
                    <div className="alert alert-warning small py-2"><i className="bi bi-exclamation-triangle" /> This is a demo store. Don't enter real card details; use <b>4242 4242 4242 4242</b>. Card details are never saved.</div>
                    <div className="row g-3">
                      <Field className="col-12" id="ccName" label="Name on card" error="Required.">
                        <input type="text" className="form-control" required autoComplete="off" {...bind('ccName')} />
                      </Field>
                      <Field className="col-md-6" id="ccNumber" label="Card number" error="16 digits.">
                        <input type="text" className="form-control" required inputMode="numeric" pattern="(\d{4}\s?){3}\d{4}" placeholder="4242 4242 4242 4242" autoComplete="off" {...bind('ccNumber')} onChange={onCardNumber} />
                      </Field>
                      <Field className="col-6 col-md-3" id="ccExp" label="Expiry" error="MM/YY">
                        <input type="text" className="form-control" required placeholder="MM/YY" pattern="(0[1-9]|1[0-2])\/\d{2}" autoComplete="off" {...bind('ccExp')} />
                      </Field>
                      <Field className="col-6 col-md-3" id="ccCvv" label="CVV" error="3 digits.">
                        <input type="password" className="form-control" required pattern="\d{3}" inputMode="numeric" autoComplete="off" {...bind('ccCvv')} />
                      </Field>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-5">
            <div className="card border-0 shadow-sm sticky-lg-top" style={{ top: 80 }}>
              <div className="card-body p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0">Your order</h2>
                  <Link to="/cart" className="small">Edit cart</Link>
                </div>
                <ul className="list-group list-group-flush mb-3">
                  {t.lines.map((line) => (
                    <li key={line.id} className="list-group-item d-flex align-items-center gap-3 px-0">
                      <div className="position-relative" style={{ width: 52 }}>
                        <div className="thumb w-100"><ProductImage product={line.product} size="fs-4" /></div>
                        <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill text-bg-dark">{line.qty}</span>
                      </div>
                      <span className="flex-grow-1 small">{line.product.name}</span>
                      <span className="small fw-semibold text-nowrap">{money(line.total)}</span>
                    </li>
                  ))}
                </ul>
                <ul className="list-group list-group-flush mb-3">
                  <li className="list-group-item d-flex justify-content-between px-0"><span>Subtotal</span><span>{money(t.subtotal)}</span></li>
                  {t.code && <li className="list-group-item d-flex justify-content-between px-0 text-success"><span>Discount ({t.code})</span><span>− {money(t.discount)}</span></li>}
                  <li className="list-group-item d-flex justify-content-between px-0"><span>Shipping</span><span>{t.shipping === 0 ? <Free /> : money(t.shipping)}</span></li>
                  <li className="list-group-item d-flex justify-content-between px-0 fw-bold fs-5"><span>Total</span><span>{money(t.total)}</span></li>
                </ul>
                <div className="form-check mb-3">
                  <input className="form-check-input" type="checkbox" id="agree" required checked={fields.agree} onChange={(e) => setFields({ ...fields, agree: e.target.checked })} />
                  <label className="form-check-label small" htmlFor="agree">I confirm my order details are correct</label>
                  <div className="invalid-feedback">Please confirm before placing your order.</div>
                </div>
                <button type="submit" className="btn btn-success btn-lg w-100 fw-semibold" disabled={placing}>
                  {placing
                    ? <><span className="spinner-border spinner-border-sm" /> Placing order…</>
                    : <><i className="bi bi-bag-check" /> Place order</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {order && (
        <Modal>
          <div className="modal-body text-center p-5">
            <i className="bi bi-check-circle-fill display-1 text-success" />
            <h2 className="h3 fw-bold mt-3">Order placed!</h2>
            <p className="mb-1">Thank you, <b>{order.shipTo.name}</b>.</p>
            <p className="text-body-secondary">Order <b>{order.id}</b> · {money(order.total)} · {order.payment}</p>
            <p className="small text-body-secondary mb-4">Your order will be delivered to {order.shipTo.address}, {order.shipTo.city}.</p>
            <Link to="/" className="btn btn-primary">Continue shopping</Link>
          </div>
        </Modal>
      )}
    </main>
  );
}
