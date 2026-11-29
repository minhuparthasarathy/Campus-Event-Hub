import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    VALID_PAYMENT_STATUSES,
    getRegistrationBlockReason,
    isActiveRegistration,
    registerStudentForFreeEvent,
    withdrawStudentRegistration
} from '../src/utils/studentRegistrations.js';

const REPO_ROOT = resolve(import.meta.dirname, '..', '..');

function createRegistrationSupabaseMock({
    allowedPaymentStatuses = VALID_PAYMENT_STATUSES,
    allowNullPaymentStatus = true,
    insertError = null
} = {}) {
    const registrations = [];
    const audits = [];

    return {
        registrations,
        audits,
        from(tableName) {
            if (tableName === 'registrations') {
                return {
                    async insert(rows) {
                        if (insertError) {
                            return { data: null, error: insertError };
                        }
                        for (const row of rows) {
                            if (row.payment_status === null || row.payment_status === undefined) {
                                if (!allowNullPaymentStatus) {
                                    return {
                                        data: null,
                                        error: { message: 'null value in column "payment_status" violates not-null constraint' }
                                    };
                                }
                            } else if (!allowedPaymentStatuses.includes(row.payment_status)) {
                                return {
                                    data: null,
                                    error: {
                                        message: 'new row for relation "registrations" violates check constraint "registrations_payment_status_check"'
                                    }
                                };
                            }
                            registrations.push(row);
                        }
                        return { data: rows, error: null };
                    },
                    delete() {
                        const filters = {};
                        const builder = {
                            eq(col, val) {
                                filters[col] = val;
                                if ('event_id' in filters && 'student_id' in filters) {
                                    return Promise.resolve().then(() => {
                                        for (let i = registrations.length - 1; i >= 0; i -= 1) {
                                            if (
                                                registrations[i].event_id === filters.event_id
                                                && registrations[i].student_id === filters.student_id
                                            ) {
                                                registrations.splice(i, 1);
                                            }
                                        }
                                        return { data: null, error: null };
                                    });
                                }
                                return builder;
                            }
                        };
                        return builder;
                    }
                };
            }

            if (tableName === 'registration_audit') {
                return {
                    async insert(rows) {
                        audits.push(...rows);
                        return { data: rows, error: null };
                    }
                };
            }

            throw new Error(`Unexpected table access: ${tableName}`);
        }
    };
}

test('schema.sql and free registration migrations permit free, legacy statuses, and NULL payment_status without destructive SQL', () => {
    const schemaSql = readFileSync(resolve(REPO_ROOT, 'backend', 'schema.sql'), 'utf8');
    const dedicatedSql = readFileSync(
        resolve(REPO_ROOT, 'backend', 'registrations_free_payment_status_migration.sql'),
        'utf8'
    );
    const freeEventsSql = readFileSync(
        resolve(REPO_ROOT, 'backend', 'free_events_migration.sql'),
        'utf8'
    );

    const expectedClause = /payment_status\s+in\s*\(\s*'pending'\s*,\s*'completed'\s*,\s*'failed'\s*,\s*'free'\s*\)\s+or\s+payment_status\s+is\s+null/i;
    assert.match(schemaSql, expectedClause);
    assert.match(dedicatedSql, expectedClause);
    assert.match(freeEventsSql, expectedClause);

    assert.match(dedicatedSql, /to_regclass\('public\.registrations'\)\s+is\s+null/i);
    assert.match(dedicatedSql, /column_name\s*=\s*'payment_status'/i);
    assert.doesNotMatch(dedicatedSql, /\bdelete\s+from\s+public\.registrations/i);
    assert.doesNotMatch(dedicatedSql, /set\s+not\s+null/i);
    assert.doesNotMatch(freeEventsSql, /\bdelete\s+from\s+public\.registrations/i);
});

test('isActiveRegistration recognizes free, completed, and legacy NULL statuses while excluding pending, failed, and cancelled', () => {
    assert.equal(isActiveRegistration({ event_id: 'e1', payment_status: 'free', status: 'active' }), true);
    assert.equal(isActiveRegistration({ event_id: 'e2', payment_status: 'completed', status: 'active' }), true);
    assert.equal(isActiveRegistration({ event_id: 'e3', payment_status: null }), true);
    assert.equal(isActiveRegistration({ event_id: 'e4', payment_status: undefined, status: undefined }), true);

    assert.equal(isActiveRegistration({ event_id: 'e5', payment_status: 'pending', status: 'active' }), false);
    assert.equal(isActiveRegistration({ event_id: 'e6', payment_status: 'failed', status: 'active' }), false);
    assert.equal(isActiveRegistration({ event_id: 'e7', payment_status: 'free', status: 'cancelled' }), false);
    assert.equal(isActiveRegistration(null), false);
});

