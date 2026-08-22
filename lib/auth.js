import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_healthx_2026_secure_key';

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
}

export function extractToken(request) {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  // Also check cookies as fallback
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const cookies = Object.fromEntries(
      cookieHeader.split('; ').map(c => c.split('='))
    );
    if (cookies.token) {
      return cookies.token;
    }
  }

  return null;
}

export function verifyToken(request) {
  const token = extractToken(request);
  if (!token) {
    throw new Error('Authentication required');
  }

  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    throw new Error('Invalid or expired token');
  }
}

export function requireRole(user, allowedRoles = []) {
  if (!user) {
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const err = new Error('Forbidden: Insufficient privileges');
    err.status = 403;
    throw err;
  }

  return true;
}
