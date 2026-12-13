export const VALID_PAYMENT_STATUSES = ['pending', 'completed', 'failed', 'free'];

/**
 * Determines whether a registration row represents an active (non-cancelled, non-unpaid) registration.
 * Null payment_status (legacy rows) and 'free' registrations are both treated as active.
 */
export function isActiveRegistration(registration) {
    if (!registration) return false;
    const regStatus = String(registration.status || 'active').toLowerCase();
    const payStatus = String(registration.payment_status || 'completed').toLowerCase();
    return (
        regStatus !== 'cancelled'
        && payStatus !== 'failed'
        && payStatus !== 'pending'
    );
}

export function isPendingPaymentRegistration(registration) {
    if (!registration) return false;
    const regStatus = String(registration.status || 'active').toLowerCase();
    const payStatus = String(registration.payment_status || '').toLowerCase();
    return regStatus !== 'cancelled' && payStatus === 'pending';
}

export function isRejectedPaymentRegistration(registration) {
    if (!registration) return false;
    return String(registration.payment_status || '').toLowerCase() === 'failed';
}

export function getEventRegistrationCount(event) {
    if (!event) return 0;
    const directCount = Number(event.current_registrations);
    return Number.isFinite(directCount) ? directCount : 0;
}

export function isDeadlinePassed(event, now = new Date()) {
    if (!event?.registration_deadline) return false;
    return new Date(event.registration_deadline).getTime() < now.getTime();
}

export function isCapacityFull(event) {
    const maxParticipants = Number(event?.max_participants);
    if (!Number.isFinite(maxParticipants) || maxParticipants <= 0) return false;
    return getEventRegistrationCount(event) >= maxParticipants;
}

export function getRegistrationBlockReason(event, now = new Date()) {
    if (isDeadlinePassed(event, now)) return 'DEADLINE';
    if (isCapacityFull(event)) return 'CAPACITY';
    return null;
}

/**
 * Best-effort audit writer for registration_audit; swallows failures to avoid hiding registration outcomes.
 */
export async function recordRegistrationAudit(supabaseClient, { eventId, studentId, action, details }) {
    try {
        await supabaseClient
            .from('registration_audit')
            .insert([
                {
                    event_id: eventId,
                    student_id: studentId,
                    action,
                    details: details || {}
                }
            ]);
    } catch (auditError) {
        console.warn('Registration audit could not be recorded:', auditError);
    }
}

/**
 * Performs free-event student registration with capacity/deadline, duplicate, and audit handling.
 */
export async function registerStudentForFreeEvent(
    supabaseClient,
    { event, userId, registeredEventIds = [], now = new Date() }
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
                current_registrations: getEventRegistrationCount(event),
                max_participants: event.max_participants,
                registration_deadline: event.registration_deadline
            }
        });
        return { ok: false, reason: blockReason };
    }

    const alreadyRegistered = registeredEventIds.some(
        (id) => String(id) === String(event.id)
    );
    if (alreadyRegistered) {
        return { ok: false, reason: 'DUPLICATE' };
    }

    const { error } = await supabaseClient
        .from('registrations')
        .insert([
            {
                event_id: event.id,
                student_id: userId,
                payment_status: 'free'
            }
        ]);

    if (error) {
        await recordRegistrationAudit(supabaseClient, {
            eventId: event.id,
            studentId: userId,
            action: 'REGISTRATION_FAILED',
            details: {
                error: error.message,
                type: 'free'
            }
        });
        return { ok: false, reason: 'INSERT_ERROR', error };
    }

    await recordRegistrationAudit(supabaseClient, {
        eventId: event.id,
        studentId: userId,
        action: 'REGISTERED',
        details: {
            payment_status: 'free'
        }
    });
    return { ok: true };
}

/**
 * Withdraws a student's event registration and records a WITHDRAWN audit event.
 */
export async function withdrawStudentRegistration(supabaseClient, { eventId, userId }) {
    const { error } = await supabaseClient
        .from('registrations')
        .delete()
        .eq('event_id', eventId)
        .eq('student_id', userId);

    if (error) {
        return { ok: false, error };
    }

    await recordRegistrationAudit(supabaseClient, {
        eventId,
        studentId: userId,
        action: 'WITHDRAWN',
        details: {}
    });
    return { ok: true };
}
