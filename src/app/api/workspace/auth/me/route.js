import { NextResponse } from 'next/server';
import { getWorkspaceUser } from '../../../../../lib/workspaceAuth.js';
import { getLogoConfig, getSiteSettings } from '../../../../../lib/siteSettings.js';

export async function GET(request) {
  const user = await getWorkspaceUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [logoConfig, settings] = await Promise.all([
    getLogoConfig().catch(() => ({ exists: false, url: null })),
    getSiteSettings().catch(() => ({ company_name: 'Emyris Everyday' })),
  ]);

  return NextResponse.json({
    user,
    brand: {
      logoUrl: logoConfig.exists ? logoConfig.url : null,
      companyName: settings.company_name || 'Emyris Everyday',
    },
  });
}
