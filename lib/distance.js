/**
 * Calculate Haversine distance in KM between two coordinates in JavaScript
 */
export function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100; // round to 2 decimals
}

/**
 * SQL Expression for Haversine Distance in Kilometers
 * Parameters needed in order: [userLat, userLng, userLat]
 */
export const HAVERSINE_SQL = `
  (6371 * ACOS(
    LEAST(1.0, GREATEST(-1.0,
      COS(RADIANS(?)) * COS(RADIANS(h.latitude)) *
      COS(RADIANS(h.longitude) - RADIANS(?)) +
      SIN(RADIANS(?)) * SIN(RADIANS(h.latitude))
    ))
  ))
`;
