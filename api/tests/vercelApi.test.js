import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createVercelHandler } from '../_handler.js';
import healthHandler from '../health.js';
import webhookHandler, { config as webhookConfig } from '../payments/webhook.js';

function createMockResponse() {
    const headers = {};
    let statusCode = 200;
    let jsonPayload = null;
    let ended = false;

    const res = {
        setHeader(k, v) {
            headers[k.toLowerCase()] = v;
        },
        status(code) {
            statusCode = code;
            return res;
        },
        json(payload) {
            jsonPayload = payload;
            return res;
        },
        end() {
            ended = true;
            return res;
        },
        get statusCode() {
            return statusCode;
        },
        get headers() {
            return headers;
        },
        get jsonPayload() {
            return jsonPayload;
        },
        get ended() {
            return ended;
        }
    };
    return res;
}

test('Vercel health endpoint returns 200 JSON and rejects POST with 405', async () => {
    const getRes = createMockResponse();
    await healthHandler({ method: 'GET', headers: {} }, getRes);
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.jsonPayload.ok, true);
    assert.equal(getRes.jsonPayload.service, 'campus-event-hub-vercel-api');

    const postRes = createMockResponse();
    await healthHandler({ method: 'POST', headers: {} }, postRes);
    assert.equal(postRes.statusCode, 405);
});

test('Vercel handler enforces auth, method, and Razorpay configuration', async () => {
    const mockRuntime = {
        config: {
            allowedOrigins: ['https://campus.vercel.app'],
            supabaseUrl: 'https://abc.supabase.co',
            supabaseServiceRoleKey: 'service-key',
            razorpayKeyId: 'rzp_test_123',
            razorpayKeySecret: 'secret_123'
        },
        supabaseAdmin: {
            auth: {
                async getUser(token) {
                    if (token === 'valid-jwt') {
                        return {
                            data: { user: { id: 'stu-1', email_confirmed_at: '2026-01-01T00:00:00Z' } },
                            error: null
                        };
                    }
                    return { data: { user: null }, error: new Error('Invalid token') };
                }
            }
        },
        paymentService: {
            async createPaymentOrder({ userId, eventId }) {
                return { ok: true, status: 201, order: { userId, eventId } };
            }
        }
    };

    const handler = createVercelHandler({
        method: 'POST',
        requireAuth: true,
        requireSupabase: true,
        requireRazorpay: true,
        runtimeOverride: mockRuntime,
        handler: async ({ body, user, runtime }) => runtime.paymentService.createPaymentOrder({
            userId: user.id,
            eventId: body.eventId
        })
    });

    // Preflight OPTIONS
    const optRes = createMockResponse();
    await handler({ method: 'OPTIONS', headers: { origin: 'https://campus.vercel.app' } }, optRes);
    assert.equal(optRes.statusCode, 204);
    assert.equal(optRes.headers['access-control-allow-origin'], 'https://campus.vercel.app');

    // Missing Bearer token -> 401
    const noAuthRes = createMockResponse();
    await handler({ method: 'POST', headers: {}, body: { eventId: 'e1' } }, noAuthRes);
    assert.equal(noAuthRes.statusCode, 401);

    // Valid Bearer token -> 201
    const okRes = createMockResponse();
    await handler({
        method: 'POST',
        headers: { authorization: 'Bearer valid-jwt' },
        body: { eventId: 'evt-42' }
    }, okRes);
    assert.equal(okRes.statusCode, 201);
    assert.deepEqual(okRes.jsonPayload.order, { userId: 'stu-1', eventId: 'evt-42' });
});

test('Vercel webhook handler disables built-in bodyParser so raw stream reaches HMAC check', async () => {
    assert.equal(webhookConfig.api.bodyParser, false);

    let capturedRaw = null;
    const handler = createVercelHandler({
        method: 'POST',
        requireAuth: false,
        requireSupabase: true,
        requireRazorpay: false,
        rawBody: true,
        runtimeOverride: {
            config: {
                allowedOrigins: ['*'],
                supabaseUrl: 'https://abc.supabase.co',
                supabaseServiceRoleKey: 'service-key'
            },
            paymentService: {
                async handleRazorpayWebhook({ rawBody, signature }) {
                    capturedRaw = { raw: rawBody.toString('utf8'), signature };
                    return { ok: true, status: 200 };
                }
            }
        },
        handler: async ({ req, body, runtime }) => runtime.paymentService.handleRazorpayWebhook({
            rawBody: body,
            signature: req.headers['x-razorpay-signature']
        })
    });

    const stream = Readable.from([Buffer.from('{"event":"payment.captured"}')]);
    stream.method = 'POST';
    stream.headers = { 'x-razorpay-signature': 'sig_abc' };

    const res = createMockResponse();
    await handler(stream, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(capturedRaw, {
        raw: '{"event":"payment.captured"}',
        signature: 'sig_abc'
    });
    assert.equal(typeof webhookHandler, 'function');
});
