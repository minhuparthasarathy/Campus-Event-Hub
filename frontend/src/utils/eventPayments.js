import { getRegistrationBlockReason, recordRegistrationAudit } from './studentRegistrations.js';

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export function getPaymentApiBaseUrl() {
    const configured = typeof import.meta !== 'undefined' && import.meta.env
        ? import.meta.env.VITE_PAYMENT_API_URL
        : '';
    return String(configured || '').trim().replace(/\/+$/, '');
}

export function loadRazorpayCheckoutScript() {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return Promise.resolve(false);
    }
    if (window.Razorpay) {
        return Promise.resolve(true);
    }

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existing) {
        return new Promise((resolve) => {
            existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
            existing.addEventListener('error', () => resolve(false), { once: true });
        });
    }

    return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = RAZORPAY_SCRIPT_URL;
        script.async = true;
        script.onload = () => resolve(Boolean(window.Razorpay));
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
}

async function getBearerToken(supabaseClient) {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error || !data?.session?.access_token) {
        return null;
    }
    return data.session.access_token;
}

async function callPaymentApi(path, { method = 'POST', token, body } = {}) {
    const url = `${getPaymentApiBaseUrl()}${path}`;
    const response = await fetch(url, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.ok === false) {
        const message = data?.error || `Payment service request failed (${response.status})`;
        const error = new Error(message);
        error.status = response.status;
        error.payload = data;
        throw error;
    }
    return data;
}

export function isValidUpiId(upiId) {
    const clean = String(upiId || '').trim();
    return /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/.test(clean);
}

export function validateUtrNumber(utr) {
    const clean = String(utr || '').trim().replace(/\s+/g, '');
    if (!clean) {
        return { valid: false, error: 'Enter the UPI Transaction ID / UTR number after paying.' };
    }
    if (!/^[A-Za-z0-9]{8,32}$/.test(clean)) {
        return { valid: false, error: 'Transaction ID / UTR must be 8 to 32 alphanumeric characters (e.g., 12-digit UTR).' };
    }
    return { valid: true, cleanUtr: clean };
}

export function buildUpiPaymentUri({ upiId, payeeName, amount, note }) {
    const cleanUpi = String(upiId || '').trim();
    const cleanName = String(payeeName || 'Campus Event POC').trim().slice(0, 60);
    const numericAmount = Number(amount);
    const formattedAmount = Number.isFinite(numericAmount) && numericAmount > 0
        ? numericAmount.toFixed(2)
        : '0.00';
    const cleanNote = String(note || 'Campus Event Registration').trim().slice(0, 80);

    const params = new URLSearchParams({
        pa: cleanUpi,
        pn: cleanName,
        am: formattedAmount,
        cu: 'INR',
        tn: cleanNote
    });
    return `upi://pay?${params.toString()}`;
}