test('registerStudentForFreeEvent inserts payment_status=free and writes REGISTERED audit record', async () => {
    const mock = createRegistrationSupabaseMock();
    const futureEvent = {
        id: 'evt-1',
        title: 'AI Summit',
        max_participants: 100,
        current_registrations: 10,
        registration_deadline: '2099-01-01T00:00:00Z'
    };

    const result = await registerStudentForFreeEvent(mock, {
        event: futureEvent,
        userId: 'stu-1',
        registeredEventIds: [],
        now: new Date('2026-11-29T00:00:00Z')
    });

    assert.equal(result.ok, true);
    assert.deepEqual(mock.registrations, [
        { event_id: 'evt-1', student_id: 'stu-1', payment_status: 'free' }
    ]);
    assert.deepEqual(mock.audits, [
        {
            event_id: 'evt-1',
            student_id: 'stu-1',
            action: 'REGISTERED',
            details: { payment_status: 'free' }
        }
    ]);
});

test('schema accepts historical payment_status values and NULL when nullable', async () => {
    const mock = createRegistrationSupabaseMock({
        allowedPaymentStatuses: ['pending', 'completed', 'failed', 'free'],
        allowNullPaymentStatus: true
    });

    for (const status of ['pending', 'completed', 'failed', 'free', null]) {
        const res = await mock.from('registrations').insert([
            { event_id: `evt-${String(status)}`, student_id: 'stu-1', payment_status: status }
        ]);
        assert.equal(res.error, null, `Expected payment_status=${String(status)} to be accepted`);
    }

    const badRes = await mock.from('registrations').insert([
        { event_id: 'evt-bad', student_id: 'stu-1', payment_status: 'paid' }
    ]);
    assert.match(badRes.error.message, /registrations_payment_status_check/);
});

test('registerStudentForFreeEvent enforces duplicate, deadline, capacity, and constraint failure audit logging cleanly', async () => {
    const futureDeadline = '2099-01-01T00:00:00Z';
    const now = new Date('2026-11-29T00:00:00Z');

    // Duplicate registration blocked cleanly (handles stringified ID comparison)
    const dupMock = createRegistrationSupabaseMock();
    const dupResult = await registerStudentForFreeEvent(dupMock, {
        event: { id: 42, max_participants: 50, current_registrations: 1, registration_deadline: futureDeadline },
        userId: 'stu-1',
        registeredEventIds: ['42'],
        now
    });
    assert.equal(dupResult.ok, false);
    assert.equal(dupResult.reason, 'DUPLICATE');
    assert.equal(dupMock.registrations.length, 0);

    // Expired deadline logs REGISTRATION_BLOCKED audit
    const deadlineMock = createRegistrationSupabaseMock();
    const expiredEvent = {
        id: 'evt-expired',
        max_participants: 50,
        current_registrations: 5,
        registration_deadline: '2026-01-01T00:00:00Z'
    };
    assert.equal(getRegistrationBlockReason(expiredEvent, now), 'DEADLINE');
    const deadlineResult = await registerStudentForFreeEvent(deadlineMock, {
        event: expiredEvent,
        userId: 'stu-1',
        registeredEventIds: [],
        now
    });
    assert.equal(deadlineResult.reason, 'DEADLINE');
    assert.equal(deadlineMock.audits[0].action, 'REGISTRATION_BLOCKED');
    assert.equal(deadlineMock.audits[0].details.reason, 'DEADLINE');

    // Full capacity logs REGISTRATION_BLOCKED audit
    const capMock = createRegistrationSupabaseMock();
    const fullEvent = {
        id: 'evt-full',
        max_participants: 10,
        current_registrations: 10,
        registration_deadline: futureDeadline
    };
    const capResult = await registerStudentForFreeEvent(capMock, {
        event: fullEvent,
        userId: 'stu-1',
        registeredEventIds: [],
        now
    });
    assert.equal(capResult.reason, 'CAPACITY');
    assert.equal(capMock.audits[0].action, 'REGISTRATION_BLOCKED');
    assert.equal(capMock.audits[0].details.reason, 'CAPACITY');

    // DB constraint error logs REGISTRATION_FAILED audit cleanly
    const staleDbMock = createRegistrationSupabaseMock({
        allowedPaymentStatuses: ['pending', 'completed', 'failed']
    });
    const staleResult = await registerStudentForFreeEvent(staleDbMock, {
        event: { id: 'evt-open', max_participants: 50, current_registrations: 5, registration_deadline: futureDeadline },
        userId: 'stu-1',
        registeredEventIds: [],
        now
    });
    assert.equal(staleResult.ok, false);
    assert.equal(staleResult.reason, 'INSERT_ERROR');
    assert.match(staleResult.error.message, /registrations_payment_status_check/);
    assert.equal(staleDbMock.audits[0].action, 'REGISTRATION_FAILED');
    assert.equal(staleDbMock.audits[0].details.type, 'free');
});

test('withdrawStudentRegistration deletes registration row and writes WITHDRAWN audit record', async () => {
    const mock = createRegistrationSupabaseMock();
    await mock.from('registrations').insert([
        { event_id: 'evt-1', student_id: 'stu-1', payment_status: 'free' }
    ]);

    const res = await withdrawStudentRegistration(mock, {
        eventId: 'evt-1',
        userId: 'stu-1'
    });

    assert.equal(res.ok, true);
    assert.equal(mock.registrations.length, 0);
    assert.deepEqual(mock.audits, [
        {
            event_id: 'evt-1',
            student_id: 'stu-1',
            action: 'WITHDRAWN',
            details: {}
        }
    ]);
});
