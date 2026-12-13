import { createClient } from '@supabase/supabase-js';
import { getConfig, isPaymentGatewayConfigured, isSupabaseAdminConfigured } from './config.js';
import { createRazorpayClient } from './razorpay.js';
import { createPaymentService } from './paymentService.js';
import { createApp } from './app.js';

const config = getConfig();

const supabaseAdmin = isSupabaseAdminConfigured(config)
    ? createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    })
    : null;

const razorpayClient = isPaymentGatewayConfigured(config)
    ? createRazorpayClient({
        keyId: config.razorpayKeyId,
        keySecret: config.razorpayKeySecret
    })
    : null;

const paymentService = supabaseAdmin
    ? createPaymentService({
        supabaseAdmin,
        razorpayClient,
        config
    })
    : null;

const app = createApp({ config, supabaseAdmin, paymentService });

app.listen(config.port, () => {
    console.log(`Campus Event Hub payment server listening on http://localhost:${config.port}`);
    if (!isSupabaseAdminConfigured(config)) {
        console.warn('Warning: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured.');
    }
    if (!isPaymentGatewayConfigured(config)) {
        console.warn('Warning: RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not configured.');
    }
});
