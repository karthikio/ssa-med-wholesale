// Store location coordinates
export const STORE_LOCATION = {
  lat: -37.8745144,
  lng: 144.7392084,
  name: 'SRI SARATHAA AGENCIES'
};

// Maximum delivery radius in kilometers
export const MAX_DELIVERY_DISTANCE = 100;

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lng1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lng2 - Longitude of point 2
 * @returns {number} Distance in kilometers
 */
export const calculateDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371; // Earth's radius in kilometers

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10; // Round to 1 decimal place
};

/**
 * Convert degrees to radians
 */
const toRadians = (degrees) => {
  return degrees * (Math.PI / 180);
};

/**
 * Calculate shipping cost based on distance
 * @param {number} distanceKM - Distance in kilometers
 * @returns {number|null} Shipping cost in AUD, or null if beyond delivery range
 */
export const calculateShippingCost = (distanceKM) => {
  if (distanceKM <= 10) return 15;
  if (distanceKM <= 25) return 25;
  if (distanceKM <= 100) return 35;
  return null; // Beyond delivery range
};

/**
 * Check if location is within delivery range
 * @param {number} distanceKM - Distance in kilometers
 * @returns {boolean} True if deliverable
 */
export const isWithinDeliveryRange = (distanceKM) => {
  return distanceKM <= MAX_DELIVERY_DISTANCE;
};

/**
 * Get shipping tier description
 * @param {number} distanceKM - Distance in kilometers
 * @returns {string} Tier description
 */
export const getShippingTier = (distanceKM) => {
  if (distanceKM <= 10) return 'Local (0-10 KM)';
  if (distanceKM <= 25) return 'Metro (11-25 KM)';
  if (distanceKM <= 100) return 'Regional (26-100 KM)';
  return 'Out of Range';
};
