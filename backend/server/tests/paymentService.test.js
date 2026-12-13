import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyPaymentSignature, verifyWebhookSignature } from '../src/razorpay.js';
import { calculateFees, createPaymentService } from '../src/paymentService.js';

function createMockSupabase({
    profiles = [],
    events = [],
    registrations = [],
    paymentOrders = [],
    payoutLedger = [],
    payoutAccounts = [],
    registrationInsertError = null
} = {}) {
    const audits = [];
    const notifications = [];
    let idSeq = 1;

    function applyFilters(rows, filters) {
        return rows.filter((row) => filters.every(([col, val]) => row[col] === val));
    }

    function createTable(name, store) {
        return {
            select() {
                const filters = [];
                const builder = {
                    eq(col, val) {
                        filters.push([col, val]);
                        return builder;
                    },
                    order() {
                        return builder;
                    },
                    async maybeSingle() {
                        const matches = applyFilters(store, filters);
                        return { data: matches[0] || null, error: null };
                    },
                    async single() {
                        const matches = applyFilters(store, filters);
                        if (!matches[0]) {
                            return { data: null, error: { message: `${name} row not found` } };
                        }
                        return { data: matches[0], error: null };
                    },
                    then(resolve, reject) {
                        return Promise.resolve({ data: applyFilters(store, filters), error: null }).then(resolve, reject);
                    }
                };
                return builder;
            },
            insert(rows) {
                const inserted = [];
                for (const raw of rows) {
                    if (name === 'registrations' && registrationInsertError) {
                        const err = registrationInsertError;
                        return {
                            select: () => ({
                                single: async () => ({ data: null, error: err })
                            }),
                            then: (resolve) => resolve({ data: null, error: err })
                        };
                    }
                    if (name === 'payout_ledger' && store.some((r) => r.order_id === raw.order_id)) {
                        const dupErr = { code: '23505', message: 'duplicate key value violates unique constraint' };
                        return {
                            then: (resolve) => resolve({ data: null, error: dupErr })
                        };
                    }
                    const row = { id: raw.id || `${name}-${idSeq++}`, ...raw };
                    store.push(row);
                    inserted.push(row);
                }
                return {
                    select: () => ({
                        single: async () => ({ data: inserted[0], error: null })
                    }),
                    then: (resolve) => resolve({ data: inserted, error: null })
                };
            },
            update(patch) {
                const filters = [];
                const builder = {
                    eq(col, val) {
                        filters.push([col, val]);
                        return builder;
                    },
                    then(resolve, reject) {
                        const matches = applyFilters(store, filters);
                        for (const row of matches) {
                            Object.assign(row, patch);
                        }
                        return Promise.resolve({ data: matches, error: null }).then(resolve, reject);
                    }
                };
                return builder;
            },
            delete() {
                const filters = [];
                const builder = {
                    eq(col, val) {
                        filters.push([col, val]);
                        return builder;
                    },
                    then(resolve, reject) {
                        for (let i = store.length - 1; i >= 0; i -= 1) {
                            if (filters.every(([col, val]) => store[i][col] === val)) {
                                store.splice(i, 1);
                            }
                        }
                        return Promise.resolve({ data: null, error: null }).then(resolve, reject);
                    }
                };
                return builder;
            }
        };
    }

    return {
        audits,
        notifications,
        paymentOrders,
        payoutLedger,
        registrations,
        from(tableName) {
            if (tableName === 'profiles') return createTable('profiles', profiles);
            if (tableName === 'events') return createTable('events', events);
            if (tableName === 'registrations') return createTable('registrations', registrations);
            if (tableName === 'payment_orders') return createTable('payment_orders', paymentOrders);
            if (tableName === 'payout_ledger') return createTable('payout_ledger', payoutLedger);
            if (tableName === 'organiser_payout_accounts') return createTable('organiser_payout_accounts', payoutAccounts);
            if (tableName === 'registration_audit') return createTable('registration_audit', audits);
            if (tableName === 'notifications') return createTable('notifications', notifications);
            throw new Error(`Unexpected table ${tableName}`);
        }
    };
}

