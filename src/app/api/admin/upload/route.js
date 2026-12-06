import { NextResponse } from 'next/server';
import { saveUploadedImage } from '../../../../lib/imageStorage.js';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const folder = formData.get('folder') || 'general';

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const maxWidth = folder === 'certifications' ? 200 : 1600;

    console.log(`[Admin Upload API] Compressing image for folder "${folder}" and saving to PostgreSQL...`);
    const { url } = await saveUploadedImage(file, { prefix: folder, maxWidth });
    console.log(`[Admin Upload API] Image saved to PostgreSQL: ${url}`);

    return NextResponse.json({ url });
  } catch (error) {
    console.error('[Admin Upload API] Error processing image upload:', error);
    return NextResponse.json({ error: error.message || 'Image processing failed' }, { status: 500 });
  }
}
