import { Router } from 'express';
import express from 'express';
import { stripeWebhookCtrl } from '../controllers/webhook.controller.js';

// The webhook needs the RAW request body for signature verification, so it uses
// express.raw() and must be mounted BEFORE the global express.json() parser in
// app.js (SEC §5 — the classic integration footgun). No auth middleware.
const router = Router();
router.post('/', express.raw({ type: 'application/json' }), stripeWebhookCtrl);

export default router;
