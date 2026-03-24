import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, limit, getDocs, updateDoc, arrayUnion, arrayRemove, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../config/firebase';
import {
  ArrowLeft, ShoppingCart, Heart, Share2, BriefcaseMedical,
  Truck, Shield, Clock, Check, AlertCircle, MapPin
} from 'lucide-react';
import ProductCard from '../components/ProductCard';
import LocationModal from '../components/LocationModal';
import LocationBadge from '../components/LocationBadge';
import Footer from '../components/Footer';
import './ProductDetail.css';


const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [varieties, setVarieties] = useState([]);
  const [selectedImage, setSelectedImage] = useState('');
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);


  useEffect(() => {
    const productRef = doc(db, 'products', id);

    const unsubscribe = onSnapshot(productRef, (productDoc) => {
      if (productDoc.exists()) {
        const productData = { id: productDoc.id, ...productDoc.data() };
        setProduct(productData);
        const initialImage = (Array.isArray(productData.images) && productData.images.length > 0)
          ? productData.images[0].url
          : (productData.imageUrl || '');
        setSelectedImage(initialImage);

        if (quantity > productData.stock) {
          setQuantity(productData.stock > 0 ? productData.stock : 1);
        }
      } else {
        navigate('/products');
      }
      setLoading(false);
    });


    return () => unsubscribe();
  }, [id, navigate, quantity]);


  useEffect(() => {
    const fetchRelatedProducts = async () => {
      if (!product || !product.category) return;

      try {
        const q = query(
          collection(db, 'products'),
          where('category', '==', product.category)
        );

        const querySnapshot = await getDocs(q);
        const relatedData = querySnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter(item => item.id !== id)
          .slice(0, 4);

        setRelatedProducts(relatedData);
      } catch (error) {
        console.error('Error fetching related products:', error);
      }
    };

    fetchRelatedProducts();
  }, [product, id]);

  // Fetch varieties
  useEffect(() => {
    const fetchVarieties = async () => {
      if (!product || !product.varieties || product.varieties.length === 0) {
        setVarieties([]);
        return;
      }

      try {
        const varietyPromises = product.varieties.map(varietyId =>
          getDoc(doc(db, 'products', varietyId))
        );

        const varietyDocs = await Promise.all(varietyPromises);
        const varietiesData = varietyDocs
          .filter(doc => doc.exists())
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

        setVarieties(varietiesData);
      } catch (error) {
        console.error('Error fetching varieties:', error);
      }
    };

    fetchVarieties();
  }, [product]);


  useEffect(() => {
    const checkFavorite = async () => {
      if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const favorites = userDoc.data().favorites || [];
          setIsFavorite(favorites.includes(id));
        }
      }
    };
    checkFavorite();
  }, [user, id]);


  useEffect(() => {
    const loadUserLocation = async () => {
      if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().deliveryLocation) {
          const savedLocation = userDoc.data().deliveryLocation;
          setUserLocation(savedLocation);
          setDeliveryAvailable(savedLocation.available);
        }
      }
    };
    loadUserLocation();
  }, [user]);


  const handleQuantityChange = (change) => {
    const newQuantity = quantity + change;
    if (newQuantity >= 1 && newQuantity <= product.stock) {
      setQuantity(newQuantity);
    }
  };


  const handleLocationConfirmed = async (locationData) => {
    setUserLocation(locationData);
    setDeliveryAvailable(locationData.available);
    setShowLocationModal(false);

    if (user) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
          deliveryLocation: {
            ...locationData,
            lastChecked: new Date().toISOString()
          }
        });
      } catch (error) {
        console.error('Error saving location:', error);
      }
    }
  };


  const handleAddToCart = async () => {
    if (!user) {
      navigate('/signin', { state: { from: { pathname: `/product/${id}` } } });
      return;
    }

    if (!userLocation) {
      setShowLocationModal(true);
      return;
    }

    if (!deliveryAvailable) {
      alert('Sorry, we don\'t deliver to your area. Please update your location or choose a different delivery address.');
      return;
    }


    if (product.stock === 0) {
      alert('Sorry, this product is out of stock.');
      return;
    }


    if (quantity > product.stock) {
      alert(`Sorry, only ${product.stock} items available in stock.`);
      setQuantity(product.stock);
      return;
    }


    setAddingToCart(true);
    try {
      const productDoc = await getDoc(doc(db, 'products', id));
      if (!productDoc.exists()) {
        alert('Product no longer available.');
        setAddingToCart(false);
        return;
      }


      const currentStock = productDoc.data().stock;
      if (currentStock === 0) {
        alert('Sorry, this product just went out of stock.');
        setAddingToCart(false);
        return;
      }


      if (quantity > currentStock) {
        alert(`Sorry, only ${currentStock} items available in stock.`);
        setQuantity(currentStock);
        setAddingToCart(false);
        return;
      }


      const userRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userRef);

      let cart = [];
      if (userDoc.exists()) {
        cart = userDoc.data().cart || [];
      }


      const existingItemIndex = cart.findIndex(item => item.productId === id);

      if (existingItemIndex > -1) {
        const newTotalQuantity = cart[existingItemIndex].quantity + quantity;
        if (newTotalQuantity > currentStock) {
          alert(`Cannot add ${quantity} more. You already have ${cart[existingItemIndex].quantity} in cart. Only ${currentStock} available.`);
          setAddingToCart(false);
          return;
        }
        cart[existingItemIndex].quantity = newTotalQuantity;
      } else {
        cart.push({
          productId: id,
          quantity: quantity,
          addedAt: new Date().toISOString()
        });
      }


      await updateDoc(userRef, { cart });
      alert(`Added ${quantity} ${product.name} to cart!`);
      setQuantity(1);
    } catch (error) {
      console.error('Error adding to cart:', error);
      alert('Failed to add to cart. Please try again.');
    } finally {
      setAddingToCart(false);
    }
  };


  const handleToggleFavorite = async () => {
    if (!user) {
      navigate('/signin', { state: { from: { pathname: `/product/${id}` } } });
      return;
    }


    try {
      const userRef = doc(db, 'users', user.uid);

      if (isFavorite) {
        await updateDoc(userRef, {
          favorites: arrayRemove(id)
        });
        setIsFavorite(false);
      } else {
        await updateDoc(userRef, {
          favorites: arrayUnion(id)
        });
        setIsFavorite(true);
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      alert('Failed to update favorites. Please try again.');
    }
  };


  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          url: window.location.href
        });
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Error sharing:', error);
        }
      }
    } else {
      setShowShareMenu(!showShareMenu);
    }
  };


  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Link copied to clipboard!');
    setShowShareMenu(false);
  };


  if (loading) {
    return (
      <div className="product-detail-loading">
        <BriefcaseMedical size={64} className="loading-spinner" />
        <p>Loading product details...</p>
      </div>
    );
  }


  if (!product) {
    return null;
  }


  const isOutOfStock = product.stock === 0;
  const isLowStock = product.stock > 0 && product.stock < 10;


  return (
    <div className="product-detail-page">
      <div className="product-detail-container">
        <button className="back-button" onClick={() => navigate(-1)}>
          <ArrowLeft size={20} />
          Back
        </button>


        <div className="product-detail-content">
          <div className="product-gallery">
            <div className="main-image">
              {selectedImage ? (
                <img src={selectedImage} alt={product.name} />
              ) : (
                <div className="no-image-large">
                  <BriefcaseMedical size={120} strokeWidth={1} />
                </div>
              )}
              {isOutOfStock && (
                <div className="out-of-stock-overlay">
                  <span>Out of Stock</span>
                </div>
              )}
            </div>
            {Array.isArray(product.images) && product.images.length > 1 && (
              <div
                className="product-thumbnails"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))',
                  gap: '8px',
                  marginTop: '12px'
                }}
              >
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(img.url)}
                    aria-label={`View image ${idx + 1}`}
                    style={{
                      border: selectedImage === img.url ? '2px solid var(--color-primary)' : '1px solid var(--color-gray)',
                      padding: 0,
                      borderRadius: '6px',
                      overflow: 'hidden',
                      background: 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <img
                      src={img.url}
                      alt={`${product.name} ${idx + 1}`}
                      style={{ width: '100%', height: '64px', objectFit: 'cover', display: 'block' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>


          <div className="product-info-section">
            <div className="product-header-detail">
              <div>
                {product.category && (
                  <span className="product-category-badge">
                    {product.category.toUpperCase().replace(/-/g, ' ')}
                  </span>
                )}
                <h1 className="product-title-detail">{product.name}</h1>
                {product.scientificName && (
                  <p className="product-subtitle-detail">{product.scientificName}</p>
                )}
              </div>
              <div className="product-actions-top">
                <button
                  className={`icon-button ${isFavorite ? 'favorite-active' : ''}`}
                  onClick={handleToggleFavorite}
                  title={isFavorite ? 'Remove from Wishlist' : 'Add to Wishlist'}
                >
                  <Heart size={22} fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
                <div className="share-wrapper">
                  <button className="icon-button" onClick={handleShare} title="Share">
                    <Share2 size={22} />
                  </button>
                  {showShareMenu && (
                    <div className="share-menu">
                      <button onClick={copyLink}>Copy Product Link</button>
                    </div>
                  )}
                </div>
              </div>
            </div>


            <div className="price-section-detail">
              <div className="price-main">
                <span className="price-label-detail">Price</span>
                <span className="price-value-detail">Rs {parseFloat(product.price).toFixed(2)}</span>
              </div>
            </div>


            <div className="stock-info-detail">
              {isOutOfStock ? (
                <div className="stock-badge-detail out-stock">
                  <AlertCircle size={18} />
                  Out of Stock
                </div>
              ) : isLowStock ? (
                <div className="stock-badge-detail low-stock">
                  <AlertCircle size={18} />
                  Only {product.stock} left in stock
                </div>
              ) : (
                <div className="stock-badge-detail in-stock">
                  <Check size={18} />
                  In Stock ({product.stock} available)
                </div>
              )}
            </div>


            {userLocation && (
              <LocationBadge
                location={userLocation}
                onChangeLocation={() => setShowLocationModal(true)}
              />
            )}

            {!userLocation && user && (
              <button
                className="btn-check-delivery"
                onClick={() => setShowLocationModal(true)}
              >
                <MapPin size={18} />
                Check Delivery Availability
              </button>
            )}


            {!isOutOfStock && (
              <div className="quantity-cart-section">
                <div className="quantity-selector">
                  <label>Quantity</label>
                  <div className="quantity-controls">
                    <button
                      onClick={() => handleQuantityChange(-1)}
                      disabled={quantity <= 1}
                    >
                      -
                    </button>
                    <span>{quantity}</span>
                    <button
                      onClick={() => handleQuantityChange(1)}
                      disabled={quantity >= product.stock}
                    >
                      +
                    </button>
                  </div>
                </div>


                <button
                  className="add-to-cart-btn"
                  onClick={handleAddToCart}
                  disabled={addingToCart || product.stock === 0}
                >
                  <ShoppingCart size={20} />
                  {addingToCart ? 'Adding...' : 'Add to Cart'}
                </button>
              </div>
            )}


            <div className="product-features">
              <div className="feature-item-detail">
                <Truck size={20} />
                <div>
                  <strong>Free Shipping</strong>
                  <p>On orders over Rs 10000</p>
                </div>
              </div>
              <div className="feature-item-detail">
                <Shield size={20} />
                <div>
                  <strong>Quality Assurance</strong>
                  <p>Certified medical grade</p>
                </div>
              </div>
              <div className="feature-item-detail">
                <Truck size={20} />
                <div>
                  <strong>Reliable Logistics</strong>
                  <p>Secure medical transport</p>
                </div>
              </div>
            </div>


            {product.description && (
              <div className="product-description">
                <h2>Product Information</h2>
                <div
                  className="description-content"
                  dangerouslySetInnerHTML={{ __html: product.description }}
                />
              </div>
            )}
          </div>
        </div>

        {varieties.length > 0 && (
          <div className="varieties-section-detail">
            <h2>Other Available Varieties</h2>
            <div className="varieties-grid">
              {varieties.map(variety => (
                <div
                  key={variety.id}
                  className="variety-card"
                  onClick={() => navigate(`/product/${variety.id}`)}
                >
                  <div className="variety-image">
                    {variety.images && variety.images.length > 0 ? (
                      <img src={variety.images[0].url} alt={variety.name} />
                    ) : (
                      <div className="no-image-variety">No Image</div>
                    )}
                    {variety.stock === 0 && (
                      <div className="variety-out-of-stock-badge">Not Available</div>
                    )}
                  </div>
                  <div className="variety-info">
                    <h3>{variety.name}</h3>
                    <p className="variety-price">${parseFloat(variety.price).toFixed(2)}</p>
                    <span className={`variety-stock-badge ${variety.stock > 0 ? 'in-stock' : 'out-stock'}`}>
                      {variety.stock > 0 ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {relatedProducts.length > 0 && (
          <div className="related-products-section">
            <h2>Related Products</h2>
            <div className="related-products-grid">
              {relatedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onClick={(id) => navigate(`/product/${id}`)}
                />
              ))}
            </div>
          </div>
        )}
      </div>


      <Footer />

      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onLocationConfirmed={handleLocationConfirmed}
      />
    </div>
  );
};


export default ProductDetail
