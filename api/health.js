import { isPaymentGatewayConfigured, isSupabaseAdminConfigured } from '../backend/server/src/config.js';
import { createVercelHandler } from './_handler.js';

export default createVercelHandler({
    method: 'GET',
    requireAuth: false,
    requireSupabase: false,
    requireRazorpay: false,
    handler: async ({ runtime }) => ({
        status: 200,
        ok: true,
        service: 'campus-event-hub-vercel-api',
        supabaseConfigured: isSupabaseAdminConfigured(runtime.config),
        razorpayConfigured: isPaymentGatewayConfigured(runtime.config)
    })
});
