import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/auth';

export async function POST(request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.hospital_id, u.name, u.email, u.password_hash, u.role, h.name as hospital_name
       FROM hos_users u
       LEFT JOIN hos_hospitals h ON h.id = u.hospital_id
       WHERE u.email = ?`,
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const tokenPayload = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      hospital_id: user.hospital_id,
      hospital_name: user.hospital_name,
    };

    const token = signToken(tokenPayload);

    const response = NextResponse.json({
      success: true,
      token,
      user: tokenPayload,
    });

    // Also set HTTP-only cookie for convenience
    response.cookies.set({
      name: 'token',
      value: token,
      httpOnly: false, // allowing client scripts to read if needed
      path: '/',
      maxAge: 60 * 60 * 8, // 8 hours
    });

    return response;
  } catch (error) {
    console.error('[API Login] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error during login' },
      { status: 500 }
    );
  }
}
