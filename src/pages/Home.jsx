import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, limit, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import { ArrowRight, BriefcaseMedical, MapPin, ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import Footer from '../components/Footer';
import './Home.css';

const Home = () => {
  const navigate = useNavigate();
  const [banners, setBanners] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);

  const categories = [
    { id: 'pharmaceuticals-drugs', name: 'Pharmaceuticals and Drugs', image: '/categories/pharmaceuticals-drugs.jpg' },
    { id: 'disposables', name: 'Medical Disposables', image: '/categories/disposables.jpg' },
    { id: 'medical-equipment', name: 'Equipment & Instruments', image: '/categories/medical-equipment.jpg' },
  ];


  useEffect(() => {
    const bannersQuery = query(collection(db, 'banners'), orderBy('order', 'asc'));
    const bannersUnsubscribe = onSnapshot(bannersQuery, (querySnapshot) => {
      const bannersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setBanners(bannersData);
    });

    const productsQuery = query(collection(db, 'products'), limit(20));
    const productsUnsubscribe = onSnapshot(productsQuery, (querySnapshot) => {
      const productsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setFeaturedProducts(productsData);
      setLoading(false);
    });

    return () => {
      bannersUnsubscribe();
      productsUnsubscribe();
    };
  }, []);

  useEffect(() => {
    if (banners.length === 0) return;

    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 8000);

    return () => clearInterval(interval);
  }, [banners.length]);

  const handleCategoryClick = (categoryId) => {
    navigate(`/products?category=${categoryId}`);
  };

  const handleProductClick = (productId) => {
    navigate(`/product/${productId}`);
  };

  const handleBannerClick = (link) => {
    if (link) {
      if (link.startsWith('http')) {
        window.location.href = link;
      } else {
        navigate(link);
      }
    }
  };

  return (
    <div className="home-container">
      {banners.length > 0 && (
        <div className="modern-hero-carousel">
          <div className="carousel-slides-wrapper">
            {banners.map((banner, index) => (
              <div
                key={banner.id}
                className={`modern-slide ${index === currentSlide ? 'active' : ''}`}
                style={{
                  transform: `translateX(${(index - currentSlide) * 100}%)`
                }}
              >
                <div className="slide-image">
                  <img src={banner.imageUrl} alt={banner.title} />
                </div>
                <div className="slide-overlay">
                  <div className="slide-content">
                    <h1 className="slide-title">{banner.title}</h1>
                    {banner.description && (
                      <p className="slide-description">{banner.description}</p>
                    )}
                    {banner.link && (
                      <button
                        className="slide-btn"
                        onClick={() => handleBannerClick(banner.link)}
                      >
                        {banner.buttonText || 'Shop Now'}
                        <ArrowRight size={20} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {banners.length > 1 && (
            <>
              <button
                className="carousel-nav prev"
                onClick={() => setCurrentSlide((prev) => (prev - 1 + banners.length) % banners.length)}
                aria-label="Previous slide"
              >
                <ChevronLeft size={32} />
              </button>
              <button
                className="carousel-nav next"
                onClick={() => setCurrentSlide((prev) => (prev + 1) % banners.length)}
                aria-label="Next slide"
              >
                <ChevronRight size={32} />
              </button>

              <div className="carousel-indicators">
                {banners.map((_, index) => (
                  <button
                    key={index}
                    className={`indicator ${index === currentSlide ? 'active' : ''}`}
                    onClick={() => setCurrentSlide(index)}
                    aria-label={`Go to slide ${index + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <section className="categories-section">
        <div className="container">
          <div className="section-header">
            <h2>Shop by Category</h2>
            <p>Explore our comprehensive inventory of pharmaceutical and medical supplies</p>
          </div>
          <div className="categories-grid-image">
            {categories.map((category) => (
              <div
                key={category.id}
                className="category-card-image"
                onClick={() => handleCategoryClick(category.id)}
              >
                <div className="category-image-wrapper">
                  <img src={category.image} alt={category.name} />
                  <div className="category-overlay">
                    <h3>{category.name}</h3>
                    <ArrowRight className="category-arrow" size={20} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="products-section">
        <div className="container">
          <div className="section-header">
            <h2>Featured Medical Supplies</h2>
            <p>Top-rated pharmaceuticals and equipment for healthcare professionals</p>
          </div>
          {loading ? (
            <div className="products-loading">
              <BriefcaseMedical size={48} className="loading-icon" />
              <p>Loading products...</p>
            </div>
          ) : (
            <div className="products-grid">
              {featuredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onClick={handleProductClick}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="about-section">
        <div className="container">
          <div className="about-content">
            <div className="about-text">
              <h2>About Us</h2>
              <p>
                SRI SARATHAA AGENCIES is a premier medical wholesale distributor serving authorized pharmacies, clinics, and healthcare institutions.
                We specialize in supplying a comprehensive range of medicines, surgical items, and healthcare equipment with a focus on efficiency and reliability.
              </p>
              <p>
                Our mission is to streamline the medical supply chain through our secure centralized digital platform.
                We ensure complete traceability, real-time stock monitoring, and seamless procurement for our partners,
                helping healthcare providers maintain essential inventory with confidence.
              </p>
            </div>
            <div className="about-stats">
              <div className="stat-item">
                <h3>5000+</h3>
                <p>Medical Products</p>
              </div>
              <div className="stat-item">
                <h3>800+</h3>
                <p>Trusted Partners</p>
              </div>
              <div className="stat-item">
                <h3>15+</h3>
                <p>Years Experience</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Home;
