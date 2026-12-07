import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import models from '../../../../../models/index.js';
import { checkRateLimit } from '../../../../../lib/rateLimit.js';
import { verifyRecaptcha } from '../../../../../lib/recaptcha.js';
import { getSiteSettings } from '../../../../../lib/siteSettings.js';

const { User } = models;

export async function POST(request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
    if (!checkRateLimit(ip, 10, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many login attempts. Please try again later.' }, { status: 429 });
    }

    const { email, password, recaptchaToken } = await request.json();

    if (recaptchaToken) {
      const isValidCaptcha = await verifyRecaptcha(recaptchaToken);
      if (!isValidCaptcha) {
        return NextResponse.json({ error: 'Security check failed. Please try again.' }, { status: 403 });
      }
    }

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Sync admin credentials from settings if matching
    try {
      const settingsConfig = await getSiteSettings();
      const adminEmail = (settingsConfig.admin_email || process.env.ADMIN_ID || 'admin@vedicana.com').toLowerCase().trim();
      const adminPassword = settingsConfig.admin_password || process.env.ADMIN_PASSWORD || 'VedicanaOrganics@1306';
      if (cleanEmail === adminEmail && password === adminPassword) {
        let dbAdmin = await User.findOne({ where: { email: cleanEmail } });
        const passwordHash = await bcrypt.hash(adminPassword, 10);
        if (!dbAdmin) {
          await User.create({ name: settingsConfig.company_name || 'Admin', email: cleanEmail, password: passwordHash, role: 'admin' });
        } else {
          dbAdmin.role = 'admin';
          dbAdmin.password = passwordHash;
          await dbAdmin.save();
        }
      }
    } catch (e) {}

    const user = await User.findOne({ where: { email: cleanEmail } });
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.role === 'team_pending') {
      return NextResponse.json(
        { error: 'Your team account is pending Admin approval. Please contact your Admin.' },
        { status: 403 }
      );
    }

    if (user.role !== 'admin' && user.role !== 'team_member') {
      return NextResponse.json(
        { error: 'This portal is restricted to Admin and approved Team Members.' },
        { status: 403 }
      );
    }

    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback_secret_key_vedicana_auth_xyz123');
    const token = await new SignJWT({ id: user.id, email: user.email, role: user.role })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(secret);

    const response = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
    response.cookies.set({
      name: 'vedicana_session',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('[API Workspace Login] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
