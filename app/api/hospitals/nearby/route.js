import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    try {
      verifyToken(request);
    } catch {
      // Allow access for authenticated and public map lookups
    }

    const { searchParams } = new URL(request.url);
    const lat = parseFloat(searchParams.get('lat') || '12.9716');
    const lng = parseFloat(searchParams.get('lng') || '77.5946');
    const resourceType = searchParams.get('type') || 'general_bed';
    const radius = parseFloat(searchParams.get('radius') || '30');
    const minAvailable = parseInt(searchParams.get('min_available') || '0', 10);

    const validTypes = ['general_bed', 'icu_bed', 'ventilator', 'ambulance'];
    const safeType = validTypes.includes(resourceType) ? resourceType : 'general_bed';

    const [rows] = await pool.query(
      `SELECT h.id, h.name, h.address, h.latitude, h.longitude, h.phone,
              r.id as resource_id, r.resource_type, r.available_count, r.total_count, r.updated_at,
              (6371 * ACOS(
                LEAST(1.0, GREATEST(-1.0,
                  COS(RADIANS(?)) * COS(RADIANS(h.latitude)) *
                  COS(RADIANS(h.longitude) - RADIANS(?)) +
                  SIN(RADIANS(?)) * SIN(RADIANS(h.latitude))
                ))
              )) AS distance_km
       FROM hos_hospitals h
       JOIN hos_resources r ON r.hospital_id = h.id AND r.resource_type = ?
       WHERE r.available_count >= ?
       HAVING distance_km <= ?
       ORDER BY distance_km ASC`,
      [lat, lng, lat, safeType, minAvailable, radius]
    );

    const hospitals = rows.map(h => ({
      ...h,
      latitude: parseFloat(h.latitude),
      longitude: parseFloat(h.longitude),
      distance_km: Math.round(h.distance_km * 10) / 10,
    }));

    return NextResponse.json({
      success: true,
      query: { lat, lng, resourceType: safeType, radius, minAvailable },
      count: hospitals.length,
      hospitals
    });
  } catch (error) {
    console.error('[API Hospitals Nearby] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to query nearby hospitals' }, { status: 500 });
  }
}
