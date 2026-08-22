import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    // Check authentication if needed (or public/any authenticated)
    try {
      verifyToken(request);
    } catch {
      // Optional: if public map view allowed, let pass; or verify token
    }

    const [hospitals] = await pool.query(`
      SELECT id, name, address, latitude, longitude, phone, created_at
      FROM hos_hospitals
      ORDER BY name ASC
    `);

    const [resources] = await pool.query(`
      SELECT id, hospital_id, resource_type, total_count, available_count, updated_at
      FROM hos_resources
    `);

    // Map resources to each hospital
    const hospitalMap = hospitals.map(h => {
      const hospitalResources = resources.filter(r => r.hospital_id === h.id);
      
      const resourceObj = {};
      let totalBeds = 0;
      let availableBeds = 0;
      let totalIcu = 0;
      let availableIcu = 0;

      hospitalResources.forEach(r => {
        resourceObj[r.resource_type] = {
          id: r.id,
          total: r.total_count,
          available: r.available_count,
          updated_at: r.updated_at
        };

        if (r.resource_type === 'general_bed') {
          totalBeds += r.total_count;
          availableBeds += r.available_count;
        } else if (r.resource_type === 'icu_bed') {
          totalIcu += r.total_count;
          availableIcu += r.available_count;
        }
      });

      // Overall bed availability percentage for map marker color
      const overallTotal = totalBeds + totalIcu;
      const overallAvailable = availableBeds + availableIcu;
      const occupancyRate = overallTotal > 0 ? ((overallTotal - overallAvailable) / overallTotal) * 100 : 0;
      const availabilityRate = overallTotal > 0 ? (overallAvailable / overallTotal) * 100 : 0;

      // Status indicator: Green (>30%), Amber (10-30%), Red (<10%)
      let statusColor = 'green';
      if (availabilityRate < 10) {
        statusColor = 'red';
      } else if (availabilityRate <= 30) {
        statusColor = 'amber';
      }

      return {
        ...h,
        latitude: parseFloat(h.latitude),
        longitude: parseFloat(h.longitude),
        resources: resourceObj,
        stats: {
          totalBeds,
          availableBeds,
          totalIcu,
          availableIcu,
          availabilityRate: Math.round(availabilityRate * 10) / 10,
          occupancyRate: Math.round(occupancyRate * 10) / 10,
          statusColor
        }
      };
    });

    return NextResponse.json({ success: true, hospitals: hospitalMap });
  } catch (error) {
    console.error('[API Hospitals GET] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch hospitals' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = verifyToken(request);
    requireRole(user, ['admin']);

    const { name, address, latitude, longitude, phone, resources } = await request.json();

    if (!name || latitude === undefined || longitude === undefined) {
      return NextResponse.json(
        { error: 'Name, latitude, and longitude are required' },
        { status: 400 }
      );
    }

    const [result] = await pool.query(
      `INSERT INTO hos_hospitals (name, address, latitude, longitude, phone) VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), address || '', latitude, longitude, phone || '']
    );

    const hospitalId = result.insertId;

    // Default resources if not provided
    const types = ['general_bed', 'icu_bed', 'ventilator', 'ambulance'];
    for (const type of types) {
      const countData = resources && resources[type] ? resources[type] : { total: 50, available: 20 };
      await pool.query(
        `INSERT INTO hos_resources (hospital_id, resource_type, total_count, available_count) VALUES (?, ?, ?, ?)`,
        [hospitalId, type, countData.total || 0, countData.available || 0]
      );
    }

    return NextResponse.json({
      success: true,
      hospital: { id: hospitalId, name, address, latitude, longitude, phone }
    });
  } catch (error) {
    console.error('[API Hospitals POST] Error:', error);
    const status = error.status || 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}
