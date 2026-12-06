import { NextResponse } from 'next/server';
import { saveUploadedImage } from '../../../../../lib/imageStorage.js';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    console.log('[Upload API] Compressing image and saving to PostgreSQL...');
    const { url } = await saveUploadedImage(file, { prefix: 'discover', maxWidth: 1200 });
    console.log(`[Upload API] Image saved to PostgreSQL: ${url}`);

    return NextResponse.json({ url });
  } catch (error) {
    console.error('[Upload API] Error processing image upload:', error);
    return NextResponse.json({ error: error.message || 'Image processing failed' }, { status: 500 });
  }
}
