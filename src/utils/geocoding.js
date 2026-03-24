/**
 * Validate Indian postcode format
 * @param {string} postcode - Postcode to validate
 * @returns {boolean} True if valid
 */
export const validateIndianPostcode = (postcode) => {
  const cleaned = postcode.replace(/\s/g, '');
  return /^[1-9][0-9]{5}$/.test(cleaned);
};

/**
 * Convert Indian postcode to coordinates using OpenStreetMap Nominatim API
 * @param {string} postcode - 4-digit Indian postcode
 * @returns {Promise<{lat: number, lng: number}|null>} Coordinates or null if not found
 */
export const getCoordinatesFromPostcode = async (postcode) => {
  if (!validateIndianPostcode(postcode)) {
    throw new Error('Invalid postcode format. Must be a 6-digit Indian PIN code.');
  }

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?` +
      `postalcode=${postcode}&` +
      `country=India&` +
      `format=json&` +
      `limit=1`,
      {
        headers: {
          'User-Agent': 'SSA/1.0' // Required by Nominatim
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to fetch coordinates from geocoding service');
    }

    const data = await response.json();

    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon)
      };
    }

    return null; // Postcode not found
  } catch (error) {
    console.error('Geocoding error:', error);
    throw new Error('Unable to verify postcode. Please check and try again.');
  }
};

/**
 * Get display name for location from coordinates (reverse geocoding)
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {Promise<string>} Location name
 */
export const getLocationName = async (lat, lng) => {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?` +
      `lat=${lat}&` +
      `lon=${lng}&` +
      `format=json`,
      {
        headers: {
          'User-Agent': 'SSA/1.0'
        }
      }
    );

    if (!response.ok) return 'Unknown location';

    const data = await response.json();

    if (data && data.address) {
      const { suburb, city, town, postcode } = data.address;
      const location = suburb || city || town || 'Unknown';
      return postcode ? `${location}, ${postcode}` : location;
    }

    return 'Unknown location';
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return 'Unknown location';
  }
};
