import test from 'node:test';
import assert from 'node:assert/strict';
import {
    calculateEventRevenue,
    formatEventPrice,
    formatEventRevenue,
    isPaidEvent
} from '../src/utils/eventRevenue.js';
import {
    buildUpiPaymentUri,
    isValidUpiId,
    submitDirectUpiRegistration,
    validatePayoutAccountForm,
    validateUtrNumber
} from '../src/utils/eventPayments.js';

test('eventRevenue helpers distinguish free and paid events accurately', () => {
    const freeEvent = { type: 'free', price: 0, current_registrations: 25 };
    const paidEvent = { type: 'paid', price: 250, current_registrations: 12 };

    assert.equal(isPaidEvent(freeEvent), false);
    assert.equal(isPaidEvent(paidEvent), true);
    assert.equal(calculateEventRevenue(freeEvent), 0);
    assert.equal(calculateEventRevenue(paidEvent), 3000);
    assert.equal(formatEventPrice(freeEvent), 'Free');
    assert.equal(formatEventPrice(paidEvent), 'Rs. 250');
    assert.equal(formatEventRevenue(freeEvent), 'Free Event');
    assert.equal(formatEventRevenue(paidEvent), 'Rs. 3,000');
});

test('validatePayoutAccountForm validates UPI and bank transfer fields strictly', () => {
    const badUpi = validatePayoutAccountForm({
        payoutMethod: 'upi',
        accountHolderName: 'Coding Club',
        upiId: 'invalid-upi'
    });
    assert.equal(badUpi.valid, false);

    const goodUpi = validatePayoutAccountForm({
        payoutMethod: 'upi',
        accountHolderName: 'Coding Club',
        upiId: 'codingclub@okicici'
    });
    assert.equal(goodUpi.valid, true);
    assert.equal(goodUpi.record.upi_id, 'codingclub@okicici');

    const badIfsc = validatePayoutAccountForm({
        payoutMethod: 'bank_transfer',
        accountHolderName: 'Robotics Society',
        bankName: 'SBI',
        bankAccountNumber: '12345678901',
        ifscCode: 'BADIFSC'
    });
    assert.equal(badIfsc.valid, false);

    const goodBank = validatePayoutAccountForm({
        payoutMethod: 'bank_transfer',
        accountHolderName: 'Robotics Society',
        bankName: 'State Bank of India',
        bankAccountNumber: '123456789012',
        ifscCode: 'sbin0001234'
    });
    assert.equal(goodBank.valid, true);
    assert.equal(goodBank.record.account_number_last4, '9012');
    assert.equal(goodBank.record.ifsc_code, 'SBIN0001234');
});

test('Direct UPI helpers validate UPI ID, UTR format, and generate standard upi://pay URI', () => {
    assert.equal(isValidUpiId('clubpoc@okicici'), true);
    assert.equal(isValidUpiId('bad-upi'), false);

    assert.equal(validateUtrNumber('4321 9876 5432').cleanUtr, '432198765432');
    assert.equal(validateUtrNumber('123').valid, false);

    const uri = buildUpiPaymentUri({
        upiId: 'clubpoc@okicici',
        payeeName: 'Tech Club POC',
        amount: 500,
        note: 'Hackathon 2026'
    });
    assert.match(uri, /^upi:\/\/pay\?/);
    assert.match(uri, /pa=clubpoc%40okicici/);
    assert.match(uri, /am=500\.00/);
    assert.match(uri, /cu=INR/);
});

test('submitDirectUpiRegistration inserts pending payment with UTR and writes audit', async () => {
    const registrations = [];
    const audits = [];
    const mockSupabase = {
        from(table) {
            if (table === 'registrations') {
                return {
                    insert(rows) {
                        registrations.push(...rows);
                        return {
                            select: () => ({
                                single: async () => ({ data: rows[0], error: null })
                            })
                        };
                    }
                };
            }
            if (table === 'registration_audit') {
                return {
                    async insert(rows) {
                        audits.push(...rows);
                        return { data: rows, error: null };
                    }
                };
            }
            throw new Error(`Unexpected table: ${table}`);
        }
    };

    const res = await submitDirectUpiRegistration(mockSupabase, {
        event: {
            id: 'evt-500',
            title: 'AI Summit',
            type: 'paid',
            price: 500,
            max_participants: 100,
            current_registrations: 5,
            registration_deadline: '2099-01-01T00:00:00Z'
        },
        userId: 'stu-1',
        utrNumber: '432198765432',
        registeredEventIds: [],
        now: new Date('2026-12-01T00:00:00Z')
    });

    assert.equal(res.ok, true);
    assert.equal(res.utr, '432198765432');
    assert.equal(registrations[0].payment_status, 'pending');
    assert.equal(registrations[0].payment_id, '432198765432');
    assert.equal(registrations[0].amount_paid, 500);
    assert.equal(audits[0].action, 'PAYMENT_UTR_SUBMITTED');
});
