import { useEffect, useState } from 'react';

export default function Hero({ onShopCategory }) {
  const [index, setIndex] = useState(0);
  const slides = [
    {
      style: 'hero-1', badge: 'text-bg-warning', label: 'New semester sale', icon: 'bi-headphones text-warning',
      title: <>Gear up for the<br />new semester</>,
      text: 'Keyboards, headphones and power banks at student prices. Free delivery on orders over Rs 10,000.',
      actions: <><a href="#shop" className="btn btn-warning btn-lg fw-semibold me-2">Shop now</a><a href="#reviews" className="btn btn-outline-light btn-lg">Read reviews</a></>
    },
    {
      style: 'hero-2', badge: 'text-bg-light', label: 'Wearables', icon: 'bi-smartwatch',
      title: 'Track every step',
      text: 'Smart watches and fitness bands with up to 14 days of battery.',
      actions: <button className="btn btn-light btn-lg fw-semibold" onClick={() => onShopCategory('Wearables')}>Shop wearables</button>
    },
    {
      style: 'hero-3', badge: 'text-bg-info', label: 'Promo code', icon: 'bi-tag text-info',
      title: <>10% off with <span className="text-info">FSWD10</span></>,
      text: 'Apply the code in your cart. Valid on all products.',
      actions: <a href="#shop" className="btn btn-info btn-lg fw-semibold">Start shopping</a>
    }
  ];
  const go = (step) => setIndex((i) => (i + step + slides.length) % slides.length);

  useEffect(() => {
    const timer = setTimeout(() => go(1), 5000);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <header className="carousel slide">
      <div className="carousel-indicators">
        {slides.map((s, i) => (
          <button key={s.style} type="button" data-bs-target className={i === index ? 'active' : ''} aria-label={`Slide ${i + 1}`} onClick={() => setIndex(i)} />
        ))}
      </div>
      <div className="carousel-inner">
        {slides.map((s, i) => (
          <div key={s.style} className={`carousel-item ${i === index ? 'active' : ''}`}>
            <div className={`hero-slide ${s.style} text-white`}>
              <div className="container">
                <div className="row align-items-center py-5">
                  <div className="col-md-7">
                    <span className={`badge ${s.badge} mb-3`}>{s.label}</span>
                    <h2 className="display-4 fw-bold">{s.title}</h2>
                    <p className="lead text-white-50">{s.text}</p>
                    {s.actions}
                  </div>
                  <div className="col-md-5 text-center d-none d-md-block"><i className={`bi ${s.icon} hero-icon`} /></div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <button className="carousel-control-prev" type="button" onClick={() => go(-1)}>
        <span className="carousel-control-prev-icon" aria-hidden="true" /><span className="visually-hidden">Previous</span>
      </button>
      <button className="carousel-control-next" type="button" onClick={() => go(1)}>
        <span className="carousel-control-next-icon" aria-hidden="true" /><span className="visually-hidden">Next</span>
      </button>
    </header>
  );
}
