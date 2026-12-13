import { createVercelHandler } from '../_handler.js';

export default createVercelHandler({
    method: 'POST',
    requireAuth: true,
    requireSupabase: true,
    requireRazorpay: false,
    handler: async ({ body, user, runtime }) => runtime.paymentService.cancelEventAndRefund({
        userId: user.id,
        eventId: body?.eventId
    })
});
