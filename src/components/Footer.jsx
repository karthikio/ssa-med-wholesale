import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Truck, XCircle, MessageCircle, CreditCard, Send, Phone, Mail, Facebook } from 'lucide-react';
import './Footer.css';

const Footer = () => {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();

    if (!email.trim()) return;

    setIsSubmitting(true);

    try {
      // Check if email already exists
      const newsletterRef = collection(db, 'newsletter');
      const q = query(newsletterRef, where('email', '==', email.toLowerCase().trim()));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        alert('🎉 You are already subscribed to our newsletter!');
        setEmail('');
        setIsSubmitting(false);
        return;
      }

      // Add new subscriber
      await addDoc(collection(db, 'newsletter'), {
        email: email.toLowerCase().trim(),
        subscribedAt: new Date().toISOString(),
        status: 'active'
      });

      alert('🎉 Thank you for subscribing! You will receive our latest updates and exclusive deals.');
      setEmail('');
    } catch (error) {
      console.error('Error subscribing to newsletter:', error);
      alert('Failed to subscribe. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSearchClick = () => {
    navigate('/products');
  };

  return (
    <footer className="site-footer">
      <div className="footer-content">
        <div className="footer-features">
          <div className="feature-item">
            <div className="feature-icon">
              <Truck size={28} strokeWidth={1.5} />
            </div>
            <div className="feature-text">
              <h3>Reliable Logistics</h3>
              <p>Timely delivery to pharmacies across Tamil Nadu</p>
            </div>
          </div>

          <div className="feature-item">
            <div className="feature-icon">
              <XCircle size={28} strokeWidth={1.5} />
            </div>
            <div className="feature-text">
              <h3>Quality Assurance</h3>
              <p>Strict quality control for all medical products</p>
            </div>
          </div>

          <div className="feature-item">
            <div className="feature-icon">
              <MessageCircle size={28} strokeWidth={1.5} />
            </div>
            <div className="feature-text">
              <h3>24/7 Support</h3>
              <p>Dedicated assistance for healthcare partners</p>
            </div>
          </div>

          <div className="feature-item">
            <div className="feature-icon">
              <CreditCard size={28} strokeWidth={1.5} />
            </div>
            <div className="feature-text">
              <h3>Secure payments</h3>
              <p>Safe and encrypted payment processing</p>
            </div>
          </div>
        </div>

        <div className="footer-sections">
          <div className="footer-section">
            <h4>ABOUT US</h4>
            <p>
              SRI SARATHAA AGENCIES is a premier medical wholesale distributor.
              We supply authorized pharmacies, clinics, and hospitals with a wide range of
              medicines, surgical items, and essential healthcare equipment.
            </p>
          </div>

          <div className="footer-section">
            <h4>CONTACT US</h4>
            <ul className="contact-list">
              <li>
                <a href="tel:+61420817303" className="contact-link">
                  <Phone size={18} />
                  <span>9842145674</span>
                </a>
              </li>
              <li>
                <a href="mailto:srisarathaaagencies28@gmail.com" className="contact-link">
                  <Mail size={18} />
                  <span>srisarathaaagencies28@gmail.com</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-section">
            <h4>QUICK LINKS</h4>
            <ul>
              <li>
                <button onClick={handleSearchClick} className="footer-link">
                  Search Products
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/')} className="footer-link">
                  Home
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/products')} className="footer-link">
                  All Products
                </button>
              </li>
            </ul>
          </div>

          <div className="footer-section">
            <h4>NEWSLETTER</h4>
            <p>Subscribe to receive updates on new arrivals and exclusive wholesale offers</p>
            <form className="newsletter-form" onSubmit={handleNewsletterSubmit}>
              <input
                type="email"
                placeholder="Your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isSubmitting}
              />
              <button type="submit" disabled={isSubmitting}>
                <Send size={18} />
                {isSubmitting ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2025 SRI SARATHAA AGENCIES. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
