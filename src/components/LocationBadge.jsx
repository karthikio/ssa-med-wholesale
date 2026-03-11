import { MapPin } from 'lucide-react';
import './LocationBadge.css';

const LocationBadge = ({ location, onChangeLocation }) => {
  if (!location || !location.available) return null;

  return (
    <div className="location-badge-container">
      <div className="location-badge-content">
        <MapPin size={16} />
        <span className="location-text">
          Delivering to {location.postcode || 'your location'} ({location.distance} KM)
        </span>
        <span className="location-separator">•</span>
        <span className="shipping-cost-badge">Shipping: ${location.shipping}</span>
        <button 
          type="button"  
          className="location-change-btn" 
          onClick={onChangeLocation}
        >
          Change
        </button>
      </div>
    </div>
  );
};

export default LocationBadge;
