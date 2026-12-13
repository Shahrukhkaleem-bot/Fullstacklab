export default function ProductImage({ product, size = 'display-1' }) {
  const [from, to] = product.colors;
  return (
    <div className="product-img d-flex align-items-center justify-content-center" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
      <i className={`bi ${product.icon} ${size} text-white`} />
    </div>
  );
}
