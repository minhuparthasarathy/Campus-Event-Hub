import { createVercelHandler } from '../_handler.js';

export default createVercelHandler({
    method: 'POST',
    requireAuth: true,
    requireSupabase: true,
    requireRazorpay: true,
    handler: async ({ body, user, runtime }) => runtime.paymentService.withdrawAndRefundPaidRegistration({
        userId: user.id,
        eventId: body?.eventId
    })
});
