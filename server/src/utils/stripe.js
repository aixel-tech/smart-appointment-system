import Stripe from 'stripe';
import { env } from '../config/env.js';

// Lazy Stripe client. The secret key is validated here at first use rather than
// at boot, so the server/tests run without Stripe configured (keys are the
// user's to supply for live payments — Phase 4 needs real test keys end-to-end).
let client = null;

export function getStripe() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error('Stripe is not configured — set STRIPE_SECRET_KEY in server/.env.');
  }
  if (!client) client = new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}

export default getStripe;
