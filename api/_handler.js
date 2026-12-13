import { createClient } from '@supabase/supabase-js';
import { getConfig, isPaymentGatewayConfigured, isSupabaseAdminConfigured } from '../backend/server/src/config.js';
import { createRazorpayClient } from '../backend/server/src/razorpay.js';
import { createPaymentService } from '../backend/server/src/paymentService.js';
import { authenticateBearerToken } from '../backend/server/src/authMiddleware.js';

let cachedRuntime = null;

export function getRuntime(env = process.env) {
    if (cachedRuntime && env === process.env) {
        return cachedRuntime;
    }

    const config = getConfig(env);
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

    const runtime = { config, supabaseAdmin, razorpayClient, paymentService };
    if (env === process.env) {
        cachedRuntime = runtime;
    }
    return runtime;
}

export async function readRawBody(req) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');

    const chunks = [];
    for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
}

export async function parseJsonBody(req) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return req.body;
    }
    const raw = await readRawBody(req);
    if (!raw || raw.length === 0) return {};
    try {
        return JSON.parse(raw.toString('utf8'));
    } catch {
        return null;
    }
}

function applyCorsAndSecurityHeaders(req, res, config) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const origin = req.headers?.origin;
    if (origin && (config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin))) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-razorpay-signature');
}

export function createVercelHandler({
    method = 'POST',
    requireAuth = true,
    requireSupabase = true,
    requireRazorpay = true,
    rawBody = false,
    runtimeOverride = null,
    handler
}) {
    return async function vercelRoute(req, res) {
        const runtime = runtimeOverride || getRuntime();
        applyCorsAndSecurityHeaders(req, res, runtime.config);

        if (req.method === 'OPTIONS') {
            return res.status(204).end();
        }

        if (req.method !== method) {
            res.setHeader('Allow', `${method}, OPTIONS`);
            return res.status(405).json({ ok: false, error: `Method ${req.method} not allowed.` });
        }

        if (requireSupabase && !isSupabaseAdminConfigured(runtime.config)) {
            return res.status(503).json({
                ok: false,
                error: 'Server missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.'
            });
        }

        if (requireRazorpay && !isPaymentGatewayConfigured(runtime.config)) {
            return res.status(503).json({
                ok: false,
                error: 'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on Vercel.'
            });
        }

        let user = null;
        if (requireAuth) {
            if (!runtime.supabaseAdmin) {
                return res.status(503).json({ ok: false, error: 'Supabase admin client is not configured.' });
            }
            const authResult = await authenticateBearerToken(runtime.supabaseAdmin, req.headers?.authorization);
            if (!authResult.ok) {
                return res.status(authResult.status).json({ ok: false, error: authResult.error });
            }
            user = authResult.user;
        }

        let body = {};
        if (method !== 'GET') {
            if (rawBody) {
                body = await readRawBody(req);
            } else {
                body = await parseJsonBody(req);
                if (body === null) {
                    return res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
                }
            }
        }

        try {
            const result = await handler({ req, res, body, user, runtime });
            if (result && typeof result === 'object' && 'status' in result) {
                return res.status(result.status).json(result);
            }
            return result;
        } catch (err) {
            console.error('Vercel API error:', err?.message || err);
            return res.status(err?.status || 500).json({
                ok: false,
                error: err?.message || 'Internal payment server error.'
            });
        }
    };
}
