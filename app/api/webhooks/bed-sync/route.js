import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { emitCityFeed } from '@/lib/socket';

export const dynamic = 'force-dynamic';

/**
 * HealthX External EHR / HIS Bed Sync Webhook Endpoint
 * 
 * This endpoint allows external Hospital Information Systems (HIS), Electronic Health
 * Records (EHR / HL7 FHIR), or state health department feeds to push live bed and resource
 * occupancy updates directly into HealthX with zero latency.
 */
export async function POST(request) {
  try {
    const apiKeyHeader = request.headers.get('x-api-key') || request.headers.get('authorization');
    const configuredApiKey = process.env.SYNC_API_KEY || 'healthx_ehr_live_sync_key_2026';

    // Optional API key validation (can be configured in .env)
    if (process.env.SYNC_API_KEY && (!apiKeyHeader || !apiKeyHeader.includes(configuredApiKey))) {
      return NextResponse.json({ error: 'Unauthorized: Invalid API Key' }, { status: 401 });
    }

    const body = await request.json();
    const { hospital_id, hospital_name, resources, resource_type, action, available_count, total_count, delta, source } = body;

    // Resolve hospital by ID or Name
    let targetHospitalId = hospital_id;
    if (!targetHospitalId && hospital_name) {
      const [hospRows] = await pool.query(
        `SELECT id, name FROM hos_hospitals WHERE name LIKE ? LIMIT 1`,
        [`%${hospital_name}%`]
      );
      if (hospRows.length > 0) {
        targetHospitalId = hospRows[0].id;
      }
    }

    if (!targetHospitalId) {
      return NextResponse.json(
        { error: 'Invalid payload: hospital_id or valid hospital_name is required' },
        { status: 400 }
      );
    }

    // Fetch hospital information
    const [hospData] = await pool.query(
      `SELECT id, name FROM hos_hospitals WHERE id = ?`,
      [targetHospitalId]
    );

    if (hospData.length === 0) {
      return NextResponse.json({ error: 'Hospital not found' }, { status: 404 });
    }

    const hospital = hospData[0];
    const updatedResources = [];

    // System sync user ID (fallback to admin user ID 1)
    const [adminUser] = await pool.query(`SELECT id FROM hos_users WHERE role = 'admin' LIMIT 1`);
    const systemUserId = adminUser.length > 0 ? adminUser[0].id : 1;

    // Case 1: Bulk resource array sync
    if (Array.isArray(resources) && resources.length > 0) {
      for (const resItem of resources) {
        const type = resItem.type || resItem.resource_type;
        if (!['general_bed', 'icu_bed', 'ventilator', 'ambulance'].includes(type)) continue;

        // Fetch current resource count
        const [existing] = await pool.query(
          `SELECT id, total_count, available_count FROM hos_resources WHERE hospital_id = ? AND resource_type = ?`,
          [targetHospitalId, type]
        );

        let resId;
        let prevAvail = 0;
        let newAvail = resItem.available !== undefined ? parseInt(resItem.available, 10) : 0;
        let newTotal = resItem.total !== undefined ? parseInt(resItem.total, 10) : 50;

        if (existing.length > 0) {
          resId = existing[0].id;
          prevAvail = existing[0].available_count;
          newTotal = resItem.total !== undefined ? parseInt(resItem.total, 10) : existing[0].total_count;
          newAvail = resItem.available !== undefined ? parseInt(resItem.available, 10) : existing[0].available_count;

          await pool.query(
            `UPDATE hos_resources SET available_count = ?, total_count = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [newAvail, newTotal, resId]
          );
        } else {
          const [ins] = await pool.query(
            `INSERT INTO hos_resources (hospital_id, resource_type, total_count, available_count) VALUES (?, ?, ?, ?)`,
            [targetHospitalId, type, newTotal, newAvail]
          );
          resId = ins.insertId;
        }

        // Log to audit trail
        await pool.query(
          `INSERT INTO hos_resource_update_log (resource_id, changed_by, previous_available, new_available) VALUES (?, ?, ?, ?)`,
          [resId, systemUserId, prevAvail, newAvail]
        );

        const payload = {
          resource_id: resId,
          hospital_id: targetHospitalId,
          hospital_name: hospital.name,
          resource_type: type,
          previous_available: prevAvail,
          new_available: newAvail,
          total_count: newTotal,
          source: source || 'EHR_SYNC',
          updated_at: new Date().toISOString()
        };

        updatedResources.push(payload);
        emitCityFeed('resource:update', payload);
      }
    } 
    // Case 2: Single resource change / action (occupy / release / delta / set)
    else if (resource_type) {
      const [existing] = await pool.query(
        `SELECT id, total_count, available_count FROM hos_resources WHERE hospital_id = ? AND resource_type = ?`,
        [targetHospitalId, resource_type]
      );

      if (existing.length === 0) {
        return NextResponse.json({ error: `Resource ${resource_type} not configured for this hospital` }, { status: 404 });
      }

      const resRow = existing[0];
      const prevAvail = resRow.available_count;
      let newAvail = prevAvail;
      let newTotal = total_count !== undefined ? parseInt(total_count, 10) : resRow.total_count;

      if (action === 'occupy' || action === 'admit') {
        const step = delta ? parseInt(delta, 10) : 1;
        newAvail = Math.max(0, prevAvail - step);
      } else if (action === 'release' || action === 'discharge') {
        const step = delta ? parseInt(delta, 10) : 1;
        newAvail = Math.min(newTotal, prevAvail + step);
      } else if (available_count !== undefined) {
        newAvail = parseInt(available_count, 10);
      }

      await pool.query(
        `UPDATE hos_resources SET available_count = ?, total_count = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [newAvail, newTotal, resRow.id]
      );

      await pool.query(
        `INSERT INTO hos_resource_update_log (resource_id, changed_by, previous_available, new_available) VALUES (?, ?, ?, ?)`,
        [resRow.id, systemUserId, prevAvail, newAvail]
      );

      const payload = {
        resource_id: resRow.id,
        hospital_id: targetHospitalId,
        hospital_name: hospital.name,
        resource_type,
        previous_available: prevAvail,
        new_available: newAvail,
        total_count: newTotal,
        source: source || 'FHIR_WEBHOOK',
        updated_at: new Date().toISOString()
      };

      updatedResources.push(payload);
      emitCityFeed('resource:update', payload);
    } else {
      return NextResponse.json(
        { error: 'Provide either `resources` array or `resource_type`' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      hospital: hospital.name,
      updated_count: updatedResources.length,
      resources: updatedResources,
      source: source || 'EHR_AUTOMATED_SYNC'
    });

  } catch (error) {
    console.error('[API Webhook Bed Sync] Error:', error);
    return NextResponse.json({ error: error.message || 'Internal error' }, { status: 500 });
  }
}
