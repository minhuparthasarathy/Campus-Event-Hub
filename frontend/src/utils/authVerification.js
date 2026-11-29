export const ALLOWED_EMAIL_DOMAINS = ['@citchennai.net', '@gmail.com', '@email.com'];
export const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Normalizes and validates an email address against format and allowed campus domains.
 */
export function validateCampusEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail) {
        return {
            valid: false,
            cleanEmail,
            error: 'Enter your email to proceed'
        };
    }

    const isWellFormed = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    const isAllowedDomain = ALLOWED_EMAIL_DOMAINS.some((domain) => cleanEmail.endsWith(domain));

    if (!isWellFormed || !isAllowedDomain) {
        return {
            valid: false,
            cleanEmail,
            error: 'Enter a valid email address (@citchennai.net, @gmail.com, or @email.com)'
        };
    }

    return {
        valid: true,
        cleanEmail,
        error: ''
    };
}

/**
 * Returns the dynamic email verification redirect destination using the current app origin.
 */
export function getVerificationRedirectUrl(originOverride) {
    const origin = originOverride
        || (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
    return origin ? `${origin}/login` : '/login';
}

/**
 * Detects whether a Supabase auth error represents an unverified email login block.
 */
export function isEmailNotConfirmedError(error) {
    const code = String(error?.code || '').toLowerCase();
    const message = String(error?.message || '').toLowerCase();
    return code === 'email_not_confirmed'
        || message.includes('email not confirmed')
        || message.includes('confirm your email');
}

/**
 * Detects whether a Supabase auth error represents an email rate-limit restriction.
 */
export function isRateLimitError(error) {
    const status = Number(error?.status);
    const code = String(error?.code || '').toLowerCase();
    const message = String(error?.message || '').toLowerCase();
    return status === 429
        || code === 'over_email_send_rate_limit'
        || message.includes('rate limit')
        || message.includes('too many requests')
        || message.includes('security purposes')
        || /after \d+ seconds/i.test(message);
}

/**
 * Formats auth and network errors into safe user-facing feedback.
 */
export function formatAuthErrorMessage(error, fallback = 'Authentication request failed. Please try again.') {
    if (!error) return fallback;
    const message = String(error.message || '').trim();
    const lower = message.toLowerCase();

    if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed')) {
        return 'Network error while contacting authentication service. Check your connection and try again.';
    }

    if (isRateLimitError(error)) {
        return 'Too many email requests. Please wait about a minute before requesting another verification email.';
    }

    return message || fallback;
}

/**
 * Classifies the result of supabase.auth.signUp() without assuming an email was sent on duplicate accounts.
 */
export function classifySignUpResult({ data, error }) {
    if (error) {
        return {
            status: 'error',
            message: formatAuthErrorMessage(error, 'Signup failed. Please try again.')
        };
    }

    const user = data?.user || null;
    const session = data?.session || null;

    if (!user) {
        return {
            status: 'error',
            message: 'Account registration could not be completed. Please try again.'
        };
    }

    // Supabase returns an empty identities array and suppresses sending an email
    // when Confirm Email is enabled and an already-confirmed account uses that email.
    if (Array.isArray(user.identities) && user.identities.length === 0) {
        return {
            status: 'ambiguous',
            user,
            message: 'If this email is eligible for a new registration, check your inbox for confirmation instructions. If you already have an account, please sign in or use Forgot Password.'
        };
    }

    if (session && user.email_confirmed_at) {
        return {
            status: 'confirmed_session',
            user,
            session
        };
    }

    return {
        status: 'verification_sent',
        user
    };
}

/**
 * Executes Supabase signup with dynamic emailRedirectTo and classified verification handling.
 */
export async function signUpWithVerification(supabaseClient, { email, password, name, role, origin }) {
    const emailCheck = validateCampusEmail(email);
    if (!emailCheck.valid) {
        return { status: 'error', message: emailCheck.error };
    }

    try {
        const { data, error } = await supabaseClient.auth.signUp({
            email: emailCheck.cleanEmail,
            password,
            options: {
                emailRedirectTo: getVerificationRedirectUrl(origin),
                data: {
                    name: String(name || '').trim(),
                    role
                }
            }
        });
        return classifySignUpResult({ data, error });
    } catch (err) {
        return {
            status: 'error',
            message: formatAuthErrorMessage(err, 'Signup failed. Please try again.')
        };
    }
}

/**
 * Resends the signup verification email via Supabase Auth with validation and safe non-enumerating feedback.
 */
