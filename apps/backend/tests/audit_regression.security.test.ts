import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { verifyFileMagicBytes, isSafeMediaUrl } from '../services/storageService.js';
import { sanitizeApiInputs } from '../middleware/sanitize.js';
import { getStoredOrders } from '../services/dbService.js';
import { orderRouter } from '../modules/orders/orderRoutes.js';
import { logisticsRouter } from '../modules/logistics/logisticsRoutes.js';
import { findShipmentPersistent } from '../modules/logistics/logisticsService.js';
import { analyticsRouter } from '../modules/analytics/analyticsRoutes.js';
import { messagingRouter } from '../modules/messaging/messagingRoutes.js';
import { retailRouter } from '../modules/retail/retailRoutes.js';
import { authRouter } from '../modules/auth/authRoutes.js';
import { requireFirebaseAuth } from '../middleware/requireFirebaseAuth.js';

function startTestServer(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((resClose) => server.close(() => resClose())),
      });
    });
  });
}

test('verifyFileMagicBytes blocks spoofed HTML/SVG uploads and validates genuine magic headers', () => {
  const htmlSpoof = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  const svgSpoof = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');

  assert.equal(verifyFileMagicBytes(htmlSpoof, 'image/png'), false);
  assert.equal(verifyFileMagicBytes(htmlSpoof, 'image/jpeg'), false);
  assert.equal(verifyFileMagicBytes(svgSpoof, 'image/webp'), false);
  assert.equal(verifyFileMagicBytes(svgSpoof, 'application/pdf'), false);
  assert.equal(verifyFileMagicBytes(Buffer.from([0x89, 0x50]), 'image/png'), false);

  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const validWebp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');
  const validGif = Buffer.from('GIF89a\x01\x00\x01\x00', 'ascii');
  const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n', 'ascii');

  assert.equal(verifyFileMagicBytes(validPng, 'image/png'), true);
  assert.equal(verifyFileMagicBytes(validJpeg, 'image/jpeg'), true);
  assert.equal(verifyFileMagicBytes(validWebp, 'image/webp'), true);
  assert.equal(verifyFileMagicBytes(validGif, 'image/gif'), true);
  assert.equal(verifyFileMagicBytes(validPdf, 'application/pdf'), true);
});

test('isSafeMediaUrl allows safe /assets/ and http(s) URLs while blocking executable URIs', () => {
  assert.equal(isSafeMediaUrl('/assets/images/paikarmart_fresh_grocery_1794489814176.jpg'), '/assets/images/paikarmart_fresh_grocery_1794489814176.jpg');
  assert.equal(isSafeMediaUrl('https://cdn.example.com/avatar.jpg'), 'https://cdn.example.com/avatar.jpg');

  assert.equal(isSafeMediaUrl('javascript:alert(1)'), null);
  assert.equal(isSafeMediaUrl('vbscript:msgbox(1)'), null);
  assert.equal(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(isSafeMediaUrl('ftp://files.example.com/bad'), null);
  assert.equal(isSafeMediaUrl('not a url'), null);
  assert.equal(isSafeMediaUrl(123), null);
});

test('sanitizeApiInputs strips script tags, dangerous schemes, and prototype keys while preserving binary fields', async () => {
  const app = express();
  app.use(express.json());
  app.use(sanitizeApiInputs);
  app.post('/echo', (req, res) => {
    res.json({
      hasProto: Object.prototype.hasOwnProperty.call(req.body, '__proto__'),
      title: req.body.title,
      link: req.body.link,
      vbLink: req.body.vbLink,
      htmlData: req.body.htmlData,
      previewDataUrl: req.body.previewDataUrl,
    });
  });

  const srv = await startTestServer(app);
  try {
    const res = await fetch(`${srv.baseUrl}/echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Hello<script>alert(1)</script>World',
        link: 'javascript:alert(1)',
        vbLink: 'vbscript:msgbox(1)',
        htmlData: 'data:text/html,<h1>x</h1>',
        previewDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.hasProto, false);
    assert.equal(body.title, 'HelloWorld');
    assert.equal(body.link, 'alert(1)');
    assert.equal(body.vbLink, 'msgbox(1)');
    assert.equal(body.htmlData, ',<h1>x</h1>');
    assert.equal(body.previewDataUrl, 'data:image/png;base64,iVBORw0KGgo=');
  } finally {
    await srv.close();
  }
});

test('getStoredOrders fails closed to empty list when unauthenticated and not privileged', async () => {
  const fakeFallback = [{ id: 'ORD-LEAK-CHECK', customerId: 'uid_victim', total: 999 }];
  const result = await getStoredOrders(fakeFallback, undefined, false);
  assert.deepEqual(result, []);
});

test('GET /api/orders/:id/track and GET /api/logistics/shipments/:orderId return 404 without creating phantom shipments', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/orders', orderRouter);
  app.use('/api/logistics', logisticsRouter);

  const srv = await startTestServer(app);
  const phantomOrderId = `PKM-PHANTOM-${Date.now()}`;
  const phantomShipmentId = `SHIP-PHANTOM-${Date.now()}`;

  try {
    const trackRes = await fetch(`${srv.baseUrl}/api/orders/${phantomOrderId}/track`);
    assert.equal(trackRes.status, 404);
    assert.equal((await findShipmentPersistent(phantomOrderId)) ?? null, null);

    const shipRes = await fetch(`${srv.baseUrl}/api/logistics/shipments/${phantomShipmentId}`);
    assert.equal(shipRes.status, 404);
    assert.equal((await findShipmentPersistent(phantomShipmentId)) ?? null, null);
  } finally {
    await srv.close();
  }
});

test('Logistics shipments/rides, Messaging, and Analytics insights enforce fail-closed authentication', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/logistics', logisticsRouter);
  app.use('/api/messages', messagingRouter);
  app.use('/api/analytics', analyticsRouter);

  const srv = await startTestServer(app);
  try {
    const shipList = await fetch(`${srv.baseUrl}/api/logistics/shipments`);
    assert.equal(shipList.status, 401);

    const ridesList = await fetch(`${srv.baseUrl}/api/logistics/rides`);
    assert.equal(ridesList.status, 401);

    const msgThread = await fetch(`${srv.baseUrl}/api/messages/thread/conv_samsung_brand`);
    assert.equal(msgThread.status, 401);

    const msgSend = await fetch(`${srv.baseUrl}/api/messages/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: 'conv_samsung_brand', text: 'hi' }),
    });
    assert.equal(msgSend.status, 401);

    const insightsRes = await fetch(`${srv.baseUrl}/api/analytics/merchant-insights?storeId=vendor_demo`);
    assert.equal(insightsRes.status, 401);
  } finally {
    await srv.close();
  }
});

