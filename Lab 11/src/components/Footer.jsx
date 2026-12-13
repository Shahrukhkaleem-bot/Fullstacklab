import { Link } from 'react-router-dom';

const linkClass = 'link-light link-opacity-50 link-opacity-100-hover text-decoration-none';

export default function Footer() {
  return (
    <footer className="bg-dark text-white-50 pt-5 pb-3 mt-5">
      <div className="container">
        <div className="row g-4">
          <div className="col-md-5">
            <h5 className="text-white"><i className="bi bi-cpu text-warning" /> TechNest</h5>
            <p className="small">Gadgets and accessories for students and creators, delivered across Pakistan.</p>
            <p className="small mb-0"><i className="bi bi-info-circle" /> FSWD Lab 11 demo store built with React and Bootstrap 5.3. No real orders or payments are processed.</p>
          </div>
          <div className="col-6 col-md-3">
            <h6 className="text-white">Shop</h6>
            <ul className="list-unstyled small">
              <li><Link className={linkClass} to="/#shop">All products</Link></li>
              <li><Link className={linkClass} to="/cart">Cart</Link></li>
              <li><Link className={linkClass} to="/checkout">Checkout</Link></li>
            </ul>
          </div>
          <div className="col-6 col-md-4">
            <h6 className="text-white">Promo codes</h6>
            <p className="small mb-1"><span className="badge text-bg-warning">FSWD10</span> 10% off</p>
            <p className="small"><span className="badge text-bg-warning">WELCOME5</span> 5% off</p>
          </div>
        </div>
        <hr className="border-secondary" />
        <p className="small text-center mb-0">&copy; 2026 TechNest · Built by Shahrukh Kaleem · BSCS-V-B</p>
      </div>
    </footer>
  );
}
