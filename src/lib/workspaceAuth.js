import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import models from '../models/index.js';

const { User } = models;

export async function getWorkspaceUser(request) {
  try {
    let token = request?.cookies?.get('vedicana_session')?.value;
    if (!token) {
      const cookieStore = await cookies();
      token = cookieStore.get('vedicana_session')?.value;
    }
    if (!token) return null;

    const secret = new TextEncoder().encode(
      process.env.JWT_SECRET || 'fallback_secret_key_vedicana_auth_xyz123'
    );
    const { payload } = await jwtVerify(token, secret);
    if (payload.role !== 'admin' && payload.role !== 'team_member') {
      return null;
    }

    const dbUser = await User.findByPk(payload.id, {
      attributes: ['id', 'name', 'email', 'role'],
    });

    if (!dbUser) {
      return {
        id: payload.id,
        email: payload.email,
        role: payload.role,
        name: payload.role === 'admin' ? 'Admin' : payload.email,
      };
    }

    return dbUser.get({ plain: true });
  } catch (err) {
    return null;
  }
}
