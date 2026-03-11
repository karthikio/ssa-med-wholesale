import { BriefcaseMedical } from 'lucide-react';
import './ProductCard.css';

const ProductCard = ({ product, onClick }) => {
  const primaryImage = (Array.isArray(product.images) && product.images.length > 0)
    ? product.images[0].url
    : product.imageUrl;

  return (
    <div className="product-card-component" onClick={() => onClick(product.id)}>
      <div className="product-card-image">
        {primaryImage ? (
          <img src={primaryImage} alt={product.name} />
        ) : (
          <div className="product-card-no-image">
            <BriefcaseMedical size={48} strokeWidth={1.5} />
          </div>
        )}
        {product.stock < 10 && product.stock > 0 && (
          <span className="product-card-badge low">Only {product.stock} left</span>
        )}
        {product.stock === 0 && (
          <span className="product-card-badge out">Out of Stock</span>
        )}
      </div>
      <div className="product-card-body">
        <h3 className="product-card-title">{product.name}</h3>
        {product.scientificName && (
          <p className="product-card-subtitle">{product.scientificName}</p>
        )}
        <div className="product-card-actions">
          <div className="product-card-price-wrapper">
            <span className="product-card-price-label">Price</span>
            <span className="product-card-price-value">Rs {parseFloat(product.price).toFixed(2)}</span>
          </div>
          <button
            className="product-card-button"
            onClick={(e) => {
              e.stopPropagation();
              onClick(product.id);
            }}
          >
            View Details
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
