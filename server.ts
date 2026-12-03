import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { BoosterOrder, FollowerPackage, SocialPlatform } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPI_NUMBER = '9006825709';
const UPI_VPA = '9006825709@upi';
const MERCHANT_NAME = 'Followers Booster';

const PACKAGES: FollowerPackage[] = [
  {
    id: 'pkg-200',
    followers: 200,
    price: 5,
    label: 'Starter 200',
    deliveryWindow: '15–30 mins',
    summary: 'Quick starter boost for new posts and creator profiles',
  },
  {
    id: 'pkg-400',
    followers: 400,
    price: 10,
    label: 'Creator 400',
    deliveryWindow: '20–45 mins',
    summary: 'Balanced follower growth with steady natural pacing',
  },
  {
    id: 'pkg-1000',
    followers: 1000,
    price: 20,
    label: 'Milestone 1K',
    deliveryWindow: '30–60 mins',
    summary: 'Best value 1,000 followers milestone for creator reach',
    popular: true,
  },
  {
    id: 'pkg-5000',
    followers: 5000,
    price: 80,
    label: 'Scale 5K',
    deliveryWindow: '1–3 hours',
    summary: 'High-volume campaign pack for brand and business pages',
  },
];

const VALID_PLATFORMS: SocialPlatform[] = ['Instagram', 'YouTube', 'Facebook', 'Threads', 'X'];
const DATA_DIR = path.resolve(__dirname, '.data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

function loadOrders(): BoosterOrder[] {
  try {
    if (!fs.existsSync(ORDERS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(ORDERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOrders(orders: BoosterOrder[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist orders:', err);
  }
}

let orders: BoosterOrder[] = loadOrders();

function generateOrderId(): string {
  const randomDigits = Math.floor(10000 + Math.random() * 90000);
  const candidate = `FB-${randomDigits}`;
  if (orders.some((o) => o.orderId === candidate)) {
    return generateOrderId();
  }
  return candidate;
}

function normalizeUtr(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function isValidUtr(utr: string): boolean {
  // Standard UPI UTRs are 12 digits (e.g. 412345678901); some banks issue 10–22 char alphanumeric refs
  return /^[A-Z0-9]{10,22}$/.test(utr);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/config', (_req, res) => {
    res.json({
      upiNumber: UPI_NUMBER,
      upiVpa: UPI_VPA,
      merchantName: MERCHANT_NAME,
      packages: PACKAGES,
    });
  });

  app.get('/api/orders', (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const list = [...orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (!query) {
      res.json({ orders: list });
      return;
    }
    const filtered = list.filter(
      (order) =>
        order.orderId.toLowerCase().includes(query) ||
        order.targetHandle.toLowerCase().includes(query) ||
        (order.transactionId && order.transactionId.toLowerCase().includes(query))
    );
    res.json({ orders: filtered });
  });

  app.get('/api/orders/:orderId', (req, res) => {
    const order = orders.find(
      (o) => o.orderId.toLowerCase() === req.params.orderId.trim().toLowerCase()
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  });

  app.post('/api/orders', (req, res) => {
    const { packageId, targetHandle, platform } = req.body ?? {};
    const pkg = PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      res.status(400).json({ error: 'Please select a valid follower package.' });
      return;
    }

    const cleanHandle = typeof targetHandle === 'string' ? targetHandle.trim() : '';
    if (cleanHandle.length < 2 || cleanHandle.length > 120) {
      res.status(400).json({
        error: 'Enter a valid social username or profile link (2–120 characters).',
      });
      return;
    }

    const cleanPlatform: SocialPlatform = VALID_PLATFORMS.includes(platform)
      ? platform
      : 'Instagram';

    const newOrder: BoosterOrder = {
      orderId: generateOrderId(),
      packageId: pkg.id,
      packageLabel: pkg.label,
      followers: pkg.followers,
      amount: pkg.price,
      platform: cleanPlatform,
      targetHandle: cleanHandle,
      upiNumber: UPI_NUMBER,
      status: 'awaiting_payment',
      createdAt: new Date().toISOString(),
    };

    orders.unshift(newOrder);
    saveOrders(orders);
    res.status(201).json({ order: newOrder });
  });

  app.post('/api/orders/:orderId/submit-utr', (req, res) => {
    const orderIndex = orders.findIndex(
      (o) => o.orderId.toLowerCase() === req.params.orderId.trim().toLowerCase()
    );
    if (orderIndex === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const existing = orders[orderIndex];
    if (existing.status === 'confirmed') {
      res.status(400).json({ error: 'This order is already verified and confirmed.' });
      return;
    }

    const rawUtr = typeof req.body?.transactionId === 'string' ? req.body.transactionId : '';
    const normalizedUtr = normalizeUtr(rawUtr);
    if (!isValidUtr(normalizedUtr)) {
      res.status(400).json({
        error:
          'Enter a valid 12-digit UPI Transaction / UTR ID (10–22 letters or numbers, no spaces).',
      });
      return;
    }

    const duplicate = orders.find(
      (o) =>
        o.orderId !== existing.orderId &&
        o.transactionId === normalizedUtr &&
        o.status !== 'rejected'
    );
    if (duplicate) {
      res.status(409).json({
        error: `Transaction ID ${normalizedUtr} is already linked to order ${duplicate.orderId}.`,
      });
      return;
    }

    const payerApp =
      typeof req.body?.payerApp === 'string' && req.body.payerApp.trim().length > 0
        ? req.body.payerApp.trim().slice(0, 40)
        : 'UPI App';

    const updated: BoosterOrder = {
      ...existing,
      transactionId: normalizedUtr,
      payerApp,
      status: 'pending_verification',
      verifierNote: undefined,
      utrSubmittedAt: new Date().toISOString(),
    };

    orders[orderIndex] = updated;
    saveOrders(orders);
    res.json({ order: updated });
  });

  app.post('/api/orders/:orderId/verify', (req, res) => {
    const orderIndex = orders.findIndex(
      (o) => o.orderId.toLowerCase() === req.params.orderId.trim().toLowerCase()
    );
    if (orderIndex === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const existing = orders[orderIndex];
    if (!existing.transactionId) {
      res.status(400).json({
        error: 'Cannot verify order before a Transaction ID (UTR) has been submitted.',
      });
      return;
    }

    if (existing.status !== 'pending_verification') {
      res.status(400).json({
        error: `Order is currently "${existing.status}" and is not awaiting verification.`,
      });
      return;
    }

    const action = req.body?.action;
    if (action !== 'confirm' && action !== 'reject') {
      res.status(400).json({ error: 'Verification action must be "confirm" or "reject".' });
      return;
    }

    const note =
      typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : undefined;

    const updated: BoosterOrder = {
      ...existing,
      status: action === 'confirm' ? 'confirmed' : 'rejected',
      verifiedAt: new Date().toISOString(),
      verifierNote:
        action === 'confirm'
          ? note || `Verified ₹${existing.amount} received on UPI ${UPI_NUMBER}.`
          : note || `No ₹${existing.amount} credit matched UTR ${existing.transactionId}.`,
    };

    orders[orderIndex] = updated;
    saveOrders(orders);
    res.json({ order: updated });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Followers Booster server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