export async function submitDirectUpiRegistration(
    supabaseClient,
    { event, userId, utrNumber, proofFile = null, registeredEventIds = [], now = new Date() }
) {
    if (!userId) {
        return { ok: false, reason: 'UNAUTHENTICATED' };
    }

    const blockReason = getRegistrationBlockReason(event, now);
    if (blockReason) {
        await recordRegistrationAudit(supabaseClient, {
            eventId: event.id,
            studentId: userId,
            action: 'REGISTRATION_BLOCKED',
            details: {
                reason: blockReason,
                current_registrations: event.current_registrations,
                max_participants: event.max_participants,
                registration_deadline: event.registration_deadline
            }
        });
        return { ok: false, reason: blockReason };
    }

    const alreadyRegistered = registeredEventIds.some((id) => String(id) === String(event.id));
    if (alreadyRegistered) {
        return { ok: false, reason: 'DUPLICATE' };
    }

    const utrCheck = validateUtrNumber(utrNumber);
    if (!utrCheck.valid) {
        return { ok: false, reason: 'INVALID_UTR', error: new Error(utrCheck.error) };
    }

    let proofPath = null;
    if (proofFile) {
        const extension = String(proofFile.name || 'proof.webp').split('.').pop() || 'webp';
        const objectPath = `${userId}/${event.id}-${Date.now()}.${extension}`;
        const { error: uploadErr } = await supabaseClient.storage
            .from('payment-proofs')
            .upload(objectPath, proofFile);

        if (uploadErr) {
            return {
                ok: false,
                reason: 'PROOF_UPLOAD_ERROR',
                error: new Error('Failed to upload payment screenshot: ' + uploadErr.message)
            };
        }
        proofPath = objectPath;
    }

    const amountPaid = Number(event.price) || 0;
    const { data, error } = await supabaseClient
        .from('registrations')
        .insert([{
            event_id: event.id,
            student_id: userId,
            payment_id: utrCheck.cleanUtr,
            payment_status: 'pending',
            amount_paid: amountPaid,
            ...(proofPath ? { payment_proof_url: proofPath } : {}),
            status: 'active'
        }])
        .select()
        .single();

    if (error) {
        const msg = String(error.message || '');
        const isDuplicateUtr = msg.toLowerCase().includes('unique_utr')
            || msg.toLowerCase().includes('payment_id');
        const friendlyError = isDuplicateUtr
            ? new Error('This UPI Transaction ID (UTR) has already been submitted for this event.')
            : error;

        await recordRegistrationAudit(supabaseClient, {
            eventId: event.id,
            studentId: userId,
            action: 'PAYMENT_UTR_FAILED',
            details: {
                error: friendlyError.message,
                utr: utrCheck.cleanUtr
            }
        });
        return { ok: false, reason: 'INSERT_ERROR', error: friendlyError };
    }

    await recordRegistrationAudit(supabaseClient, {
        eventId: event.id,
        studentId: userId,
        action: 'PAYMENT_UTR_SUBMITTED',
        details: {
            utr: utrCheck.cleanUtr,
            amount_paid: amountPaid,
            has_proof: Boolean(proofPath)
        }
    });

    return {
        ok: true,
        registration: data,
        utr: utrCheck.cleanUtr,
        amountPaid
    };
}

export function validatePayoutAccountForm({
    payoutMethod,
    accountHolderName,
    upiId,
    bankName,
    bankAccountNumber,
    ifscCode
}) {
    const cleanHolder = String(accountHolderName || '').trim();
    if (cleanHolder.length < 3) {
        return { valid: false, error: 'Account holder or club name must be at least 3 characters.' };
    }

    if (payoutMethod === 'upi') {
        const cleanUpi = String(upiId || '').trim();
        if (!/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/.test(cleanUpi)) {
            return { valid: false, error: 'Enter a valid UPI ID (e.g., clubname@okicici).' };
        }
        return {
            valid: true,
            record: {
                payout_method: 'upi',
                account_holder_name: cleanHolder,
                upi_id: cleanUpi,
                bank_name: null,
                bank_account_number: null,
                account_number_last4: null,
                ifsc_code: null
            }
        };
    }

    if (payoutMethod === 'bank_transfer') {
        const cleanBank = String(bankName || '').trim();
        const cleanAcct = String(bankAccountNumber || '').replace(/\s+/g, '');
        const cleanIfsc = String(ifscCode || '').trim().toUpperCase();

        if (cleanBank.length < 2) {
            return { valid: false, error: 'Enter your bank name.' };
        }
        if (!/^\d{9,18}$/.test(cleanAcct)) {
            return { valid: false, error: 'Bank account number must contain 9 to 18 digits.' };
        }
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
            return { valid: false, error: 'Enter a valid 11-character IFSC code (e.g., SBIN0001234).' };
        }
        return {
            valid: true,
            record: {
                payout_method: 'bank_transfer',
                account_holder_name: cleanHolder,
                upi_id: null,
                bank_name: cleanBank,
                bank_account_number: cleanAcct,
                account_number_last4: cleanAcct.slice(-4),
                ifsc_code: cleanIfsc
            }
        };
    }

    return { valid: false, error: 'Select a valid payout method (UPI or Bank Transfer).' };
}

