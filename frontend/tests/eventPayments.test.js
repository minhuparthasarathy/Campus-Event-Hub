import test from 'node:test';
import assert from 'node:assert/strict';
import {
    calculateEventRevenue,
    formatEventPrice,
    formatEventRevenue,
    isPaidEvent
} from '../src/utils/eventRevenue.js';
import { validatePayoutAccountForm } from '../src/utils/eventPayments.js';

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
