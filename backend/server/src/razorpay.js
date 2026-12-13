import crypto from 'node:crypto';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

/**
 * Constant-time hex signature comparison to prevent timing side-channel leaks.
 */
function timingSafeEqualHex(expectedHex, providedHex) {
    if (!expectedHex || !providedHex || typeof providedHex !== 'string') {
        return false;
    }
    const cleanProvided = providedHex.trim().toLowerCase();
    const cleanExpected = expectedHex.trim().toLowerCase();
    if (cleanProvided.length !== cleanExpected.length) {
        return false;
    }
    try {
        return crypto.timingSafeEqual(
            Buffer.from(cleanExpected, 'utf8'),
            Buffer.from(cleanProvided, 'utf8')
        );
    } catch {
        return false;
    }
}

export function verifyPaymentSignature({ orderId, paymentId, signature, keySecret }) {
    if (!orderId || !paymentId || !signature || !keySecret) {
        return false;
    }
    const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
    return timingSafeEqualHex(expected, signature);
}

export function verifyWebhookSignature({ rawBody, signature, webhookSecret }) {
    if (!rawBody || !signature || !webhookSecret) {
        return false;
    }
    const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
    const expected = crypto
        .createHmac('sha256', webhookSecret)
        .update(payload)
        .digest('hex');
    return timingSafeEqualHex(expected, signature);
}

export function createRazorpayClient({ keyId, keySecret, fetchImpl = fetch }) {
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

    async function request(path, body) {
        const response = await fetchImpl(`${RAZORPAY_API_BASE}${path}`, {
            method: 'POST',
            headers: {
                Authorization: authHeader,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const description = data?.error?.description || data?.message || `Razorpay API error (${response.status})`;
            const error = new Error(description);
            error.status = response.status;
            error.details = data;
            throw error;
        }
        return data;
    }

    return {
        keyId,
        async createOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
            return request('/orders', {
                amount: amountPaise,
                currency,
                receipt,
                notes
            });
        },
        async createRefund({ paymentId, amountPaise, notes = {} }) {
            return request(`/payments/${encodeURIComponent(paymentId)}/refund`, {
                amount: amountPaise,
                speed: 'normal',
                notes
            });
        }
    };
}
