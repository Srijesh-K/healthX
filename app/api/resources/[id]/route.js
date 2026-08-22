import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, requireRole } from '@/lib/auth';
import { emitCityFeed } from '@/lib/socket';

export async function PATCH(request, { params }) {
  try {
    const user = verifyToken(request);
    requireRole(user, ['hospital_staff', 'admin']);

    const { id } = params;
    const body = await request.json();
    const { available_count, total_count } = body;

    // Fetch existing resource to verify ownership
    const [resources] = await pool.query(
      `SELECT r.id, r.hospital_id, r.resource_type, r.total_count, r.available_count, h.name as hospital_name
       FROM hos_resources r
       JOIN hos_hospitals h ON h.id = r.hospital_id
       WHERE r.id = ?`,
      [id]
    );

    if (resources.length === 0) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    const currentResource = resources[0];

    // Check ownership: hospital_staff can only edit their own hospital's resources
    if (user.role === 'hospital_staff' && user.hospital_id !== currentResource.hospital_id) {
      return NextResponse.json(
        { error: 'Forbidden: You can only manage resources for your assigned hospital' },
        { status: 403 }
      );
    }

    const newTotal = total_count !== undefined ? parseInt(total_count, 10) : currentResource.total_count;
    const newAvailable = available_count !== undefined ? parseInt(available_count, 10) : currentResource.available_count;

    if (newAvailable < 0 || (newTotal !== undefined && newAvailable > newTotal)) {
      return NextResponse.json(
        { error: 'Available count cannot be negative or exceed total capacity' },
        { status: 400 }
      );
    }

    const prevAvailable = currentResource.available_count;

    // Update resources table
    await pool.query(
      `UPDATE hos_resources 
       SET available_count = ?, total_count = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newAvailable, newTotal, id]
    );

    // Insert into resource_update_log for demonstrable audit trail
    const [logResult] = await pool.query(
      `INSERT INTO hos_resource_update_log (resource_id, changed_by, previous_available, new_available)
       VALUES (?, ?, ?, ?)`,
      [id, user.id, prevAvailable, newAvailable]
    );

    const updatePayload = {
      resource_id: parseInt(id, 10),
      hospital_id: currentResource.hospital_id,
      hospital_name: currentResource.hospital_name,
      resource_type: currentResource.resource_type,
      previous_available: prevAvailable,
      new_available: newAvailable,
      total_count: newTotal,
      updated_at: new Date().toISOString(),
      changed_by_name: user.name,
      log_id: logResult.insertId
    };

    // Emit live event to city_feed room
    emitCityFeed('resource:update', updatePayload);

    return NextResponse.json({
      success: true,
      message: 'Resource updated successfully',
      resource: updatePayload
    });
  } catch (error) {
    console.error('[API Resource PATCH] Error:', error);
    const status = error.status || 500;
    return NextResponse.json({ error: error.message || 'Failed to update resource' }, { status });
  }
}
