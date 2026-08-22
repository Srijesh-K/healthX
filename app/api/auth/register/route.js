import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcryptjs';
import { verifyToken, requireRole } from '@/lib/auth';

export async function POST(request) {
  try {
    const [userCountRows] = await pool.query('SELECT COUNT(*) as count FROM hos_users');
    const isFirstUser = userCountRows[0].count === 0;

    if (!isFirstUser) {
      const user = verifyToken(request);
      requireRole(user, ['admin']);
    }

    const { name, email, password, role, hospital_id } = await request.json();

    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: 'Name, email, password, and role are required' },
        { status: 400 }
      );
    }

    const validRoles = ['hospital_staff', 'dispatcher', 'admin'];
    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { error: `Invalid role. Must be one of: ${validRoles.join(', ')}` },
        { status: 400 }
      );
    }

    if (role === 'hospital_staff' && !hospital_id) {
      return NextResponse.json(
        { error: 'Hospital ID is required for hospital_staff role' },
        { status: 400 }
      );
    }

    // Check duplicate email
    const [existing] = await pool.query(
      'SELECT id FROM hos_users WHERE email = ?',
      [email.trim().toLowerCase()]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      `INSERT INTO hos_users (name, email, password_hash, role, hospital_id)
       VALUES (?, ?, ?, ?, ?)`,
      [
        name.trim(),
        email.trim().toLowerCase(),
        passwordHash,
        role,
        role === 'hospital_staff' ? hospital_id : null,
      ]
    );

    return NextResponse.json({
      success: true,
      user: {
        id: result.insertId,
        name,
        email,
        role,
        hospital_id: role === 'hospital_staff' ? hospital_id : null,
      },
    });
  } catch (error) {
    console.error('[API Register] Error:', error);
    const status = error.status || 500;
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status }
    );
  }
}