function signOrder(orderId, paymentId, secret) {
    return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

function signWebhook(body, secret) {
    return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

test('HMAC payment and webhook signature verification enforce exact secrets', () => {
    const secret = 'rzp_test_secret_123';
    const sig = signOrder('order_ABC', 'pay_XYZ', secret);

    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC', paymentId: 'pay_XYZ', signature: sig, keySecret: secret }), true);
    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC', paymentId: 'pay_TAMPERED', signature: sig, keySecret: secret }), false);
    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC', paymentId: 'pay_XYZ', signature: 'bad', keySecret: secret }), false);

    const webhookBody = JSON.stringify({ event: 'payment.captured' });
    const whSig = signWebhook(webhookBody, 'wh_secret');
    assert.equal(verifyWebhookSignature({ rawBody: webhookBody, signature: whSig, webhookSecret: 'wh_secret' }), true);
    assert.equal(verifyWebhookSignature({ rawBody: webhookBody, signature: 'wrong', webhookSecret: 'wh_secret' }), false);
});

test('calculateFees computes gross, platform fee, and net amounts in paise', () => {
    assert.deepEqual(calculateFees(25000, 0), { grossAmountPaise: 25000, platformFeePaise: 0, netAmountPaise: 25000 });
    assert.deepEqual(calculateFees(20000, 250), { grossAmountPaise: 20000, platformFeePaise: 500, netAmountPaise: 19500 });
});

test('createPaymentOrder derives amount solely from DB price and creates Razorpay order', async () => {
    const supabaseAdmin = createMockSupabase({
        profiles: [{ id: 'stu-1', role: 'student', name: 'Asha', email: 'asha@citchennai.net' }],
        events: [{
            id: 'evt-paid',
            title: 'AI Bootcamp',
            type: 'paid',
            price: 199,
            status: 'published',
            max_participants: 50,
            current_registrations: 10,
            registration_deadline: '2099-01-01T00:00:00Z',
            organiser_id: 'org-1'
        }]
    });

    const createdCalls = [];
    const razorpayClient = {
        keyId: 'rzp_test_key',
        async createOrder(payload) {
            createdCalls.push(payload);
            return { id: 'order_rzp_1', currency: 'INR', amount: payload.amountPaise };
        }
    };

    const service = createPaymentService({
        supabaseAdmin,
        razorpayClient,
        config: { razorpayKeySecret: 'sec', razorpayWebhookSecret: 'whsec', platformFeeBps: 0 },
        nowProvider: () => new Date('2026-12-01T00:00:00Z')
    });

    const res = await service.createPaymentOrder({ userId: 'stu-1', eventId: 'evt-paid' });
    assert.equal(res.ok, true);
    assert.equal(res.status, 201);
    assert.equal(res.order.amountPaise, 19900);
    assert.equal(res.order.razorpayOrderId, 'order_rzp_1');
    assert.equal(createdCalls[0].amountPaise, 19900);
    assert.equal(supabaseAdmin.paymentOrders.length, 1);
    assert.equal(supabaseAdmin.audits[0].action, 'PAYMENT_INITIATED');
});

test('verifyPayment rejects tampered signature and confirms valid signature with ledger credit', async () => {
    const keySecret = 'test_secret_key';
    const supabaseAdmin = createMockSupabase({
        paymentOrders: [{
            id: 'po-1',
            event_id: 'evt-paid',
            student_id: 'stu-1',
            organiser_id: 'org-1',
            razorpay_order_id: 'order_100',
            amount_paise: 15000,
            currency: 'INR',
            status: 'created'
        }]
    });

    const service = createPaymentService({
        supabaseAdmin,
        razorpayClient: { keyId: 'rzp_test', createRefund: async () => ({ id: 'rfnd_1' }) },
        config: { razorpayKeySecret: keySecret, razorpayWebhookSecret: 'wh', platformFeeBps: 0 },
        nowProvider: () => new Date('2026-12-01T00:00:00Z')
    });

    const badRes = await service.verifyPayment({
        userId: 'stu-1',
        razorpayOrderId: 'order_100',
        razorpayPaymentId: 'pay_100',
        razorpaySignature: 'tampered_sig'
    });
    assert.equal(badRes.ok, false);
    assert.equal(badRes.status, 400);
    assert.equal(supabaseAdmin.registrations.length, 0);
    assert.equal(supabaseAdmin.audits[0].action, 'PAYMENT_SIGNATURE_INVALID');

    const validSig = signOrder('order_100', 'pay_100', keySecret);
    const goodRes = await service.verifyPayment({
        userId: 'stu-1',
        razorpayOrderId: 'order_100',
        razorpayPaymentId: 'pay_100',
        razorpaySignature: validSig
    });
    assert.equal(goodRes.ok, true);
    assert.equal(supabaseAdmin.registrations.length, 1);
    assert.equal(supabaseAdmin.registrations[0].amount_paid, 150);
    assert.equal(supabaseAdmin.payoutLedger.length, 1);
    assert.equal(supabaseAdmin.payoutLedger[0].net_amount_paise, 15000);
    assert.equal(supabaseAdmin.paymentOrders[0].status, 'paid');

    // Webhook replay is idempotent
    const whBody = JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_100', order_id: 'order_100' } } }
    });
    const whRes = await service.handleRazorpayWebhook({
        rawBody: whBody,
        signature: signWebhook(whBody, 'wh')
    });
    assert.equal(whRes.ok, true);
    assert.equal(whRes.alreadyConfirmed, true);
    assert.equal(supabaseAdmin.registrations.length, 1);
    assert.equal(supabaseAdmin.payoutLedger.length, 1);
});

