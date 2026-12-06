import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import fs from 'fs';
import path from 'path';
import models from '../../../../models/index.js';
import { getLogoConfig, saveLogoConfig } from '../../../../lib/siteSettings.js';

const { StoredImage } = models;

export async function POST(req) {
  try {
    const body = await req.json();
    let logoUrl;

    if (body.image) {
      const base64Data = body.image.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');

      const stored = await StoredImage.create({
        filename: `store-logo-${Date.now()}.webp`,
        mimeType: 'image/webp',
        data: buffer,
      });
      logoUrl = `/api/images/${stored.id}`;

      try {
        const targetDir = path.join(process.cwd(), 'public');
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
        fs.writeFileSync(path.join(targetDir, 'logo.webp'), buffer);
      } catch (e) {}
    }

    const saved = await saveLogoConfig({
      url: logoUrl,
      height: body.height,
      deleted: false,
    });

    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, path: saved.url, height: saved.height });
  } catch (error) {
    console.error('[API Admin Logo] Error saving logo config:', error);
    return NextResponse.json({ error: error.message || 'Failed to save logo config' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const config = await getLogoConfig();
    return NextResponse.json({
      exists: config.exists,
      path: config.url,
      height: config.height,
    });
  } catch (error) {
    return NextResponse.json({ exists: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await saveLogoConfig({ deleted: true });
    try {
      const targetPath = path.join(process.cwd(), 'public', 'logo.webp');
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    } catch (e) {}

    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to delete logo assets' }, { status: 500 });
  }
}
