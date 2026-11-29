import test from 'node:test';
import assert from 'node:assert/strict';
import {
    validateCampusEmail,
    getVerificationRedirectUrl,
    classifySignUpResult,
    signUpWithVerification,
    resendSignupVerification,
    parseAuthCallbackUrl,
    isEmailNotConfirmedError,
    isRateLimitError,
    resolvePostLoginDestination
} from '../src/utils/authVerification.js';

function createSupabaseMock({
    signUpImpl,
    resendImpl,
    signOutImpl,
    tables = {}
} = {}) {
    return {
        auth: {
            signUp: signUpImpl || (async () => ({ data: { user: null, session: null }, error: null })),
            resend: resendImpl || (async () => ({ data: {}, error: null })),
            signOut: signOutImpl || (async () => ({ error: null }))
        },
        from(tableName) {
            const rows = tables[tableName] || [];
            let filterKey = null;
            let filterVal = null;
            const queryBuilder = {
                select() {
                    return queryBuilder;
                },
                eq(key, val) {
                    filterKey = key;
                    filterVal = val;
                    return queryBuilder;
                },
                async maybeSingle() {
                    const match = rows.find((row) => row[filterKey] === filterVal) || null;
                    return { data: match, error: null };
                }
            };
            return queryBuilder;
        }
    };
}

test('validateCampusEmail enforces format and allowed campus domains', () => {
    assert.deepEqual(validateCampusEmail(''), {
        valid: false,
        cleanEmail: '',
        error: 'Enter your email to proceed'
    });
    assert.equal(validateCampusEmail('student@citchennai.net').valid, true);
    assert.equal(validateCampusEmail('  USER@GMAIL.COM ').cleanEmail, 'user@gmail.com');
    assert.equal(validateCampusEmail('organiser@email.com').valid, true);
    assert.equal(validateCampusEmail('invalid@yahoo.com').valid, false);
    assert.equal(validateCampusEmail('not-an-email').valid, false);
});

test('getVerificationRedirectUrl dynamically targets /login on active origin', () => {
    assert.equal(getVerificationRedirectUrl('http://localhost:5173'), 'http://localhost:5173/login');
    assert.equal(getVerificationRedirectUrl('https://campus.example.edu'), 'https://campus.example.edu/login');
});

test('signUpWithVerification sends dynamic emailRedirectTo and student/organiser metadata', async () => {
    const capturedCalls = [];
    const mockSupabase = createSupabaseMock({
        signUpImpl: async (payload) => {
            capturedCalls.push(payload);
            return {
                data: {
                    user: {
                        id: 'user-1',
                        email: payload.email,
                        email_confirmed_at: null,
                        identities: [{ id: 'identity-1' }]
                    },
                    session: null
                },
                error: null
            };
        }
    });

    const studentResult = await signUpWithVerification(mockSupabase, {
        email: 'Student1@citchennai.net',
        password: 'password123',
        name: '  Aarav  ',
        role: 'student',
        origin: 'http://localhost:5173'
    });

    assert.equal(studentResult.status, 'verification_sent');
    assert.equal(capturedCalls[0].email, 'student1@citchennai.net');
    assert.equal(capturedCalls[0].options.emailRedirectTo, 'http://localhost:5173/login');
    assert.deepEqual(capturedCalls[0].options.data, { name: 'Aarav', role: 'student' });

    const organiserResult = await signUpWithVerification(mockSupabase, {
        email: 'club@gmail.com',
        password: 'password123',
        name: 'IEEE Club',
        role: 'organiser',
        origin: 'http://localhost:5173'
    });

    assert.equal(organiserResult.status, 'verification_sent');
    assert.deepEqual(capturedCalls[1].options.data, { name: 'IEEE Club', role: 'organiser' });
});

test('signUpWithVerification returns error status when Supabase returns an error or rejects', async () => {
    const errorSupabase = createSupabaseMock({
        signUpImpl: async () => ({
            data: { user: null, session: null },
            error: { message: 'Email rate limit exceeded', status: 429 }
        })
    });

    const rateResult = await signUpWithVerification(errorSupabase, {
        email: 'test@citchennai.net',
        password: 'password123',
        name: 'Test',
        role: 'student',
        origin: 'http://localhost:5173'
    });
    assert.equal(rateResult.status, 'error');
    assert.match(rateResult.message, /wait/i);

    const networkSupabase = createSupabaseMock({
        signUpImpl: async () => {
            throw new Error('Failed to fetch');
        }
    });
    const networkResult = await signUpWithVerification(networkSupabase, {
        email: 'test@citchennai.net',
        password: 'password123',
        name: 'Test',
        role: 'student',
        origin: 'http://localhost:5173'
    });
    assert.equal(networkResult.status, 'error');
    assert.match(networkResult.message, /network error/i);
});

test('classifySignUpResult detects duplicate/already-confirmed accounts safely without claiming email sent', () => {
    const duplicate = classifySignUpResult({
        data: {
            user: {
                id: 'existing-id',
                email: 'existing@citchennai.net',
                identities: []
            },
            session: null
        },
        error: null
    });

    assert.equal(duplicate.status, 'ambiguous');
    assert.doesNotMatch(duplicate.message, /verification link has been sent/i);
    assert.match(duplicate.message, /if this email is eligible/i);
});

