import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, requireRole } from '@/lib/auth';
import { emitToHospital, emitToDispatcher, emitCityFeed } from '@/lib/socket';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = verifyToken(request);
    const { searchParams } = new URL(request.url);
    const incomingOnly = searchParams.get('incoming') === '1';
    const mineOnly = searchParams.get('mine') === '1';

    let query = `
      SELECT r.*, 
             h.name as target_hospital_name, h.phone as target_hospital_phone,
             u.name as requester_name, u.email as requester_email,
             TIMESTAMPDIFF(SECOND, NOW(), r.expires_at) as seconds_remaining
      FROM hos_referral_requests r
      JOIN hos_hospitals h ON h.id = r.target_hospital_id
      JOIN hos_users u ON u.id = r.requested_by
    `;
    const params = [];

    if (incomingOnly || (user.role === 'hospital_staff' && !mineOnly)) {
      if (!user.hospital_id) {
        return NextResponse.json({ error: 'No hospital assigned to user' }, { status: 400 });
      }
      query += ` WHERE r.target_hospital_id = ? ORDER BY r.created_at DESC`;
      params.push(user.hospital_id);
    } else if (mineOnly || user.role === 'dispatcher') {
      if (user.role !== 'admin') {
        query += ` WHERE r.requested_by = ? ORDER BY r.created_at DESC`;
        params.push(user.id);
      } else {
        query += ` ORDER BY r.created_at DESC`;
      }
    } else {
      query += ` ORDER BY r.created_at DESC LIMIT 100`;
    }

    const [referrals] = await pool.query(query, params);

    // Fetch history for these referrals
    const referralIds = referrals.map(r => r.id);
    let histories = [];
    if (referralIds.length > 0) {
      const placeholders = referralIds.map(() => '?').join(',');
      const [histRows] = await pool.query(
        `SELECT rh.*, h.name as hospital_name
         FROM hos_referral_history rh
         JOIN hos_hospitals h ON h.id = rh.hospital_id
         WHERE rh.referral_id IN (${placeholders})
         ORDER BY rh.created_at ASC`,
        referralIds
      );
      histories = histRows;
    }

    const mapped = referrals.map(r => ({
      ...r,
      history: histories.filter(h => h.referral_id === r.id)
    }));

    return NextResponse.json({ success: true, referrals: mapped });
  } catch (error) {
    console.error('[API Referrals GET] Error:', error);
    const status = error.status || 500;
    return NextResponse.json({ error: error.message || 'Failed to fetch referrals' }, { status });
  }
}

export async function POST(request) {
  try {
    const user = verifyToken(request);
    requireRole(user, ['dispatcher', 'admin', 'hospital_staff']);

    const body = await request.json();
    const {
      target_hospital_id,
      resource_type,
      patient_note,
      criticality = 'medium',
      origin_lat = 12.9716,
      origin_lng = 77.5946,
      expiry_minutes = 2 // 2 minutes default window for rapid response & demo
    } = body;

    if (!target_hospital_id || !resource_type) {
      return NextResponse.json(
        { error: 'Target hospital and resource type are required' },
        { status: 400 }
      );
    }

    // Verify hospital exists
    const [hospitals] = await pool.query('SELECT name FROM hos_hospitals WHERE id = ?', [target_hospital_id]);
    if (hospitals.length === 0) {
      return NextResponse.json({ error: 'Target hospital does not exist' }, { status: 404 });
    }
    const targetHospital = hospitals[0];

    const [result] = await pool.query(
      `INSERT INTO hos_referral_requests 
        (requested_by, patient_note, resource_type, criticality, origin_lat, origin_lng, target_hospital_id, status, escalation_level, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 0, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [
        user.id,
        patient_note || 'Urgent transfer request',
        resource_type,
        criticality,
        origin_lat,
        origin_lng,
        target_hospital_id,
        expiry_minutes
      ]
    );

    const referralId = result.insertId;

    const payload = {
      id: referralId,
      requested_by: user.id,
      requester_name: user.name,
      requester_email: user.email,
      target_hospital_id,
      target_hospital_name: targetHospital.name,
      resource_type,
      criticality,
      patient_note: patient_note || 'Urgent transfer request',
      origin_lat,
      origin_lng,
      status: 'pending',
      escalation_level: 0,
      expires_at: new Date(Date.now() + expiry_minutes * 60000).toISOString(),
      created_at: new Date().toISOString()
    };

    // Emit live event to target hospital's private room
    emitToHospital(target_hospital_id, 'referral:new', payload);

    // Emit to dispatcher's room
    emitToDispatcher(user.id, 'referral:status', payload);

    // Broadcast activity to city feed
    emitCityFeed('referral:activity', {
      type: 'created',
      referral: payload
    });

    return NextResponse.json({
      success: true,
      message: 'Referral dispatched successfully',
      referral: payload
    });
  } catch (error) {
    console.error('[API Referrals POST] Error:', error);
    const status = error.status || 500;
    return NextResponse.json({ error: error.message || 'Failed to dispatch referral' }, { status });
  }
}
