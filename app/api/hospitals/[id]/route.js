import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    try {
      verifyToken(request);
    } catch {
      // Allow read for public dashboard or authenticated
    }

    const { id } = params;

    const [hospitals] = await pool.query(
      `SELECT id, name, address, latitude, longitude, phone, created_at
       FROM hos_hospitals WHERE id = ?`,
      [id]
    );

    if (hospitals.length === 0) {
      return NextResponse.json({ error: 'Hospital not found' }, { status: 404 });
    }

    const hospital = hospitals[0];

    const [resources] = await pool.query(
      `SELECT id, hospital_id, resource_type, total_count, available_count, updated_at
       FROM hos_resources WHERE hospital_id = ?`,
      [id]
    );

    const [recentLogs] = await pool.query(
      `SELECT l.id, l.resource_id, r.resource_type, l.previous_available, l.new_available, l.created_at, u.name as changed_by_name
       FROM hos_resource_update_log l
       JOIN hos_resources r ON r.id = l.resource_id
       JOIN hos_users u ON u.id = l.changed_by
       WHERE r.hospital_id = ?
       ORDER BY l.created_at DESC
       LIMIT 20`,
      [id]
    );

    return NextResponse.json({
      success: true,
      hospital: {
        ...hospital,
        latitude: parseFloat(hospital.latitude),
        longitude: parseFloat(hospital.longitude),
        resources,
        recentLogs
      }
    });
  } catch (error) {
    console.error('[API Hospital by ID] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch hospital' }, { status: 500 });
  }
}
