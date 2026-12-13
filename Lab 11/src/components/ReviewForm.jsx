import { Fragment, useState } from 'react';
import { useStore } from '../context/StoreContext.jsx';

export default function ReviewForm({ productId }) {
  const { user, addReview } = useStore();
  const empty = { rating: 0, name: user?.name ?? '', text: '' };
  const [fields, setFields] = useState(empty);
  const [submitted, setSubmitted] = useState(false);
  const set = (key) => (e) => setFields({ ...fields, [key]: e.target.value });

  function onSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    if (!e.currentTarget.checkValidity() || !fields.rating) return;
    addReview(productId, { name: fields.name.trim(), rating: fields.rating, text: fields.text.trim() });
    setFields(empty);
    setSubmitted(false);
  }

  return (
    <form noValidate className={submitted ? 'was-validated' : ''} onSubmit={onSubmit}>
      <div className="mb-2">
        <div className="rating-input">
          {[5, 4, 3, 2, 1].map((n) => (
            <Fragment key={n}>
              <input type="radio" name="rating" id={`r${n}`} checked={fields.rating === n} onChange={() => setFields({ ...fields, rating: n })} />
              <label htmlFor={`r${n}`} title={`${n} star${n === 1 ? '' : 's'}`}><i className="bi bi-star-fill" /></label>
            </Fragment>
          ))}
        </div>
        {submitted && !fields.rating && <div className="invalid-feedback d-block">Please choose a star rating.</div>}
      </div>
      <div className="row g-2">
        <div className="col-sm-4">
          <input className="form-control" placeholder="Your name" required maxLength="40" value={fields.name} onChange={set('name')} />
          <div className="invalid-feedback">Enter your name.</div>
        </div>
        <div className="col-sm-8">
          <input className="form-control" placeholder="What did you think?" required minLength="5" maxLength="300" value={fields.text} onChange={set('text')} />
          <div className="invalid-feedback">Write at least 5 characters.</div>
        </div>
      </div>
      <button className="btn btn-dark btn-sm mt-2">Submit review</button>
    </form>
  );
}
