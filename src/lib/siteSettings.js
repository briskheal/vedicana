import fs from 'fs';
import path from 'path';
import SiteSetting from '../models/SiteSetting.js';

const settingsConfigPath = path.join(process.cwd(), 'public', 'settings_config.json');
const logoConfigPath = path.join(process.cwd(), 'public', 'logo_config.json');
const publicLogoPath = path.join(process.cwd(), 'public', 'logo.webp');

let tableSynced = false;
async function ensureTable() {
  if (!tableSynced) {
    await SiteSetting.sync();
    tableSynced = true;
  }
}

export const getDefaultSettings = () => ({
  company_name: 'VediCana Organics',
  company_address: 'Plot No. 120, GIDC Industrial Estate, Makarpura, Vadodara - 390010, Gujarat, India',
  company_phone: '+91 94372 72884',
  company_email: 'support@vedicana.com',
  company_gst: '24AAAAA0000A1Z5',
  sweden_office: 'VediCana Partner Office, Stockholm, Sweden (Excluding Distribution)',
  global_offices: ['VediCana Partner Office, Stockholm, Sweden (Excluding Distribution)'],
  marketed_by: 'VediCana Wellness Pvt. Ltd.',
  marketing_office_addr: 'Vraj Raj Complex, Ambamata-Temple Road, Karelibaug, Vadodara-390018, Gujarat, India',
  admin_email: 'jrdash.ctc@gmail.com',
  admin_password: 'VedicanaOrganics@1306',
  courier_partners: [],
  terms_conditions: '1. All sales of Ayurvedic formulations are final.\n2. Any manufacturing defect claims must be filed within 7 days of delivery.\n3. Product efficacy may vary depending on individual Prakriti.',
  invoice_prefix: 'INV-2026-',
  invoice_start_no: 1001,
  consultation_prefix: 'CNS-2026-',
  consultation_start_no: 1001,
  bank_name: '',
  bank_account_no: '',
  bank_account_name: '',
  bank_ifsc: '',
  bank_branch: '',
  bank_upi_id: '',
  bank_show_qr: true,
  bank_qr_type: 'dynamic',
  bank_static_qr_image: '',
  bank_upi_provider: 'all',
  authorized_signature: '',
  invoice_footer_line1: '',
  invoice_footer_line2: 'This is a computer-generated Tax Invoice and does not require a physical signature.',
  quality_badge: 'Our Guarantee',
  quality_title: 'HIGH QUALITY',
  quality_description: '',
  ga_id: '',
  fb_pixel_id: '',
  loyalty_spin_coins: 25,
  loyalty_cashback_percent: 5,
  loyalty_max_redeem_percent: 15,
  loyalty_min_order_value: 399
});

function readJsonFallback(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) {
    console.error(`[siteSettings] Failed to read ${filePath}:`, e.message);
  }
  return {};
}

export async function getSiteSettings() {
  const defaults = getDefaultSettings();
  const fileFallback = readJsonFallback(settingsConfigPath);
  let dbSettings = {};

  try {
    await ensureTable();
    const record = await SiteSetting.findByPk('settings_config');
    if (record && record.value) {
      dbSettings = JSON.parse(record.value);
    }
  } catch (e) {
    console.error('[siteSettings] DB read fallback:', e.message);
  }

  return { ...defaults, ...fileFallback, ...dbSettings };
}

export async function saveSiteSettings(updatedSettings) {
  await ensureTable();
  await SiteSetting.upsert({
    key: 'settings_config',
    value: JSON.stringify(updatedSettings),
  });

  try {
    fs.writeFileSync(settingsConfigPath, JSON.stringify(updatedSettings, null, 2), 'utf-8');
  } catch (e) {
    // Non-fatal in containerized environments
  }

  return updatedSettings;
}

export async function getLogoConfig() {
  const fileConfig = readJsonFallback(logoConfigPath);
  const fileLogoExists = fs.existsSync(publicLogoPath);

  let config = {
    exists: fileLogoExists,
    url: fileLogoExists ? '/logo.webp' : null,
    height: fileConfig.height ? Number(fileConfig.height) : 48,
  };

  try {
    await ensureTable();
    const record = await SiteSetting.findByPk('logo_config');
    if (record && record.value) {
      const dbConfig = JSON.parse(record.value);
      if (dbConfig.deleted) {
        return { exists: false, url: null, height: dbConfig.height ? Number(dbConfig.height) : config.height };
      }
      if (dbConfig.url) {
        config.url = dbConfig.url;
        config.exists = true;
      }
      if (dbConfig.height !== undefined) {
        config.height = Number(dbConfig.height);
      }
    }
  } catch (e) {
    console.error('[siteSettings] Logo DB read fallback:', e.message);
  }

  return config;
}

export async function saveLogoConfig(partial) {
  await ensureTable();
  const current = await getLogoConfig();
  const next = {
    url: partial.deleted ? null : (partial.url !== undefined ? partial.url : current.url),
    height: partial.height !== undefined ? Number(partial.height) : current.height,
    deleted: Boolean(partial.deleted),
  };

  await SiteSetting.upsert({
    key: 'logo_config',
    value: JSON.stringify(next),
  });

  try {
    fs.writeFileSync(logoConfigPath, JSON.stringify({ height: next.height }), 'utf8');
  } catch (e) {}

  return {
    exists: !next.deleted && Boolean(next.url),
    url: next.deleted ? null : next.url,
    height: next.height,
  };
}