test('verifyPayment auto-refunds if event fills up concurrently before registration insert', async () => {
    const keySecret = 'test_secret_key';
    const supabaseAdmin = createMockSupabase({
        paymentOrders: [{
            id: 'po-2',
            event_id: 'evt-race',
            student_id: 'stu-2',
            organiser_id: 'org-1',
            razorpay_order_id: 'order_race',
            amount_paise: 20000,
            currency: 'INR',
            status: 'created'
        }],
        registrationInsertError: { message: 'Event is full.' }
    });

    const refundCalls = [];
    const service = createPaymentService({
        supabaseAdmin,
        razorpayClient: {
            keyId: 'rzp_test',
            async createRefund(args) {
                refundCalls.push(args);
                return { id: 'rfnd_auto_1' };
            }
        },
        config: { razorpayKeySecret: keySecret, razorpayWebhookSecret: 'wh', platformFeeBps: 0 },
        nowProvider: () => new Date('2026-12-01T00:00:00Z')
    });

    const res = await service.verifyPayment({
        userId: 'stu-2',
        razorpayOrderId: 'order_race',
        razorpayPaymentId: 'pay_race',
        razorpaySignature: signOrder('order_race', 'pay_race', keySecret)
    });

    assert.equal(res.ok, false);
    assert.equal(res.status, 409);
    assert.equal(res.refunded, true);
    assert.equal(refundCalls.length, 1);
    assert.equal(supabaseAdmin.paymentOrders[0].status, 'refunded');
    assert.equal(supabaseAdmin.paymentOrders[0].refund_id, 'rfnd_auto_1');
    assert.equal(supabaseAdmin.audits[0].action, 'PAYMENT_AUTO_REFUNDED');
});