test('resendSignupVerification succeeds with neutral message and handles errors & rate limits', async () => {
    const captured = [];
    const okSupabase = createSupabaseMock({
        resendImpl: async (payload) => {
            captured.push(payload);
            return { data: {}, error: null };
        }
    });

    const success = await resendSignupVerification(okSupabase, {
        email: 'student@citchennai.net',
        origin: 'http://localhost:5173'
    });
    assert.equal(success.ok, true);
    assert.equal(captured[0].type, 'signup');
    assert.equal(captured[0].email, 'student@citchennai.net');
    assert.equal(captured[0].options.emailRedirectTo, 'http://localhost:5173/login');
    assert.match(success.message, /if an unverified account exists/i);

    const invalidEmail = await resendSignupVerification(okSupabase, {
        email: 'bad@unknown.org',
        origin: 'http://localhost:5173'
    });
    assert.equal(invalidEmail.ok, false);

    const limitedSupabase = createSupabaseMock({
        resendImpl: async () => ({
            data: null,
            error: { message: 'For security purposes, you can only request this after 45 seconds.', status: 429 }
        })
    });
    const rateLimited = await resendSignupVerification(limitedSupabase, {
        email: 'student@citchennai.net',
        origin: 'http://localhost:5173'
    });
    assert.equal(rateLimited.ok, false);
    assert.equal(rateLimited.rateLimited, true);
});

test('parseAuthCallbackUrl distinguishes signup confirmations, expired/invalid links, and password recovery', () => {
    const expired = parseAuthCallbackUrl(
        '',
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
    );
    assert.equal(expired.isExpiredOrInvalid, true);
    assert.equal(expired.isConfirmationCallback, false);
    assert.equal(expired.isRecovery, false);

    const confirmed = parseAuthCallbackUrl('', '#access_token=abc&refresh_token=def&type=signup');
    assert.equal(confirmed.isConfirmationCallback, true);
    assert.equal(confirmed.isExpiredOrInvalid, false);
    assert.equal(confirmed.isRecovery, false);

    const pkceConfirmed = parseAuthCallbackUrl('?code=pkce-code-123', '');
    assert.equal(pkceConfirmed.isConfirmationCallback, true);
    assert.equal(pkceConfirmed.isRecovery, false);

    const recovery = parseAuthCallbackUrl('', '#access_token=abc&type=recovery');
    assert.equal(recovery.isRecovery, true);
    assert.equal(recovery.isConfirmationCallback, false);
});

test('error detection helpers identify unconfirmed email and rate limit errors', () => {
    assert.equal(isEmailNotConfirmedError({ message: 'Email not confirmed' }), true);
    assert.equal(isEmailNotConfirmedError({ code: 'email_not_confirmed', message: 'Denied' }), true);
    assert.equal(isEmailNotConfirmedError({ message: 'Invalid login credentials' }), false);

    assert.equal(isRateLimitError({ status: 429, message: 'Too many requests' }), true);
    assert.equal(isRateLimitError({ code: 'over_email_send_rate_limit', message: 'Limit' }), true);
});

test('resolvePostLoginDestination enforces email verification and routes student/organiser onboarding & dashboards', async () => {
    let signedOutCount = 0;
    const supabase = createSupabaseMock({
        signOutImpl: async () => {
            signedOutCount += 1;
            return { error: null };
        },
        tables: {
            profiles: [
                { id: 'stu-new', role: 'student', name: 'New Student' },
                { id: 'stu-done', role: 'student', name: 'Ready Student' },
                { id: 'org-new', role: 'organiser', name: 'New Organiser' },
                { id: 'org-done', role: 'organiser', name: 'Ready Organiser' }
            ],
            student_profiles: [{ profile_id: 'stu-done' }],
            organiser_profiles: [{ profile_id: 'org-done' }]
        }
    });

    const unverified = await resolvePostLoginDestination(supabase, {
        id: 'stu-done',
        email: 'a@citchennai.net',
        email_confirmed_at: null
    });
    assert.equal(unverified.verified, false);
    assert.equal(unverified.reason, 'unverified');
    assert.equal(signedOutCount, 1);

    const newStudent = await resolvePostLoginDestination(supabase, {
        id: 'stu-new',
        email: 'new@citchennai.net',
        email_confirmed_at: '2026-11-28T12:00:00Z'
    });
    assert.equal(newStudent.path, '/studentform');

    const readyStudent = await resolvePostLoginDestination(supabase, {
        id: 'stu-done',
        email: 'done@citchennai.net',
        email_confirmed_at: '2026-11-28T12:00:00Z'
    });
    assert.equal(readyStudent.path, '/studentDashboard');

    const newOrganiser = await resolvePostLoginDestination(supabase, {
        id: 'org-new',
        email: 'orgnew@gmail.com',
        email_confirmed_at: '2026-11-28T12:00:00Z'
    });
    assert.equal(newOrganiser.path, '/organiserform');

    const readyOrganiser = await resolvePostLoginDestination(supabase, {
        id: 'org-done',
        email: 'orgdone@gmail.com',
        email_confirmed_at: '2026-11-28T12:00:00Z'
    });
    assert.equal(readyOrganiser.path, '/organiserDashboard');
});
