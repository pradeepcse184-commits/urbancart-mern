// Colour + size picker. Stock is tracked per colour/size combination.
export const stockOf = (product, color, size) => product.variants.find((v) => v.color === color && v.size === size)?.stock ?? 0;

/** First in-stock colour/size combination (falls back to the first combination). */
export function defaultVariant(product) {
  const v = product.variants.find((x) => x.stock > 0) || product.variants[0];
  return v ? { color: v.color, size: v.size } : { color: '', size: '' };
}

export default function VariantSelector({ product, value, onChange, compact }) {
  const colorHasStock = (c) => product.variants.some((v) => v.color === c && v.stock > 0);
  const pickColor = (color) => {
    // keep the current size if it is available in the new colour, otherwise choose an in-stock size
    const size = stockOf(product, color, value.size) > 0 ? value.size : (product.variants.find((v) => v.color === color && v.stock > 0)?.size || value.size);
    onChange({ color, size });
  };
  return (
    <div className={`variants ${compact ? 'compact' : ''}`}>
      <div className="opt-row">
        {!compact && <span className="opt-label">Colour</span>}
        {product.colors.map((c) => (
          <button key={c} type="button" className={`chip ${value.color === c ? 'active' : ''} ${colorHasStock(c) ? '' : 'out'}`} onClick={() => pickColor(c)} title={colorHasStock(c) ? c : `${c} (out of stock)`}>{c}</button>
        ))}
      </div>
      <div className="opt-row">
        {!compact && <span className="opt-label">Size</span>}
        {product.sizes.map((s) => {
          const out = stockOf(product, value.color, s) <= 0;
          return <button key={s} type="button" className={`chip ${value.size === s ? 'active' : ''} ${out ? 'out' : ''}`} onClick={() => onChange({ ...value, size: s })} title={out ? `${s} (out of stock)` : s}>{s}</button>;
        })}
      </div>
    </div>
  );
}

export function StockLabel({ stock }) {
  if (stock <= 0) return <span className="stock out">Out of stock</span>;
  if (stock <= 5) return <span className="stock low">Only {stock} left</span>;
  return <span className="stock in">In stock ({stock})</span>;
}
