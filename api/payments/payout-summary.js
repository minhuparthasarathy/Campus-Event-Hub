import { createVercelHandler } from '../_handler.js';

export default createVercelHandler({
    method: 'GET',
    requireAuth: true,
    requireSupabase: true,
    requireRazorpay: false,
    handler: async ({ user, runtime }) => runtime.paymentService.getOrganiserPayoutSummary({
        userId: user.id
    })
});
