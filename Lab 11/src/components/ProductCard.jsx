import { useStore } from '../context/StoreContext.jsx';
import { average, money, reviewsFor } from '../lib/store.js';
import ProductImage from './ProductImage.jsx';
import Stars from './Stars.jsx';

export default function ProductCard({ product, onView }) {
  const { savedReviews, addToCart } = useStore();
  const reviews = reviewsFor(savedReviews, product.id);
  return (
    <div className="col">
      <div className="card product-card h-100 border-0 shadow-sm overflow-hidden">
        <div className="position-relative" role="button" onClick={() => onView(product.id)}>
          <ProductImage product={product} />
          {product.badge && (
            <span className={`badge ${product.badge === 'Sale' ? 'text-bg-danger' : 'text-bg-warning'} position-absolute top-0 start-0 m-2`}>{product.badge}</span>
          )}
        </div>
        <div className="card-body d-flex flex-column">
          <small className="text-body-secondary">{product.category}</small>
          <h3 className="h6 fw-bold mb-1">
            <button className="btn btn-link link-dark text-decoration-none p-0 fw-bold text-start" onClick={() => onView(product.id)}>{product.name}</button>
          </h3>
          <div className="small mb-2"><Stars rating={average(reviews)} /> <span className="text-body-secondary">({reviews.length})</span></div>
          <div className="mt-auto d-flex align-items-baseline gap-2 mb-3">
            <span className="fw-bold fs-5">{money(product.price)}</span>
            {product.oldPrice && <del className="small text-body-secondary">{money(product.oldPrice)}</del>}
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-primary btn-sm flex-grow-1" onClick={() => addToCart(product.id)}><i className="bi bi-cart-plus" /> Add to cart</button>
            <button className="btn btn-outline-secondary btn-sm" title="Details & reviews" onClick={() => onView(product.id)}><i className="bi bi-eye" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