test('withdrawAndRefundPaidRegistration refunds payment, reverses ledger, and removes registration', async () => {
    const supabaseAdmin = createMockSupabase({
        events: [{ id: 'evt-paid', title: 'Paid Hackathon', date: '2099-05-01' }],
        paymentOrders: [{
            id: 'po-3',
            event_id: 'evt-paid',
            student_id: 'stu-1',
            organiser_id: 'org-1',
            razorpay_order_id: 'order_3',
            razorpay_payment_id: 'pay_3',
            amount_paise: 30000,
            status: 'paid'
        }],
        payoutLedger: [{
            id: 'led-3',
            order_id: 'po-3',
            event_id: 'evt-paid',
            organiser_id: 'org-1',
            gross_amount_paise: 30000,
            net_amount_paise: 30000,
            settlement_status: 'pending'
        }],
        registrations: [{
            id: 'reg-3',
            event_id: 'evt-paid',
            student_id: 'stu-1',
            order_id: 'po-3',
            payment_id: 'pay_3',
            payment_status: 'completed',
            amount_paid: 300
        }]
    });

    const service = createPaymentService({
        supabaseAdmin,
        razorpayClient: {
            keyId: 'rzp_test',
            async createRefund() {
                return { id: 'rfnd_wd_1' };
            }
        },
        config: { razorpayKeySecret: 'sec', razorpayWebhookSecret: 'wh', platformFeeBps: 0 },
        nowProvider: () => new Date('2026-12-01T00:00:00Z')
    });

    const res = await service.withdrawAndRefundPaidRegistration({ userId: 'stu-1', eventId: 'evt-paid' });
    assert.equal(res.ok, true);
    assert.equal(res.refundId, 'rfnd_wd_1');
    assert.equal(res.amountRefunded, 300);
    assert.equal(supabaseAdmin.registrations.length, 0);
    assert.equal(supabaseAdmin.paymentOrders[0].status, 'refunded');
    assert.equal(supabaseAdmin.payoutLedger[0].settlement_status, 'reversed');
    assert.equal(supabaseAdmin.audits[0].action, 'WITHDRAWN_REFUNDED');
});

test('cancelEventAndRefund cancels event, refunds paid attendees, reverses ledger, and notifies registrants', async () => {
    const events = [{
        id: 'evt-cancel',
        title: 'Paid Workshop',
        organiser_id: 'org-1',
        status: 'published',
        type: 'paid',
        price: 250
    }];
    const supabaseAdmin = createMockSupabase({
        events,
        paymentOrders: [{
            id: 'po-c1',
            event_id: 'evt-cancel',
            student_id: 'stu-1',
            organiser_id: 'org-1',
            razorpay_order_id: 'order_c1',
            razorpay_payment_id: 'pay_c1',
            amount_paise: 25000,
            status: 'paid'
        }],
        payoutLedger: [{
            id: 'led-c1',
            order_id: 'po-c1',
            event_id: 'evt-cancel',
            organiser_id: 'org-1',
            gross_amount_paise: 25000,
            net_amount_paise: 25000,
            settlement_status: 'pending'
        }],
        registrations: [{
            id: 'reg-c1',
            event_id: 'evt-cancel',
            student_id: 'stu-1',
            order_id: 'po-c1',
            payment_id: 'pay_c1',
            payment_status: 'completed',
            amount_paid: 250,
            status: 'active'
        }]
    });

    const service = createPaymentService({
        supabaseAdmin,
        razorpayClient: {
            keyId: 'rzp_test',
            async createRefund() {
                return { id: 'rfnd_cancel_1' };
            }
        },
        config: { razorpayKeySecret: 'sec', razorpayWebhookSecret: 'wh', platformFeeBps: 0 },
        nowProvider: () => new Date('2026-12-01T00:00:00Z')
    });

    const res = await service.cancelEventAndRefund({ userId: 'org-1', eventId: 'evt-cancel' });
    assert.equal(res.ok, true);
    assert.equal(res.refundedCount, 1);
    assert.equal(res.notifiedCount, 1);
    assert.equal(events[0].status, 'cancelled');
    assert.equal(supabaseAdmin.registrations[0].status, 'cancelled');
    assert.equal(supabaseAdmin.paymentOrders[0].status, 'refunded');
    assert.equal(supabaseAdmin.payoutLedger[0].settlement_status, 'reversed');
    assert.equal(supabaseAdmin.notifications[0].notification_type, 'critical');
});