export async function resendSignupVerification(supabaseClient, { email, origin }) {
    const emailCheck = validateCampusEmail(email);
    if (!emailCheck.valid) {
        return {
            ok: false,
            rateLimited: false,
            cleanEmail: emailCheck.cleanEmail,
            error: emailCheck.error
        };
    }

    try {
        const { error } = await supabaseClient.auth.resend({
            type: 'signup',
            email: emailCheck.cleanEmail,
            options: {
                emailRedirectTo: getVerificationRedirectUrl(origin)
            }
        });

        if (error) {
            return {
                ok: false,
                rateLimited: isRateLimitError(error),
                cleanEmail: emailCheck.cleanEmail,
                error: formatAuthErrorMessage(error, 'Unable to resend verification email right now. Please try again shortly.')
            };
        }

        return {
            ok: true,
            rateLimited: false,
            cleanEmail: emailCheck.cleanEmail,
            message: `If an unverified account exists for ${emailCheck.cleanEmail}, a new verification link has been sent. Check your inbox and spam folder.`
        };
    } catch (err) {
        return {
            ok: false,
            rateLimited: isRateLimitError(err),
            cleanEmail: emailCheck.cleanEmail,
            error: formatAuthErrorMessage(err, 'Unable to resend verification email right now. Please try again.')
        };
    }
}

/**
 * Parses Supabase auth redirect parameters from URL query and hash fragments.
 */
export function parseAuthCallbackUrl(search = '', hash = '') {
    const searchParams = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    const hashParams = new URLSearchParams(String(hash || '').replace(/^#/, ''));

    const getParam = (key) => hashParams.get(key) || searchParams.get(key) || '';

    const error = getParam('error');
    const errorCode = getParam('error_code');
    const errorDescription = getParam('error_description');
    const type = getParam('type');
    const hasCode = Boolean(searchParams.get('code'));
    const hasAccessToken = hashParams.has('access_token');

    const isRecovery = type === 'recovery';
    const hasError = Boolean(error || errorCode || errorDescription);
    const isExpiredOrInvalid = hasError && !isRecovery;
    const isConfirmationCallback = !hasError && !isRecovery && (
        type === 'signup'
        || type === 'email'
        || hasCode
        || hasAccessToken
    );

    return {
        hasError,
        error,
        errorCode,
        errorDescription,
        type,
        isRecovery,
        hasCode,
        hasAccessToken,
        isExpiredOrInvalid,
        isConfirmationCallback
    };
}

/**
 * Resolves the post-login or post-verification destination while enforcing email confirmation and role onboarding.
 */
export async function resolvePostLoginDestination(supabaseClient, user, fallbackEmail = '') {
    if (!user) {
        return { verified: false, reason: 'missing_user', message: 'Authentication session could not be established.' };
    }

    if (!user.email_confirmed_at) {
        await supabaseClient.auth.signOut();
        return {
            verified: false,
            reason: 'unverified',
            message: 'Please verify your email before logging in. Check your inbox or request a new verification link below.'
        };
    }

    const activeEmail = user.email || fallbackEmail || '';

    const { data: profile, error: profileError } = await supabaseClient
        .from('profiles')
        .select('role, name')
        .eq('id', user.id)
        .maybeSingle();

    if (profileError || !profile) {
        const metaRole = user.user_metadata?.role;
        const metaName = user.user_metadata?.name || '';
        if (metaRole === 'student' || metaRole === 'organiser') {
            return {
                verified: true,
                path: metaRole === 'student' ? '/studentform' : '/organiserform',
                state: {
                    userId: user.id,
                    email: activeEmail,
                    name: metaName
                }
            };
        }
        return {
            verified: true,
            reason: 'profile_missing',
            message: 'Unable to load your account role. Please try signing in again.'
        };
    }

    if (profile.role === 'student') {
        const { data: studentProfile } = await supabaseClient
            .from('student_profiles')
            .select('profile_id')
            .eq('profile_id', user.id)
            .maybeSingle();

        if (!studentProfile) {
            return {
                verified: true,
                path: '/studentform',
                state: {
                    userId: user.id,
                    email: activeEmail,
                    name: profile.name
                }
            };
        }
    } else if (profile.role === 'organiser') {
        const { data: organiserProfile } = await supabaseClient
            .from('organiser_profiles')
            .select('profile_id')
            .eq('profile_id', user.id)
            .maybeSingle();

        if (!organiserProfile) {
            return {
                verified: true,
                path: '/organiserform',
                state: {
                    userId: user.id,
                    email: activeEmail,
                    name: profile.name
                }
            };
        }
    }

    return {
        verified: true,
        path: profile.role === 'student' ? '/studentDashboard' : '/organiserDashboard',
        state: {
            userId: user.id,
            username: activeEmail
        }
    };
}
