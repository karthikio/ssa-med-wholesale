import { useState } from 'react';
import { MapPin, Loader, X, AlertCircle, CheckCircle } from 'lucide-react';
import { getCoordinatesFromPostcode } from '../utils/geocoding';
import { getUserLocation } from '../utils/geolocation';
import { calculateDistance, calculateShippingCost, isWithinDeliveryRange, STORE_LOCATION } from '../utils/distance';
import './LocationModal.css';

const LocationModal = ({ isOpen, onClose, onLocationConfirmed }) => {
  const [postcode, setPostcode] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null); // { available, distance, shipping, message }
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handlePostcodeCheck = async () => {
    if (!postcode.trim()) {
      setError('Please enter your postcode');
      return;
    }

    if (!/^[1-9][0-9]{5}$/.test(postcode.trim())) {
      setError('Postcode must be a 6-digit Indian PIN code');
      return;
    }

    setChecking(true);
    setError('');
    setResult(null);

    try {
      const coords = await getCoordinatesFromPostcode(postcode.trim());
      
      if (!coords) {
        setError('Postcode not found. Please check and try again.');
        setChecking(false);
        return;
      }

      const distance = calculateDistance(
        STORE_LOCATION.lat,
        STORE_LOCATION.lng,
        coords.lat,
        coords.lng
      );

      const available = isWithinDeliveryRange(distance);
      const shipping = calculateShippingCost(distance);

      const resultData = {
        available,
        distance,
        shipping,
        postcode: postcode.trim(),
        coordinates: coords,
        message: available
          ? `Great! We deliver to your area (${distance} KM away)`
          : `Sorry, we don't deliver to your area (${distance} KM away). We only deliver within 100 KM of Madurai.`
      };

      setResult(resultData);

      if (available) {
        // Auto-confirm after 1 second if available
        setTimeout(() => {
          onLocationConfirmed(resultData);
        }, 1000);
      }
    } catch (err) {
      setError(err.message || 'Failed to check postcode. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const handleUseMyLocation = async () => {
    setChecking(true);
    setError('');
    setResult(null);

    try {
      const coords = await getUserLocation();

      const distance = calculateDistance(
        STORE_LOCATION.lat,
        STORE_LOCATION.lng,
        coords.lat,
        coords.lng
      );

      const available = isWithinDeliveryRange(distance);
      const shipping = calculateShippingCost(distance);

      const resultData = {
        available,
        distance,
        shipping,
        postcode: null, // Will be fetched later if needed
        coordinates: coords,
        message: available
          ? `Great! We deliver to your area (${distance} KM away)`
          : `Sorry, we don't deliver to your area (${distance} KM away). We only deliver within 100 KM of Madurai.`
      };

      setResult(resultData);

      if (available) {
        setTimeout(() => {
          onLocationConfirmed(resultData);
        }, 1000);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !checking) {
      handlePostcodeCheck();
    }
  };

  return (
    <div className="location-modal-overlay" onClick={onClose}>
      <div className="location-modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="location-modal-close" onClick={onClose}>
          <X size={24} />
        </button>

        <div className="location-modal-header">
          <MapPin size={32} />
          <h2>Check Delivery Availability</h2>
          <p>Enter your postcode to see if we deliver to your area</p>
        </div>

        <div className="location-modal-body">
          <div className="postcode-input-section">
            <label>Enter your postcode</label>
            <div className="postcode-input-wrapper">
              <input
                type="text"
                placeholder="e.g., 600001"
                value={postcode}
                onChange={(e) => {
                  setPostcode(e.target.value);
                  setError('');
                  setResult(null);
                }}
                onKeyPress={handleKeyPress}
                maxLength="6"
                disabled={checking}
                autoFocus
              />
              <button
                onClick={handlePostcodeCheck}
                disabled={checking || !postcode.trim()}
                className="btn-check-postcode"
              >
                {checking ? <Loader size={18} className="spinner" /> : 'Check'}
              </button>
            </div>
          </div>

          <div className="location-divider">
            <span>OR</span>
          </div>

          <button
            onClick={handleUseMyLocation}
            disabled={checking}
            className="btn-use-location"
          >
            <MapPin size={20} />
            {checking ? 'Getting location...' : 'Use My Current Location'}
          </button>

          {error && (
            <div className="location-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className={`location-result ${result.available ? 'available' : 'unavailable'}`}>
              {result.available ? (
                <>
                  <CheckCircle size={24} />
                  <div className="result-content">
                    <h3>Delivery Available!</h3>
                    <p>{result.message}</p>
                    <p className="shipping-cost">Shipping: ${result.shipping}</p>
                  </div>
                </>
              ) : (
                <>
                  <AlertCircle size={24} />
                  <div className="result-content">
                    <h3>Not Available</h3>
                    <p>{result.message}</p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="location-modal-footer">
          <p className="delivery-info">
            <MapPin size={16} />
            We deliver within 100 KM of Madurai
          </p>
        </div>
      </div>
    </div>
  );
};

export default LocationModal;
