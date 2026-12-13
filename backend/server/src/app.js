import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { isPaymentGatewayConfigured, isSupabaseAdminConfigured } from './config.js';
import { createAuthMiddleware } from './authMiddleware.js';

export function createApp({ config, supabaseAdmin, paymentService }) {
    const app = express();
    const requireAuth = supabaseAdmin ? createAuthMiddleware(supabaseAdmin) : (_req, res) => {
        res.status(503).json({ error: 'Supabase admin credentials are not configured on the payment server.' });
    };

    app.use(helmet());
    app.use(cors({
        origin(origin, callback) {
            if (!origin || config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error(`Origin ${origin} is not allowed by CORS`));
            }
        },
        methods: ['GET', 'POST', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'x-razorpay-signature']
    }));

    // Raw body required for Razorpay webhook HMAC verification
    app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
        if (!paymentService) {
            return res.status(503).json({ error: 'Payment service is not configured.' });
        }
        const signature = req.headers['x-razorpay-signature'];
        const result = await paymentService.handleRazorpayWebhook({
            rawBody: req.body,
            signature: Array.isArray(signature) ? signature[0] : signature
        });
        return res.status(result.status || 200).json(result);
    });

    app.use(express.json({ limit: '1mb' }));

    app.get('/api/health', (_req, res) => {
        res.json({
            ok: true,
            service: 'campus-event-hub-payment-server',
            supabaseConfigured: isSupabaseAdminConfigured(config),
            razorpayConfigured: isPaymentGatewayConfigured(config)
        });
    });

    function ensureReady(_req, res, next) {
        if (!isSupabaseAdminConfigured(config)) {
            return res.status(503).json({
                error: 'Payment server missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.'
            });
        }
        if (!isPaymentGatewayConfigured(config)) {
            return res.status(503).json({
                error: 'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the backend.'
            });
        }
        return next();
    }

    app.post('/api/payments/create-order', ensureReady, requireAuth, async (req, res, next) => {
        try {
            const result = await paymentService.createPaymentOrder({
                userId: req.user.id,
                eventId: req.body?.eventId
            });
            return res.status(result.status).json(result);
        } catch (err) {
            return next(err);
        }
    });

    app.post('/api/payments/verify', ensureReady, requireAuth, async (req, res, next) => {
        try {
            const result = await paymentService.verifyPayment({
                userId: req.user.id,
                razorpayOrderId: req.body?.razorpay_order_id || req.body?.razorpayOrderId,
                razorpayPaymentId: req.body?.razorpay_payment_id || req.body?.razorpayPaymentId,
                razorpaySignature: req.body?.razorpay_signature || req.body?.razorpaySignature
            });
            return res.status(result.status).json(result);
        } catch (err) {
            return next(err);
        }
    });

    app.post('/api/payments/withdraw-paid', ensureReady, requireAuth, async (req, res, next) => {
        try {
            const result = await paymentService.withdrawAndRefundPaidRegistration({
                userId: req.user.id,
                eventId: req.body?.eventId
            });
            return res.status(result.status).json(result);
        } catch (err) {
            return next(err);
        }
    });

    app.post('/api/payments/cancel-event', requireAuth, async (req, res, next) => {
        try {
            if (!paymentService) {
                return res.status(503).json({ error: 'Payment service is not configured.' });
            }
            const result = await paymentService.cancelEventAndRefund({
                userId: req.user.id,
                eventId: req.body?.eventId
            });
            return res.status(result.status).json(result);
        } catch (err) {
            return next(err);
        }
    });

    app.get('/api/payments/payout-summary', requireAuth, async (req, res, next) => {
        try {
            if (!paymentService) {
                return res.status(503).json({ error: 'Payment service is not configured.' });
            }
            const result = await paymentService.getOrganiserPayoutSummary({
                userId: req.user.id
            });
            return res.status(result.status).json(result);
        } catch (err) {
            return next(err);
        }
    });

    app.use((err, _req, res, _next) => {
        console.error('Payment server error:', err?.message || err);
        res.status(err?.status || 500).json({
            ok: false,
            error: err?.message || 'Internal payment server error.'
        });
    });

    return app;
}
