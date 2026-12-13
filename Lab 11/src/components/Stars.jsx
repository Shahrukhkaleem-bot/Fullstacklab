export default function Stars({ rating }) {
  return (
    <span className="text-warning">
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={`bi ${rating >= i ? 'bi-star-fill' : rating >= i - 0.5 ? 'bi-star-half' : 'bi-star'}`} />
      ))}
    </span>
  );
}
