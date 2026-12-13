import { useState } from 'react';
import { useStore } from '../context/StoreContext.jsx';
import { average, findProduct, money, reviewsFor } from '../lib/store.js';
import Modal from './Modal.jsx';
import ProductImage from './ProductImage.jsx';
import ReviewForm from './ReviewForm.jsx';
import Stars from './Stars.jsx';

export default function ProductModal({ productId, onClose }) {
  const { savedReviews, addToCart } = useStore();
  const [qty, setQty] = useState(1);
  const product = findProduct(productId);
  const reviews = reviewsFor(savedReviews, productId);
  const clamp = (value) => Math.max(1, Math.min(Number(value) || 1, product.stock));

  return (
    <Modal onClose={onClose} dialogClass="modal-lg modal-dialog-scrollable">
      <div className="modal-header">
        <h5 className="modal-title fw-bold">{product.name}</h5>
        <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
      </div>
      <div className="modal-body">
        <div className="row g-4">
          <div className="col-md-5"><div className="rounded-3 overflow-hidden"><ProductImage product={product} /></div></div>
          <div className="col-md-7">
            <div className="mb-2">
              <Stars rating={average(reviews)} />{' '}
              <span className="small text-body-secondary">{average(reviews).toFixed(1)} · {reviews.length} review{reviews.length === 1 ? '' : 's'}</span>
            </div>
            <p>{product.desc}</p>
            <div className="d-flex align-items-baseline gap-2 mb-2">
              <span className="fs-3 fw-bold">{money(product.price)}</span>
              {product.oldPrice && <del className="text-body-secondary">{money(product.oldPrice)}</del>}
            </div>
            <p className="small">
              {product.stock <= 10
                ? <span className="text-danger"><i className="bi bi-exclamation-circle" /> Only {product.stock} left in stock</span>
                : <span className="text-success"><i className="bi bi-check-circle" /> In stock</span>}
            </p>
            <div className="d-flex gap-2">
              <div className="input-group qty-group">
                <button className="btn btn-outline-secondary" type="button" onClick={() => setQty(clamp(Number(qty) - 1))}>−</button>
                <input type="number" className="form-control" min="1" max={product.stock} aria-label="Quantity" value={qty}
                  onChange={(e) => setQty(e.target.value)} onBlur={() => setQty(clamp(qty))} />
                <button className="btn btn-outline-secondary" type="button" onClick={() => setQty(clamp(Number(qty) + 1))}>+</button>
              </div>
              <button className="btn btn-primary flex-grow-1" onClick={() => { addToCart(product.id, clamp(qty)); onClose(); }}>
                <i className="bi bi-cart-plus" /> Add to cart
              </button>
            </div>
          </div>
        </div>

        <hr className="my-4" />

        <h6 className="fw-bold">Customer reviews</h6>
        <div className="mb-4">
          {reviews.map((r, i) => (
            <div className="border-bottom py-2" key={reviews.length - i}>
              <div className="d-flex justify-content-between"><b>{r.name}</b><small className="text-body-secondary">{r.date}</small></div>
              <div className="small"><Stars rating={r.rating} /></div>
              <p className="mb-0 small">{r.text}</p>
            </div>
          ))}
          {reviews.length === 0 && <p className="text-body-secondary small">No reviews yet. Be the first!</p>}
        </div>

        <div className="card bg-body-tertiary border-0">
          <div className="card-body">
            <h6 className="fw-bold">Write a review</h6>
            <ReviewForm productId={product.id} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