export async function registerStudentForPaidEvent(
    supabaseClient,
    { event, userId, registeredEventIds = [], now = new Date(), prefill = {} }
) {
    if (!userId) {
        return { ok: false, reason: 'UNAUTHENTICATED' };
    }

    const blockReason = getRegistrationBlockReason(event, now);
    if (blockReason) {
        await recordRegistrationAudit(supabaseClient, {
            eventId: event.id,
            studentId: userId,
            action: 'REGISTRATION_BLOCKED',
            details: {
                reason: blockReason,
                current_registrations: event.current_registrations,
                max_participants: event.max_participants,
                registration_deadline: event.registration_deadline
            }
        });
        return { ok: false, reason: blockReason };
    }

    const alreadyRegistered = registeredEventIds.some((id) => String(id) === String(event.id));
    if (alreadyRegistered) {
        return { ok: false, reason: 'DUPLICATE' };
    }

    const token = await getBearerToken(supabaseClient);
    if (!token) {
        return { ok: false, reason: 'UNAUTHENTICATED' };
    }

    let orderResponse;
    try {
        orderResponse = await callPaymentApi('/api/payments/create-order', {
            token,
            body: { eventId: event.id }
        });
    } catch (err) {
        return { ok: false, reason: 'ORDER_ERROR', error: err };
    }

    const scriptLoaded = await loadRazorpayCheckoutScript();
    if (!scriptLoaded) {
        return {
            ok: false,
            reason: 'SCRIPT_LOAD_ERROR',
            error: new Error('Unable to load Razorpay Checkout. Check your internet connection and try again.')
        };
    }

    const { order } = orderResponse;

    return new Promise((resolve) => {
        let settled = false;
        const finish = (outcome) => {
            if (settled) return;
            settled = true;
            resolve(outcome);
        };

        const rzp = new window.Razorpay({
            key: order.keyId,
            amount: order.amountPaise,
            currency: order.currency || 'INR',
            name: 'Campus Event Hub',
            description: `Ticket for ${order.eventTitle || event.title}`,
            order_id: order.razorpayOrderId,
            prefill: {
                name: prefill.name || order.prefill?.name || '',
                email: prefill.email || order.prefill?.email || ''
            },
            theme: {
                color: '#8B5CF6'
            },
            modal: {
                ondismiss: () => finish({ ok: false, reason: 'CANCELLED' })
            },
            handler: async (response) => {
                try {
                    const verifyResult = await callPaymentApi('/api/payments/verify', {
                        token,
                        body: {
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature
                        }
                    });
                    finish({
                        ok: true,
                        paymentId: verifyResult.paymentId || response.razorpay_payment_id,
                        amountPaid: verifyResult.amountPaid
                    });
                } catch (verifyErr) {
                    finish({
                        ok: false,
                        reason: verifyErr?.payload?.refunded ? 'REFUNDED_CAPACITY' : 'VERIFY_ERROR',
                        error: verifyErr
                    });
                }
            }
        });

        rzp.on('payment.failed', (failureResponse) => {
            const desc = failureResponse?.error?.description || 'Payment failed in checkout.';
            finish({ ok: false, reason: 'PAYMENT_FAILED', error: new Error(desc) });
        });

        rzp.open();
    });
}

export async function withdrawPaidRegistration(supabaseClient, { eventId }) {
    const token = await getBearerToken(supabaseClient);
    if (!token) {
        return { ok: false, error: new Error('Authentication session expired. Please log in again.') };
    }

    try {
        const result = await callPaymentApi('/api/payments/withdraw-paid', {
            token,
            body: { eventId }
        });
        return {
            ok: true,
            refundId: result.refundId,
            amountRefunded: result.amountRefunded
        };
    } catch (err) {
        return { ok: false, error: err };
    }
}

export async function fetchOrganiserPayoutSummary(supabaseClient) {
    const token = await getBearerToken(supabaseClient);
    if (!token) {
        return null;
    }

    return callPaymentApi('/api/payments/payout-summary', {
        method: 'GET',
        token
    });
}

export async function cancelEventWithRefunds(supabaseClient, { eventId }) {
    const token = await getBearerToken(supabaseClient);
    if (!token) {
        return { ok: false, error: new Error('Authentication session expired. Please log in again.') };
    }

    try {
        const result = await callPaymentApi('/api/payments/cancel-event', {
            token,
            body: { eventId }
        });
        return { ok: true, ...result };
    } catch (err) {
        return { ok: false, error: err };
    }
}
