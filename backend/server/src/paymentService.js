import { verifyPaymentSignature, verifyWebhookSignature } from './razorpay.js';

export function calculateFees(amountPaise, platformFeeBps = 0) {
    const grossAmountPaise = Math.max(0, Math.round(Number(amountPaise) || 0));
    const platformFeePaise = Math.round((grossAmountPaise * platformFeeBps) / 10000);
    const netAmountPaise = Math.max(0, grossAmountPaise - platformFeePaise);
    return { grossAmountPaise, platformFeePaise, netAmountPaise };
}

async function writeAudit(supabaseAdmin, { eventId, studentId, action, details = {} }) {
    try {
        await supabaseAdmin
            .from('registration_audit')
            .insert([{
                event_id: eventId,
                student_id: studentId,
                action,
                details
            }]);
    } catch (err) {
        console.warn('Audit log write failed:', err?.message || err);
    }
}

async function writeNotification(supabaseAdmin, { eventId, recipientId, type = 'success', title, message }) {
    try {
        await supabaseAdmin
            .from('notifications')
            .insert([{
                event_id: eventId,
                recipient_id: recipientId,
                notification_type: type,
                title,
                message
            }]);
    } catch (err) {
        console.warn('Notification insert skipped:', err?.message || err);
    }
}

function maskAccountNumber(accountNumber) {
    if (!accountNumber) return null;
    const digits = String(accountNumber).replace(/\s+/g, '');
    if (digits.length <= 4) return digits;
    return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export function createPaymentService({
    supabaseAdmin,
    razorpayClient,
    config,
    nowProvider = () => new Date()
}) {
    async function ensureLedgerEntry(order) {
        const fees = calculateFees(order.amount_paise, config.platformFeeBps);
        const { error } = await supabaseAdmin
            .from('payout_ledger')
            .insert([{
                order_id: order.id,
                event_id: order.event_id,
                organiser_id: order.organiser_id,
                gross_amount_paise: fees.grossAmountPaise,
                platform_fee_paise: fees.platformFeePaise,
                net_amount_paise: fees.netAmountPaise,
                settlement_status: 'pending'
            }]);

        // Ignore unique violation if ledger row was already created by webhook/verify race
        if (error && !String(error.code || '').includes('23505') && !String(error.message || '').toLowerCase().includes('duplicate')) {
            console.warn('Payout ledger insert warning:', error.message);
        }
    }

    async function confirmPaidRegistration({ order, paymentId, signature = null, source = 'verify' }) {
        if (order.status === 'paid') {
            return {
                ok: true,
                status: 200,
                alreadyConfirmed: true,
                paymentId: order.razorpay_payment_id || paymentId
            };
        }

        const { data: existingReg } = await supabaseAdmin
            .from('registrations')
            .select('*')
            .eq('event_id', order.event_id)
            .eq('student_id', order.student_id)
            .maybeSingle();

        if (existingReg && existingReg.status !== 'cancelled') {
            await supabaseAdmin
                .from('payment_orders')
                .update({
                    status: 'paid',
                    razorpay_payment_id: paymentId,
                    razorpay_signature: signature,
                    updated_at: nowProvider().toISOString()
                })
                .eq('id', order.id);

            await ensureLedgerEntry(order);
            return {
                ok: true,
                status: 200,
                alreadyConfirmed: true,
                registration: existingReg,
                paymentId
            };
        }

        const amountPaidRupees = Number((order.amount_paise / 100).toFixed(2));
        const { data: insertedReg, error: regInsertError } = await supabaseAdmin
            .from('registrations')
            .insert([{
                event_id: order.event_id,
                student_id: order.student_id,
                payment_id: paymentId,
                payment_status: 'completed',
                order_id: order.id,
                amount_paid: amountPaidRupees,
                status: 'active'
            }])
            .select()
            .single();

        if (regInsertError) {
            const msg = String(regInsertError.message || '');
            const isOverCapacityOrClosed = msg.toLowerCase().includes('full')
                || msg.toLowerCase().includes('deadline');

            if (isOverCapacityOrClosed && razorpayClient) {
                let refundId = null;
                let nextStatus = 'refund_pending';
                try {
                    const refund = await razorpayClient.createRefund({
                        paymentId,
                        amountPaise: order.amount_paise,
                        notes: { reason: 'over_capacity_or_deadline_race', order_id: order.razorpay_order_id }
                    });
                    refundId = refund?.id || null;
                    nextStatus = 'refunded';
                } catch (refundErr) {
                    console.error('Auto-refund failed after over-capacity capture:', refundErr?.message);
                }

                await supabaseAdmin
                    .from('payment_orders')
                    .update({
                        status: nextStatus,
                        razorpay_payment_id: paymentId,
                        razorpay_signature: signature,
                        refund_id: refundId,
                        failure_reason: msg,
                        updated_at: nowProvider().toISOString()
                    })
                    .eq('id', order.id);

                await writeAudit(supabaseAdmin, {
                    eventId: order.event_id,
                    studentId: order.student_id,
                    action: 'PAYMENT_AUTO_REFUNDED',
                    details: {
                        reason: msg,
                        payment_id: paymentId,
                        refund_id: refundId,
                        source
                    }
                });

                return {
                    ok: false,
                    status: 409,
                    refunded: nextStatus === 'refunded',
                    error: nextStatus === 'refunded'
                        ? `${msg} Your payment (${paymentId}) has been automatically refunded.`
                        : `${msg} Automatic refund is pending; contact the organiser with payment ID ${paymentId}.`
                };
            }

            return {
                ok: false,
                status: 500,
                error: msg || 'Failed to record confirmed registration.'
            };
        }

        await supabaseAdmin
            .from('payment_orders')
            .update({
                status: 'paid',
                razorpay_payment_id: paymentId,
                razorpay_signature: signature,
                updated_at: nowProvider().toISOString()
            })
            .eq('id', order.id);

        await ensureLedgerEntry(order);

        await writeAudit(supabaseAdmin, {
            eventId: order.event_id,
            studentId: order.student_id,
            action: 'PAYMENT_VERIFIED',
            details: {
                payment_id: paymentId,
                razorpay_order_id: order.razorpay_order_id,
                amount_paise: order.amount_paise,
                source
            }
        });

        await writeNotification(supabaseAdmin, {
            eventId: order.event_id,
            recipientId: order.student_id,
            type: 'success',
            title: 'Payment & Registration Confirmed',
            message: `Your payment of Rs. ${amountPaidRupees} (ID: ${paymentId}) was verified and your seat is confirmed.`
        });

        return {
            ok: true,
            status: 200,
            registration: insertedReg,
            paymentId,
            amountPaid: amountPaidRupees
        };
    }

    return {
        async createPaymentOrder({ userId, eventId }) {
            if (!eventId) {
                return { ok: false, status: 400, error: 'eventId is required.' };
            }

            const { data: profile, error: profileErr } = await supabaseAdmin
                .from('profiles')
                .select('id, role, name, email')
                .eq('id', userId)
                .single();

            if (profileErr || !profile) {
                return { ok: false, status: 404, error: 'User profile not found.' };
            }
            if (profile.role !== 'student') {
                return { ok: false, status: 403, error: 'Only student accounts can register and pay for events.' };
            }

            const { data: event, error: eventErr } = await supabaseAdmin
                .from('events')
                .select('id, title, type, price, status, max_participants, current_registrations, registration_deadline, organiser_id')
                .eq('id', eventId)
                .single();

            if (eventErr || !event) {
                return { ok: false, status: 404, error: 'Event not found.' };
            }

            if (String(event.status || 'published').toLowerCase() !== 'published') {
                return { ok: false, status: 400, error: 'This event is not currently open for registration.' };
            }

            if (event.type !== 'paid' || Number(event.price) < 1) {
                return { ok: false, status: 400, error: 'This event does not require a paid order.' };
            }

            const now = nowProvider();
            if (event.registration_deadline && new Date(event.registration_deadline).getTime() < now.getTime()) {
                return { ok: false, status: 400, error: 'Registration deadline has passed.' };
            }

            const maxParticipants = Number(event.max_participants) || 0;
            const currentRegistrations = Number(event.current_registrations) || 0;
            if (maxParticipants > 0 && currentRegistrations >= maxParticipants) {
                return { ok: false, status: 409, error: 'Event is full.' };
            }

            const { data: existingReg } = await supabaseAdmin
                .from('registrations')
                .select('id, status')
                .eq('event_id', event.id)
                .eq('student_id', userId)
                .maybeSingle();

            if (existingReg && existingReg.status !== 'cancelled') {
                return { ok: false, status: 409, error: 'You are already registered for this event.' };
            }

            const amountPaise = Math.round(Number(event.price) * 100);
            const receipt = `ceh_${String(event.id).replace(/-/g, '').slice(0, 12)}_${Date.now().toString(36)}`;

            const rzpOrder = await razorpayClient.createOrder({
                amountPaise,
                currency: 'INR',
                receipt,
                notes: {
                    event_id: String(event.id),
                    student_id: String(userId)
                }
            });

            const { data: orderRow, error: orderInsertErr } = await supabaseAdmin
                .from('payment_orders')
                .insert([{
                    event_id: event.id,
                    student_id: userId,
                    organiser_id: event.organiser_id,
                    razorpay_order_id: rzpOrder.id,
                    amount_paise: amountPaise,
                    currency: rzpOrder.currency || 'INR',
                    status: 'created'
                }])
                .select()
                .single();

            if (orderInsertErr) {
                return { ok: false, status: 500, error: orderInsertErr.message };
            }

            await writeAudit(supabaseAdmin, {
                eventId: event.id,
                studentId: userId,
                action: 'PAYMENT_INITIATED',
                details: {
                    razorpay_order_id: rzpOrder.id,
                    amount_paise: amountPaise,
                    currency: 'INR'
                }
            });

            return {
                ok: true,
                status: 201,
                order: {
                    id: orderRow.id,
                    razorpayOrderId: rzpOrder.id,
                    amountPaise,
                    currency: rzpOrder.currency || 'INR',
                    keyId: razorpayClient.keyId,
                    eventTitle: event.title,
                    prefill: {
                        name: profile.name || '',
                        email: profile.email || ''
                    }
                }
            };
        },

        async verifyPayment({ userId, razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
            if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
                return { ok: false, status: 400, error: 'Missing Razorpay verification fields.' };
            }

            const { data: order, error: orderErr } = await supabaseAdmin
                .from('payment_orders')
                .select('*')
                .eq('razorpay_order_id', razorpayOrderId)
                .maybeSingle();

            if (orderErr || !order) {
                return { ok: false, status: 404, error: 'Payment order not found.' };
            }

            if (order.student_id !== userId) {
                return { ok: false, status: 403, error: 'Payment order does not belong to the signed-in student.' };
            }

            const valid = verifyPaymentSignature({
                orderId: razorpayOrderId,
                paymentId: razorpayPaymentId,
                signature: razorpaySignature,
                keySecret: config.razorpayKeySecret
            });

            if (!valid) {
                await supabaseAdmin
                    .from('payment_orders')
                    .update({
                        status: 'failed',
                        failure_reason: 'Invalid Razorpay signature',
                        updated_at: nowProvider().toISOString()
                    })
                    .eq('id', order.id)
                    .eq('status', 'created');

                await writeAudit(supabaseAdmin, {
                    eventId: order.event_id,
                    studentId: userId,
                    action: 'PAYMENT_SIGNATURE_INVALID',
                    details: {
                        razorpay_order_id: razorpayOrderId,
                        razorpay_payment_id: razorpayPaymentId
                    }
                });

                return { ok: false, status: 400, error: 'Payment signature verification failed.' };
            }

            return confirmPaidRegistration({
                order,
                paymentId: razorpayPaymentId,
                signature: razorpaySignature,
                source: 'client_verify'
            });
        },

        async handleRazorpayWebhook({ rawBody, signature }) {
            if (!config.razorpayWebhookSecret) {
                return { ok: false, status: 503, error: 'Webhook secret is not configured.' };
            }

            const valid = verifyWebhookSignature({
                rawBody,
                signature,
                webhookSecret: config.razorpayWebhookSecret
            });

            if (!valid) {
                return { ok: false, status: 400, error: 'Invalid webhook signature.' };
            }

            let payload;
            try {
                payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
            } catch {
                return { ok: false, status: 400, error: 'Malformed webhook JSON payload.' };
            }

            const eventType = payload?.event;
            const paymentEntity = payload?.payload?.payment?.entity;
            const refundEntity = payload?.payload?.refund?.entity;

            if (eventType === 'payment.captured' && paymentEntity?.order_id && paymentEntity?.id) {
                const { data: order } = await supabaseAdmin
                    .from('payment_orders')
                    .select('*')
                    .eq('razorpay_order_id', paymentEntity.order_id)
                    .maybeSingle();

                if (!order) {
                    return { ok: true, status: 200, ignored: true };
                }

                return confirmPaidRegistration({
                    order,
                    paymentId: paymentEntity.id,
                    source: 'webhook'
                });
            }

            if (eventType === 'payment.failed' && paymentEntity?.order_id) {
                const { data: order } = await supabaseAdmin
                    .from('payment_orders')
                    .select('*')
                    .eq('razorpay_order_id', paymentEntity.order_id)
                    .maybeSingle();

                if (order && order.status === 'created') {
                    await supabaseAdmin
                        .from('payment_orders')
                        .update({
                            status: 'failed',
                            razorpay_payment_id: paymentEntity.id || null,
                            failure_reason: paymentEntity.error_description || 'Payment failed',
                            updated_at: nowProvider().toISOString()
                        })
                        .eq('id', order.id);

                    await writeAudit(supabaseAdmin, {
                        eventId: order.event_id,
                        studentId: order.student_id,
                        action: 'PAYMENT_FAILED',
                        details: {
                            razorpay_order_id: order.razorpay_order_id,
                            razorpay_payment_id: paymentEntity.id || null,
                            reason: paymentEntity.error_description || 'Payment failed'
                        }
                    });
                }

                return { ok: true, status: 200 };
            }

            if (eventType === 'refund.processed' && refundEntity?.payment_id) {
                const { data: order } = await supabaseAdmin
                    .from('payment_orders')
                    .select('*')
                    .eq('razorpay_payment_id', refundEntity.payment_id)
                    .maybeSingle();

                if (order) {
                    await supabaseAdmin
                        .from('payment_orders')
                        .update({
                            status: 'refunded',
                            refund_id: refundEntity.id || order.refund_id,
                            updated_at: nowProvider().toISOString()
                        })
                        .eq('id', order.id);

                    await supabaseAdmin
                        .from('payout_ledger')
                        .update({ settlement_status: 'reversed' })
                        .eq('order_id', order.id);
                }

                return { ok: true, status: 200 };
            }

            return { ok: true, status: 200, ignored: true };
        },

        async withdrawAndRefundPaidRegistration({ userId, eventId }) {
            if (!eventId) {
                return { ok: false, status: 400, error: 'eventId is required.' };
            }

            const { data: registration, error: regErr } = await supabaseAdmin
                .from('registrations')
                .select('*')
                .eq('event_id', eventId)
                .eq('student_id', userId)
                .maybeSingle();

            if (regErr || !registration) {
                return { ok: false, status: 404, error: 'Registration not found.' };
            }

            const { data: event } = await supabaseAdmin
                .from('events')
                .select('id, title, date')
                .eq('id', eventId)
                .maybeSingle();

            const todayStr = nowProvider().toISOString().slice(0, 10);
            if (event?.date && event.date < todayStr) {
                return { ok: false, status: 400, error: 'Refunds are closed for events that have already started or concluded.' };
            }

            let order = null;
            if (registration.order_id) {
                const { data } = await supabaseAdmin
                    .from('payment_orders')
                    .select('*')
                    .eq('id', registration.order_id)
                    .maybeSingle();
                order = data;
            } else if (registration.payment_id) {
                const { data } = await supabaseAdmin
                    .from('payment_orders')
                    .select('*')
                    .eq('razorpay_payment_id', registration.payment_id)
                    .maybeSingle();
                order = data;
            }

            const paymentId = order?.razorpay_payment_id || registration.payment_id;
            const amountPaise = order?.amount_paise || Math.round((Number(registration.amount_paid) || 0) * 100);

            if (!paymentId || amountPaise < 100) {
                return { ok: false, status: 400, error: 'No refundable Razorpay payment record found for this registration.' };
            }

            const refund = await razorpayClient.createRefund({
                paymentId,
                amountPaise,
                notes: { event_id: String(eventId), student_id: String(userId), reason: 'student_withdrawal' }
            });

            if (order) {
                await supabaseAdmin
                    .from('payment_orders')
                    .update({
                        status: 'refunded',
                        refund_id: refund?.id || null,
                        updated_at: nowProvider().toISOString()
                    })
                    .eq('id', order.id);

                await supabaseAdmin
                    .from('payout_ledger')
                    .update({ settlement_status: 'reversed' })
                    .eq('order_id', order.id);
            }

            const { error: deleteErr } = await supabaseAdmin
                .from('registrations')
                .delete()
                .eq('id', registration.id);

            if (deleteErr) {
                return { ok: false, status: 500, error: deleteErr.message };
            }

            await writeAudit(supabaseAdmin, {
                eventId,
                studentId: userId,
                action: 'WITHDRAWN_REFUNDED',
                details: {
                    payment_id: paymentId,
                    refund_id: refund?.id || null,
                    amount_paise: amountPaise
                }
            });

            await writeNotification(supabaseAdmin, {
                eventId,
                recipientId: userId,
                type: 'warning',
                title: 'Registration Withdrawn & Refund Initiated',
                message: `Your registration for ${event?.title || 'the event'} was cancelled and refund ${refund?.id || ''} has been initiated.`
            });

            return {
                ok: true,
                status: 200,
                refundId: refund?.id || null,
                amountRefunded: Number((amountPaise / 100).toFixed(2))
            };
        },

        async cancelEventAndRefund({ userId, eventId }) {
            if (!eventId) {
                return { ok: false, status: 400, error: 'eventId is required.' };
            }

            const { data: event, error: eventErr } = await supabaseAdmin
                .from('events')
                .select('id, title, organiser_id, status, type, price')
                .eq('id', eventId)
                .single();

            if (eventErr || !event) {
                return { ok: false, status: 404, error: 'Event not found.' };
            }

            if (event.organiser_id !== userId) {
                return { ok: false, status: 403, error: 'Only the event organiser can cancel this event.' };
            }

            if (String(event.status || '').toLowerCase() === 'cancelled') {
                return { ok: true, status: 200, alreadyCancelled: true, refundedCount: 0, notifiedCount: 0 };
            }

            const { data: registrations } = await supabaseAdmin
                .from('registrations')
                .select('*')
                .eq('event_id', eventId);

            const activeRegistrations = (registrations || []).filter((r) => r.status !== 'cancelled');
            const paidRegistrations = activeRegistrations.filter(
                (r) => r.payment_status === 'completed' && r.payment_id && (Number(r.amount_paid) > 0 || r.order_id)
            );

            if (paidRegistrations.length > 0 && !razorpayClient) {
                return {
                    ok: false,
                    status: 503,
                    error: 'Razorpay credentials are required on the payment server to refund paid attendees.'
                };
            }

            let refundedCount = 0;
            const failedRefunds = [];

            for (const reg of paidRegistrations) {
                let order = null;
                if (reg.order_id) {
                    const { data } = await supabaseAdmin
                        .from('payment_orders')
                        .select('*')
                        .eq('id', reg.order_id)
                        .maybeSingle();
                    order = data;
                } else if (reg.payment_id) {
                    const { data } = await supabaseAdmin
                        .from('payment_orders')
                        .select('*')
                        .eq('razorpay_payment_id', reg.payment_id)
                        .maybeSingle();
                    order = data;
                }

                const amountPaise = order?.amount_paise || Math.round((Number(reg.amount_paid) || Number(event.price) || 0) * 100);
                if (amountPaise < 100) continue;

                try {
                    const refund = await razorpayClient.createRefund({
                        paymentId: reg.payment_id,
                        amountPaise,
                        notes: { event_id: String(eventId), reason: 'organiser_cancelled_event' }
                    });
                    refundedCount += 1;

                    if (order) {
                        await supabaseAdmin
                            .from('payment_orders')
                            .update({
                                status: 'refunded',
                                refund_id: refund?.id || null,
                                updated_at: nowProvider().toISOString()
                            })
                            .eq('id', order.id);

                        await supabaseAdmin
                            .from('payout_ledger')
                            .update({ settlement_status: 'reversed' })
                            .eq('order_id', order.id);
                    }

                    await writeAudit(supabaseAdmin, {
                        eventId,
                        studentId: reg.student_id,
                        action: 'EVENT_CANCELLED_REFUNDED',
                        details: {
                            payment_id: reg.payment_id,
                            refund_id: refund?.id || null,
                            amount_paise: amountPaise
                        }
                    });
                } catch (refundErr) {
                    failedRefunds.push({ studentId: reg.student_id, error: refundErr?.message || 'Refund failed' });
                }
            }

            await supabaseAdmin
                .from('events')
                .update({ status: 'cancelled' })
                .eq('id', eventId);

            for (const reg of activeRegistrations) {
                await supabaseAdmin
                    .from('registrations')
                    .update({ status: 'cancelled' })
                    .eq('id', reg.id);

                await writeNotification(supabaseAdmin, {
                    eventId,
                    recipientId: reg.student_id,
                    type: 'critical',
                    title: 'Event Cancelled',
                    message: reg.payment_status === 'completed' && reg.payment_id
                        ? `"${event.title}" has been cancelled by the organiser. A full refund has been initiated.`
                        : `"${event.title}" has been cancelled by the organiser.`
                });
            }

            return {
                ok: true,
                status: 200,
                refundedCount,
                notifiedCount: activeRegistrations.length,
                failedRefunds
            };
        },

        async getOrganiserPayoutSummary({ userId }) {
            const [{ data: payoutAccount }, { data: ledgerRows, error: ledgerErr }] = await Promise.all([
                supabaseAdmin
                    .from('organiser_payout_accounts')
                    .select('profile_id, payout_method, account_holder_name, upi_id, bank_name, bank_account_number, account_number_last4, ifsc_code, verification_status, updated_at')
                    .eq('profile_id', userId)
                    .maybeSingle(),
                supabaseAdmin
                    .from('payout_ledger')
                    .select('id, event_id, gross_amount_paise, platform_fee_paise, net_amount_paise, settlement_status, settled_at, created_at')
                    .eq('organiser_id', userId)
                    .order('created_at', { ascending: false })
            ]);

            if (ledgerErr) {
                return { ok: false, status: 500, error: ledgerErr.message };
            }

            const rows = ledgerRows || [];
            const totals = rows.reduce((acc, row) => {
                if (row.settlement_status === 'reversed') {
                    acc.reversedPaise += row.gross_amount_paise || 0;
                    return acc;
                }
                acc.grossPaise += row.gross_amount_paise || 0;
                acc.netPaise += row.net_amount_paise || 0;
                if (row.settlement_status === 'settled') {
                    acc.settledPaise += row.net_amount_paise || 0;
                } else {
                    acc.pendingPaise += row.net_amount_paise || 0;
                }
                return acc;
            }, {
                grossPaise: 0,
                netPaise: 0,
                pendingPaise: 0,
                settledPaise: 0,
                reversedPaise: 0
            });

            const safeAccount = payoutAccount ? {
                payoutMethod: payoutAccount.payout_method,
                accountHolderName: payoutAccount.account_holder_name,
                upiId: payoutAccount.upi_id,
                bankName: payoutAccount.bank_name,
                maskedAccountNumber: payoutAccount.account_number_last4
                    ? `****${payoutAccount.account_number_last4}`
                    : maskAccountNumber(payoutAccount.bank_account_number),
                ifscCode: payoutAccount.ifsc_code,
                verificationStatus: payoutAccount.verification_status,
                updatedAt: payoutAccount.updated_at
            } : null;

            return {
                ok: true,
                status: 200,
                payoutAccount: safeAccount,
                totals: {
                    grossRupees: Number((totals.grossPaise / 100).toFixed(2)),
                    netRupees: Number((totals.netPaise / 100).toFixed(2)),
                    pendingRupees: Number((totals.pendingPaise / 100).toFixed(2)),
                    settledRupees: Number((totals.settledPaise / 100).toFixed(2)),
                    reversedRupees: Number((totals.reversedPaise / 100).toFixed(2))
                },
                ledger: rows
            };
        }
    };
}
