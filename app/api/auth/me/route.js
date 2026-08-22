import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const payload = verifyToken(request);
    const [rows] = await pool.query(
      `SELECT u.id, u.hospital_id, u.name, u.email, u.role, h.name as hospital_name
       FROM hos_users u
       LEFT JOIN hos_hospitals h ON h.id = u.hospital_id
       WHERE u.id = ?`,
      [payload.id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const user = rows[0];
    return NextResponse.json({ success: true, user });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Unauthorized' }, { status: 401 });
  }
}
