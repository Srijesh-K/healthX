import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, requireRole } from '@/lib/auth';
import { emitToDispatcher, emitCityFeed } from '@/lib/socket';

export async function PATCH(request, { params }) {
  try {
    const user = verifyToken(request);
    requireRole(user, ['hospital_staff', 'admin']);

    const { id } = params;
    const { action, note } = await request.json();

    if (!['accepted', 'rejected'].includes(action)) {
      return NextResponse.json(
        { error: 'Action must be either "accepted" or "rejected"' },
        { status: 400 }
      );
    }

    // Fetch referral request
    const [rows] = await pool.query(
      `SELECT r.*, h.name as hospital_name 
       FROM hos_referral_requests r
       JOIN hos_hospitals h ON h.id = r.target_hospital_id
       WHERE r.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Referral request not found' }, { status: 404 });
    }

    const referral = rows[0];

    // Verify staff belongs to target hospital
    if (user.role === 'hospital_staff' && user.hospital_id !== referral.target_hospital_id) {
      return NextResponse.json(
        { error: 'Forbidden: You can only respond to referrals directed to your hospital' },
        { status: 403 }
      );
    }

    if (referral.status !== 'pending') {
      return NextResponse.json(
        { error: `Referral is already in '${referral.status}' state and cannot be modified` },
        { status: 400 }
      );
    }

    // Update status in hos_referral_requests
    await pool.query(
      `UPDATE hos_referral_requests 
       SET status = ?, resolved_at = NOW(), patient_note = CONCAT(patient_note, ?)
       WHERE id = ?`,
      [action, note ? ` | Response Note: ${note}` : '', id]
    );

    // Record into hos_referral_history
    await pool.query(
      `INSERT INTO hos_referral_history (referral_id, hospital_id, status)
       VALUES (?, ?, ?)`,
      [id, referral.target_hospital_id, action]
    );

    let updatedResourceInfo = null;

    // If accepted, decrement available count by 1 (if > 0) to guarantee atomic allocation
    if (action === 'accepted') {
      const [resRows] = await pool.query(
        `SELECT id, available_count, total_count 
         FROM hos_resources 
         WHERE hospital_id = ? AND resource_type = ?`,
        [referral.target_hospital_id, referral.resource_type]
      );

      if (resRows.length > 0) {
        const resObj = resRows[0];
        const newAvailable = Math.max(0, resObj.available_count - 1);

        await pool.query(
          `UPDATE hos_resources SET available_count = ?, updated_at = NOW() WHERE id = ?`,
          [newAvailable, resObj.id]
        );

        await pool.query(
          `INSERT INTO hos_resource_update_log (resource_id, changed_by, previous_available, new_available)
           VALUES (?, ?, ?, ?)`,
          [resObj.id, user.id, resObj.available_count, newAvailable]
        );

        updatedResourceInfo = {
          resource_id: resObj.id,
          hospital_id: referral.target_hospital_id,
          hospital_name: referral.hospital_name,
          resource_type: referral.resource_type,
          previous_available: resObj.available_count,
          new_available: newAvailable,
          total_count: resObj.total_count,
          updated_at: new Date().toISOString()
        };

        // Broadcast live resource change
        emitCityFeed('resource:update', updatedResourceInfo);
      }
    }

    const responsePayload = {
      id: parseInt(id, 10),
      status: action,
      hospital_id: referral.target_hospital_id,
      hospital_name: referral.hospital_name,
      responded_by_name: user.name,
      resource_type: referral.resource_type,
      resolved_at: new Date().toISOString(),
      note: note || null
    };

    // Notify dispatcher directly
    emitToDispatcher(referral.requested_by, 'referral:status', responsePayload);

    // Broadcast event to city feed
    emitCityFeed('referral:activity', {
      type: 'responded',
      referral: responsePayload
    });

    return NextResponse.json({
      success: true,
      message: `Referral ${action} successfully`,
      referral: responsePayload,
      resourceUpdate: updatedResourceInfo
    });
  } catch (error) {
    console.error('[API Referral Respond] Error:', error);
    const status = error.status || 500;
    return NextResponse.json({ error: error.message || 'Failed to respond to referral' }, { status });
  }
}
