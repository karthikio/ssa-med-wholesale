/**
 * Get user's current location from browser Geolocation API
 * @returns {Promise<{lat: number, lng: number}>} User's coordinates
 */
export const getUserLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
      },
      (error) => {
        let errorMessage;
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied. Please enter your postcode instead.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable. Please enter your postcode instead.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out. Please enter your postcode instead.';
            break;
          default:
            errorMessage = 'Unable to get your location. Please enter your postcode instead.';
        }
        
        reject(new Error(errorMessage));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000, // 10 seconds
        maximumAge: 300000 // 5 minutes cache
      }
    );
  });
};

/**
 * Check if browser supports geolocation
 * @returns {boolean} True if supported
 */
export const isGeolocationSupported = () => {
  return 'geolocation' in navigator;
};