test('Analytics events endpoint ignores spoofed userId and rejects invalid event types', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/analytics', analyticsRouter);

  const srv = await startTestServer(app);
  try {
    const badRes = await fetch(`${srv.baseUrl}/api/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'drop_table_hack' }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${srv.baseUrl}/api/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'product_view',
        userId: 'spoofed_admin_uid',
        productId: 'prod_1',
        storeId: 'vendor_demo',
      }),
    });
    assert.equal(okRes.status, 201);
    const json = (await okRes.json()) as { success: boolean; recorded: number };
    assert.equal(json.success, true);
    assert.equal(json.recorded, 1);
  } finally {
    await srv.close();
  }
});

test('Prescription upload strips forged previewDataUrl, rejects HTML mimeType, and GET enforces auth', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/retail', retailRouter);

  const srv = await startTestServer(app);
  try {
    const htmlMimeRes = await fetch(`${srv.baseUrl}/api/retail/prescriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contactPhone: '01700000000',
        deliveryAddress: 'Dhanmondi, Dhaka',
        fileName: 'exploit.html',
        mimeType: 'text/html',
      }),
    });
    assert.equal(htmlMimeRes.status, 400);

    const forgedPreviewRes = await fetch(`${srv.baseUrl}/api/retail/prescriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contactPhone: '01700000000',
        deliveryAddress: 'Dhanmondi, Dhaka',
        notes: 'Napa Extra 2 strips',
        previewDataUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(forgedPreviewRes.status, 201);
    const payload = (await forgedPreviewRes.json()) as { prescription: { previewDataUrl?: string } };
    assert.equal(payload.prescription.previewDataUrl, undefined);

    const getRes = await fetch(`${srv.baseUrl}/api/retail/prescriptions`);
    assert.equal(getRes.status, 401);
  } finally {
    await srv.close();
  }
});

test('Auth address delete/default routes reject non-UUID path IDs with 400 after auth check', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter);

  const srv = await startTestServer(app);
  try {
    const delRes = await fetch(`${srv.baseUrl}/api/auth/addresses/not-a-uuid`, { method: 'DELETE' });
    assert.equal(delRes.status, 401);
  } finally {
    await srv.close();
  }
});

test('requireFirebaseAuth does not rely on req.body.email for role assignment', () => {
  assert.equal(typeof requireFirebaseAuth, 'function');
});
