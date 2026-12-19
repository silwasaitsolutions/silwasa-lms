import { Router } from 'express';
import { env } from '../../config/env.js';
import { handlePaymentWebhookController } from '../../controllers/payment.controller.js';

const router: Router = Router();

// PayU browser POST return (surl/furl) -> 303 redirect to frontend status verifier
router.post('/payments/payu-return', (req, res) => {
  const paymentId = typeof req.query.paymentId === 'string' ? req.query.paymentId : '';
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const qs = new URLSearchParams();
  if (paymentId) qs.set('paymentId', paymentId);
  for (const key of ['status', 'txnid', 'amount', 'productinfo', 'firstname', 'email', 'mihpayid', 'hash']) {
    if (body[key] !== undefined && body[key] !== null) {
      qs.set(key, String(body[key]));
    }
  }
  res.redirect(303, `${env.FRONTEND_URL}/checkout/status?${qs.toString()}`);
});

router.post('/payments/:provider', handlePaymentWebhookController);

export default router;
