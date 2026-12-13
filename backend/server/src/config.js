import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: resolve(currentDir, '.env') });
dotenv.config({ path: resolve(currentDir, '..', '..', '.env') });

export function getConfig(env = process.env) {
    const allowedOrigins = String(env.FRONTEND_ORIGIN || 'http://localhost:5173')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    const parsedFeeBps = Number.parseInt(env.PLATFORM_FEE_BPS || '0', 10);
    const platformFeeBps = Number.isFinite(parsedFeeBps) && parsedFeeBps >= 0 && parsedFeeBps <= 5000
        ? parsedFeeBps
        : 0;

    return {
        port: Number.parseInt(env.PORT || '4000', 10) || 4000,
        allowedOrigins,
        supabaseUrl: env.SUPABASE_URL || env.VITE_SUPABASE_URL || '',
        supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY || '',
        razorpayKeyId: env.RAZORPAY_KEY_ID || '',
        razorpayKeySecret: env.RAZORPAY_KEY_SECRET || '',
        razorpayWebhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
        platformFeeBps
    };
}

export function isPaymentGatewayConfigured(config) {
    return Boolean(
        config.razorpayKeyId
        && config.razorpayKeySecret
        && !config.razorpayKeyId.includes('your_')
        && !config.razorpayKeySecret.includes('your_')
    );
}

export function isSupabaseAdminConfigured(config) {
    return Boolean(
        config.supabaseUrl
        && config.supabaseServiceRoleKey
        && !config.supabaseUrl.includes('your-project')
        && !config.supabaseServiceRoleKey.includes('your-')
    );
}
