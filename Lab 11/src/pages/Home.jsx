import { useCallback, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Hero from '../components/Hero.jsx';
import ProductCard from '../components/ProductCard.jsx';
import ProductModal from '../components/ProductModal.jsx';
import Stars from '../components/Stars.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { PRODUCTS } from '../data/products.js';
import { average, reviewsFor } from '../lib/store.js';

const CATEGORIES = ['All', ...new Set(PRODUCTS.map((p) => p.category))];
const FEATURES = [
  ['bi-truck', 'Free delivery', 'Over Rs 10,000'],
  ['bi-arrow-repeat', '7-day returns', 'No questions asked'],
  ['bi-cash-coin', 'Cash on delivery', 'All over Pakistan'],
  ['bi-shield-check', '1-year warranty', 'On all electronics']
];

export default function Home() {
  const { savedReviews, toast } = useStore();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');
  const [viewing, setViewing] = useState(null);
  const closeModal = useCallback(() => setViewing(null), []);

  // the search text lives in the URL so the navbar search and this box stay together
  const query = params.get('q') || '';
  const setQuery = (value) => navigate(
    { search: value ? '?q=' + encodeURIComponent(value) : '', hash: location.hash },
    { replace: true, state: { keepScroll: true } }
  );

  const rating = (p) => average(reviewsFor(savedReviews, p.id));
  const sorters = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => rating(b) - rating(a),
    name: (a, b) => a.name.localeCompare(b.name)
  };
  const q = query.trim().toLowerCase();
  const list = PRODUCTS.filter((p) =>
    (category === 'All' || p.category === category) &&
    (!q || [p.name, p.category, p.desc].some((text) => text.toLowerCase().includes(q))));
  if (sorters[sort]) list.sort(sorters[sort]);

  const allReviews = PRODUCTS.flatMap((p) => reviewsFor(savedReviews, p.id).map((r) => ({ ...r, product: p })))
    .sort((a, b) => b.date.localeCompare(a.date));
  const overall = average(allReviews);

  function shopCategory(name) {
    setCategory(name);
    document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
  }
  function reset() {
    setCategory('All');
    setSort('featured');
    setQuery('');
  }
  function subscribe(e) {
    e.preventDefault();
    e.currentTarget.reset();
    toast(<><i className="bi bi-envelope-check" /> Subscribed! Watch your inbox for deals.</>, 'primary');
  }

  return (
    <>
      <Hero onShopCategory={shopCategory} />

      <section className="bg-white border-bottom">
        <div className="container py-4">
          <div className="row row-cols-2 row-cols-md-4 g-3 text-center small">
            {FEATURES.map(([icon, title, text]) => (
              <div className="col" key={title}>
                <i className={`bi ${icon} fs-3 text-primary`} />
                <div className="fw-semibold">{title}</div>
                <div className="text-body-secondary">{text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main id="shop" className="container py-5">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1">Shop products</h2>
            <p className="text-body-secondary mb-0">
              {list.length} product{list.length === 1 ? '' : 's'}
              {q && ` matching “${query.trim()}”`}
              {category !== 'All' && ` in ${category}`}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <input type="search" className="form-control" placeholder="Search…" aria-label="Search products" style={{ width: 200 }} value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className="form-select" style={{ width: 190 }} aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="rating">Top rated</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Categories">
          {CATEGORIES.map((c) => (
            <button key={c} className={`btn btn-sm rounded-pill ${c === category ? 'btn-dark' : 'btn-outline-dark'}`} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>

        <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
          {list.map((p) => <ProductCard key={p.id} product={p} onView={setViewing} />)}
        </div>

        {list.length === 0 && (
          <div className="text-center py-5">
            <i className="bi bi-search display-4 text-body-secondary" />
            <p className="mt-3 mb-2">No products match your search.</p>
            <button className="btn btn-outline-primary" onClick={reset}>Reset filters</button>
          </div>
        )}
      </main>

      <section id="reviews" className="bg-white border-top border-bottom py-5">
        <div className="container">
          <div className="text-center mb-4">
            <h2 className="fw-bold">What our customers say</h2>
            <p className="text-body-secondary"><Stars rating={overall} /> <b>{overall.toFixed(1)}</b> out of 5 from {allReviews.length} reviews</p>
          </div>
          <div className="row row-cols-1 row-cols-md-3 g-4">
            {allReviews.slice(0, 6).map((r) => (
              <div className="col" key={`${r.product.id}-${r.name}-${r.text}`}>
                <div className="card h-100 border-0 shadow-sm">
                  <div className="card-body">
                    <div className="mb-2"><Stars rating={r.rating} /></div>
                    <p className="mb-3">“{r.text}”</p>
                    <div className="d-flex align-items-center gap-2">
                      <span className="rounded-circle bg-dark text-white d-inline-flex align-items-center justify-content-center fw-bold" style={{ width: 38, height: 38 }}>{r.name.charAt(0)}</span>
                      <div className="small">
                        <b>{r.name}</b><br />
                        <button className="btn btn-link btn-sm p-0 text-body-secondary" onClick={() => setViewing(r.product.id)}>{r.product.name}</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-body-secondary small mt-4 mb-0">Open any product to read all of its reviews or write your own.</p>
        </div>
      </section>

      <section className="container py-5">
        <div className="rounded-4 p-4 p-md-5 text-white" style={{ background: 'linear-gradient(120deg, #141e30, #3a6073)' }}>
          <div className="row align-items-center g-3">
            <div className="col-md-6"><h3 className="fw-bold mb-1">Get deals in your inbox</h3><p className="mb-0 text-white-50">One email a week. No spam.</p></div>
            <div className="col-md-6">
              <form className="input-group" onSubmit={subscribe}>
                <input type="email" className="form-control" placeholder="you@example.com" aria-label="Email" required />
                <button className="btn btn-warning fw-semibold">Subscribe</button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {viewing && <ProductModal key={viewing} productId={viewing} onClose={closeModal} />}
    </>
  );
}
