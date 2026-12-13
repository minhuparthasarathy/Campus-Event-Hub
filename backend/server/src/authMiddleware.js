export async function authenticateBearerToken(supabaseAdmin, authorizationHeader = '') {
    const match = String(authorizationHeader || '').match(/^Bearer\s+(.+)$/i);
    if (!match) {
        return { ok: false, status: 401, error: 'Missing Authorization Bearer token.' };
    }

    const token = match[1].trim();
    try {
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data?.user) {
            return { ok: false, status: 401, error: 'Invalid or expired authentication session.' };
        }
        if (!data.user.email_confirmed_at) {
            return { ok: false, status: 403, error: 'Email verification required before completing this action.' };
        }
        return { ok: true, user: data.user };
    } catch (err) {
        return { ok: false, status: 500, error: err?.message || 'Failed to authenticate request.' };
    }
}

export function createAuthMiddleware(supabaseAdmin) {
    return async function requireAuth(req, res, next) {
        const authResult = await authenticateBearerToken(supabaseAdmin, req.headers.authorization);
        if (!authResult.ok) {
            return res.status(authResult.status).json({ error: authResult.error });
        }
        req.user = authResult.user;
        return next();
    };
}
