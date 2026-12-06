import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import models from '../../../../models/index.js';
import bcrypt from 'bcryptjs';
import { getSiteSettings, saveSiteSettings } from '../../../../lib/siteSettings.js';

const { User } = models;

export async function GET() {
  try {
    const settings = await getSiteSettings();
    return NextResponse.json(settings);
  } catch (error) {
    console.error('[API Admin Settings] GET Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const currentSettings = await getSiteSettings();

    const updatedSettings = {
      company_name: body.company_name ?? currentSettings.company_name,
      company_address: body.company_address ?? currentSettings.company_address,
      company_phone: body.company_phone ?? currentSettings.company_phone,
      company_email: body.company_email ?? currentSettings.company_email,
      company_gst: body.company_gst ?? currentSettings.company_gst,
      sweden_office: body.sweden_office ?? currentSettings.sweden_office,
      global_offices: body.global_offices ?? currentSettings.global_offices ?? ['VediCana Partner Office, Stockholm, Sweden (Excluding Distribution)'],
      marketed_by: body.marketed_by ?? currentSettings.marketed_by,
      marketing_office_addr: body.marketing_office_addr ?? currentSettings.marketing_office_addr,
      admin_email: body.admin_email ?? currentSettings.admin_email,
      admin_password: body.admin_password ?? currentSettings.admin_password,
      courier_partners: body.courier_partners ?? currentSettings.courier_partners ?? [],
      terms_conditions: body.terms_conditions ?? currentSettings.terms_conditions ?? '',
      invoice_prefix: body.invoice_prefix ?? currentSettings.invoice_prefix ?? 'INV-2026-',
      invoice_start_no: body.invoice_start_no !== undefined ? Number(body.invoice_start_no) : currentSettings.invoice_start_no ?? 1001,
      consultation_prefix: body.consultation_prefix ?? currentSettings.consultation_prefix ?? 'CNS-2026-',
      consultation_start_no: body.consultation_start_no !== undefined ? Number(body.consultation_start_no) : currentSettings.consultation_start_no ?? 1001,
      bank_name: body.bank_name ?? currentSettings.bank_name ?? '',
      bank_account_no: body.bank_account_no ?? currentSettings.bank_account_no ?? '',
      bank_account_name: body.bank_account_name ?? currentSettings.bank_account_name ?? '',
      bank_ifsc: body.bank_ifsc ?? currentSettings.bank_ifsc ?? '',
      bank_branch: body.bank_branch ?? currentSettings.bank_branch ?? '',
      bank_upi_id: body.bank_upi_id ?? currentSettings.bank_upi_id ?? '',
      bank_show_qr: body.bank_show_qr ?? currentSettings.bank_show_qr ?? true,
      bank_qr_type: body.bank_qr_type ?? currentSettings.bank_qr_type ?? 'dynamic',
      bank_static_qr_image: body.bank_static_qr_image ?? currentSettings.bank_static_qr_image ?? '',
      bank_upi_provider: body.bank_upi_provider ?? currentSettings.bank_upi_provider ?? 'all',
      authorized_signature: body.authorized_signature ?? currentSettings.authorized_signature ?? '',
      invoice_footer_line1: body.invoice_footer_line1 ?? currentSettings.invoice_footer_line1 ?? '',
      invoice_footer_line2: body.invoice_footer_line2 ?? currentSettings.invoice_footer_line2 ?? 'This is a computer-generated Tax Invoice and does not require a physical signature.',
      quality_badge: body.quality_badge ?? currentSettings.quality_badge ?? 'Our Guarantee',
      quality_title: body.quality_title ?? currentSettings.quality_title ?? 'HIGH QUALITY',
      quality_description: body.quality_description ?? currentSettings.quality_description ?? '',
      ga_id: body.ga_id ?? currentSettings.ga_id ?? '',
      fb_pixel_id: body.fb_pixel_id ?? currentSettings.fb_pixel_id ?? '',
      loyalty_spin_coins: body.loyalty_spin_coins !== undefined ? Number(body.loyalty_spin_coins) : currentSettings.loyalty_spin_coins ?? 25,
      loyalty_cashback_percent: body.loyalty_cashback_percent !== undefined ? Number(body.loyalty_cashback_percent) : currentSettings.loyalty_cashback_percent ?? 5,
      loyalty_max_redeem_percent: body.loyalty_max_redeem_percent !== undefined ? Number(body.loyalty_max_redeem_percent) : currentSettings.loyalty_max_redeem_percent ?? 15,
      loyalty_min_order_value: body.loyalty_min_order_value !== undefined ? Number(body.loyalty_min_order_value) : currentSettings.loyalty_min_order_value ?? 399
    };

    // Keep legacy sweden_office in sync for root layout
    if (Array.isArray(updatedSettings.global_offices) && updatedSettings.global_offices.length > 0) {
      updatedSettings.sweden_office = updatedSettings.global_offices[0];
    }

    // Save to PostgreSQL (+ local JSON fallback)
    await saveSiteSettings(updatedSettings);
    revalidatePath('/', 'layout');

    // Sync admin password & role to database User record
    if (updatedSettings.admin_email) {
      const email = updatedSettings.admin_email.toLowerCase().trim();
      let dbUser = await User.findOne({ where: { email } });
      const passwordHash = await bcrypt.hash(updatedSettings.admin_password, 10);
      
      if (dbUser) {
        dbUser.password = passwordHash;
        dbUser.role = 'admin';
        await dbUser.save();
      } else {
        await User.create({
          name: 'VediCana Admin',
          email,
          password: passwordHash,
          role: 'admin'
        });
      }
    }

    return NextResponse.json({ success: true, settings: updatedSettings });
  } catch (error) {
    console.error('[API Admin Settings] POST Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
