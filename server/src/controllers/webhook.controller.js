import { constructWebhookEvent, handleCheckoutCompleted } from '../services/payment.service.js';

// Stripe webhook (Arch §6.3, SEC §5). req.body is the RAW Buffer (express.raw
// mounted before the JSON parser) so the signature can be verified. Bad
// signature → 400 and no state change. Handler errors → 500 so Stripe retries
// (the handler is idempotent). Everything else → 200.
export async function stripeWebhookCtrl(req, res) {
  const signature = req.headers['stripe-signature'];

  let event;
  try {
    event = constructWebhookEvent(req.body, signature);
  } catch (err) {
    console.error('[webhook] signature verification failed:', err.message);
    return res
      .status(400)
      .json({ error: { code: 'INVALID_SIGNATURE', message: 'Webhook signature verification failed' } });
  }

  try {
    if (event.type === 'checkout.session.completed') {
      await handleCheckoutCompleted(event.data.object);
    }
    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('[webhook] handler error:', err);
    return res
      .status(500)
      .json({ error: { code: 'WEBHOOK_HANDLER_ERROR', message: 'Webhook handler error' } });
  }
}
