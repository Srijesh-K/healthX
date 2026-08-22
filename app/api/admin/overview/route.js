import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = verifyToken(request);
    requireRole(user, ['admin', 'dispatcher']);

    // 1. Hospital counts
    const [hospitalsCount] = await pool.query('SELECT COUNT(*) as total_hospitals FROM hos_hospitals');

    // 2. Resource totals
    const [resourceTotals] = await pool.query(`
      SELECT 
        resource_type,
        SUM(total_count) as total_capacity,
        SUM(available_count) as total_available,
        SUM(total_count - available_count) as total_occupied
      FROM hos_resources
      GROUP BY resource_type
    `);

    // 3. Referral statistics
    const [referralStats] = await pool.query(`
      SELECT 
        status,
        COUNT(*) as count
      FROM hos_referral_requests
      GROUP BY status
    `);

    // 4. Critical / High occupancy hospitals (>85% occupied)
    const [hospitalOccupancy] = await pool.query(`
      SELECT 
        h.id, h.name, h.phone,
        SUM(r.total_count) as total_capacity,
        SUM(r.available_count) as total_available,
        ROUND((SUM(r.total_count - r.available_count) / NULLIF(SUM(r.total_count), 0)) * 100, 1) as occupancy_percentage
      FROM hos_hospitals h
      JOIN hos_resources r ON r.hospital_id = h.id
      GROUP BY h.id, h.name, h.phone
      ORDER BY occupancy_percentage DESC
    `);

    // 5. Recent audit logs
    const [recentLogs] = await pool.query(`
      SELECT 
        l.id, l.created_at, l.previous_available, l.new_available,
        r.resource_type, h.name as hospital_name, u.name as changed_by_name, u.email as changed_by_email
      FROM hos_resource_update_log l
      JOIN hos_resources r ON r.id = l.resource_id
      JOIN hos_hospitals h ON h.id = r.hospital_id
      JOIN hos_users u ON u.id = l.changed_by
      ORDER BY l.created_at DESC
      LIMIT 25
    `);

    // 6. User accounts summary
    const [userCounts] = await pool.query(`
      SELECT role, COUNT(*) as count FROM hos_users GROUP BY role
    `);

    return NextResponse.json({
      success: true,
      data: {
        total_hospitals: hospitalsCount[0].total_hospitals,
        resources: resourceTotals,
        referrals: referralStats,
        hospitalOccupancy,
        recentLogs,
        users: userCounts,
      }
    });
  } catch (error) {
    console.error('[API Admin Overview] Error:', error);
    const status = error.status || 500;
    return NextResponse.json({ error: error.message || 'Failed to fetch overview' }, { status });
  }
}
