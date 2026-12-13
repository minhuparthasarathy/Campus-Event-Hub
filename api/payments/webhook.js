import { createVercelHandler } from '../_handler.js';

export const config = {
    api: {
        bodyParser: false
    }
};

export default createVercelHandler({
    method: 'POST',
    requireAuth: false,
    requireSupabase: true,
    requireRazorpay: false,
    rawBody: true,
    handler: async ({ req, body, runtime }) => {
        const signature = req.headers?.['x-razorpay-signature'];
        return runtime.paymentService.handleRazorpayWebhook({
            rawBody: body,
            signature: Array.isArray(signature) ? signature[0] : signature
        });
    }
});
