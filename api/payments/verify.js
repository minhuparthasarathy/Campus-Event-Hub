import { createVercelHandler } from '../_handler.js';

export default createVercelHandler({
    method: 'POST',
    requireAuth: true,
    requireSupabase: true,
    requireRazorpay: true,
    handler: async ({ body, user, runtime }) => runtime.paymentService.verifyPayment({
        userId: user.id,
        razorpayOrderId: body?.razorpay_order_id || body?.razorpayOrderId,
        razorpayPaymentId: body?.razorpay_payment_id || body?.razorpayPaymentId,
        razorpaySignature: body?.razorpay_signature || body?.razorpaySignature
    })
});
