import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import models from '../../../../../models/index.js';
import { checkRateLimit } from '../../../../../lib/rateLimit.js';
import { verifyRecaptcha } from '../../../../../lib/recaptcha.js';
import { ensureWorkspaceRoles } from '../../../../../lib/workspaceAuth.js';

const { User, TeamMember } = models;

export async function POST(request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
    if (!checkRateLimit(ip, 5, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many registration attempts. Please try again later.' }, { status: 429 });
    }

    const {
      name,
      email,
      password,
      phone = '',
      designation = '',
      location = '',
      category = 'Colleagues',
      recaptchaToken,
    } = await request.json();

    if (!recaptchaToken) {
      return NextResponse.json({ error: 'Security token missing. Please try again.' }, { status: 403 });
    }
    const isValidCaptcha = await verifyRecaptcha(recaptchaToken);
    if (!isValidCaptcha) {
      return NextResponse.json({ error: 'Security check failed. You appear to be a bot.' }, { status: 403 });
    }

    if (!name?.trim() || !email?.trim() || !password) {
      return NextResponse.json({ error: 'Name, Email, and Password are required.' }, { status: 400 });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Gibberish name check
    const hasGibberishName = cleanName.split(/\s+/).some((word) => {
      if (word.length > 25) return true;
      const internalCaseSwitches = (word.slice(1).match(/[A-Z]/g) || []).length;
      return word.length >= 10 && internalCaseSwitches >= 3;
    });
    if (hasGibberishName) {
      return NextResponse.json({ error: 'Please enter a valid full name.' }, { status: 400 });
    }

    const existingUser = await User.findOne({ where: { email: cleanEmail } });
    if (existingUser) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    await ensureWorkspaceRoles();
    await TeamMember.sync();
    const existingMember = await TeamMember.findOne({ where: { email: cleanEmail } });
    const isPreApproved = Boolean(existingMember);

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      phone: phone.trim() || null,
      role: isPreApproved ? 'team_member' : 'team_pending',
      address: JSON.stringify({ designation, location, category }),
    });

    if (!existingMember) {
      await TeamMember.create({
        name: cleanName,
        email: cleanEmail,
        phone: phone.trim(),
        designation: designation.trim(),
        location: location.trim(),
        category: category.trim() || 'Colleagues',
      });
    }

    return NextResponse.json(
      {
        approved: isPreApproved,
        message: isPreApproved
          ? 'Your team account is active! You can sign in now.'
          : 'Registration submitted! An Admin will approve your access in Team Members.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[API Workspace Register] Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
