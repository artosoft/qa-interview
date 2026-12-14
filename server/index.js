const express = require('express');
const path = require('path');
const { TOKENS, TENANTS, seed, REASON_CODES } = require('./data');

const app = express();
app.use(express.json());

let db = seed();

// ---------------------------------------------------------------------------
// Auth: a token maps to exactly one tenant. Sent as the x-tenant-token header.
// ---------------------------------------------------------------------------
function auth(req, res, next) {
  const token = req.header('x-tenant-token');
  const tenantId = TOKENS[token];
  if (!tenantId) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  req.tenantId = tenantId;
  next();
}

// Simulated network / query latency.
const jitter = (min, max) => (req, res, next) =>
  setTimeout(next, Math.floor(Math.random() * (max - min)) + min);

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.get('/api/me', auth, (req, res) => {
  res.json(TENANTS[req.tenantId]);
});

app.get('/api/stock-items', auth, jitter(80, 430), (req, res) => {
  res.json(db.stockItems);
});

app.get('/api/batches', auth, jitter(40, 160), (req, res) => {
  let rows = db.batches.filter((b) => b.tenantId === req.tenantId);
  if (req.query.stockItemId) {
    rows = rows.filter((b) => b.stockItemId === req.query.stockItemId);
  }
  res.json(rows);
});

app.get('/api/movements', auth, (req, res) => {
  res.json(db.movements.filter((m) => m.tenantId === req.tenantId));
});

// Goods receipt.
app.post('/api/batches', auth, (req, res) => {
  const { stockItemId, lotCode, quantity, expiresAt } = req.body || {};

  const item = db.stockItems.find(
    (s) => s.id === stockItemId && s.tenantId === req.tenantId
  );
  if (!item) return res.status(404).json({ error: 'stock item not found' });

  if (typeof quantity !== 'number' || quantity <= 0) {
    return res.status(400).json({ error: 'quantity must be a positive number' });
  }

  if (item.dateMarkingType !== 'none' && !expiresAt) {
    return res.status(400).json({ error: 'expiresAt is required for this item' });
  }

  const batch = {
    id: 'b-' + Math.random().toString(36).slice(2, 8),
    tenantId: req.tenantId,
    stockItemId,
    lotCode: lotCode || null,
    quantity,
    expiresAt: expiresAt || null,
    receivedAt: new Date().toISOString().slice(0, 10),
  };
  db.batches.push(batch);

  db.movements.push({
    id: 'm-' + Math.random().toString(36).slice(2, 8),
    tenantId: req.tenantId,
    batchId: batch.id,
    type: 'RECEIPT',
    quantity,
    reasonCode: 'RECEIPT_PURCHASE',
    createdAt: new Date().toISOString(),
  });

  res.status(201).json(batch);
});

// Stock movement: consumption, write-off, expedition.
app.post('/api/movements', auth, (req, res) => {
  const { batchId, type, quantity, reasonCode } = req.body || {};

  const batch = db.batches.find(
    (b) => b.id === batchId && b.tenantId === req.tenantId
  );
  if (!batch) return res.status(404).json({ error: 'batch not found' });

  const item = db.stockItems.find((s) => s.id === batch.stockItemId);

  if (!['CONSUMPTION', 'WRITE_OFF', 'EXPEDITION'].includes(type)) {
    return res.status(400).json({ error: 'unknown movement type' });
  }

  if (typeof quantity !== 'number' || quantity <= 0) {
    return res.status(400).json({ error: 'quantity must be a positive number' });
  }

  if (type === 'EXPEDITION' && !item.isExpeditionAllowed) {
    return res.status(422).json({ error: 'item may not be expedited' });
  }

  if (type === 'WRITE_OFF' && !REASON_CODES.includes(reasonCode)) {
    return res.status(400).json({ error: 'write-off needs a valid reason code' });
  }

  batch.quantity = batch.quantity - quantity;

  const movement = {
    id: 'm-' + Math.random().toString(36).slice(2, 8),
    tenantId: req.tenantId,
    batchId,
    type,
    quantity,
    reasonCode: reasonCode || REASON_CODES[1],
    createdAt: new Date().toISOString(),
  };
  db.movements.push(movement);

  res.status(201).json({ movement, batch });
});

// ---------------------------------------------------------------------------
// Round 2: expeditions (dispatch orders), write-offs, stock levels.
// See SPEC.md.
// ---------------------------------------------------------------------------

const todayStr = () => new Date().toISOString().slice(0, 10);
const isExpired = (batch, today) => !!batch.expiresAt && batch.expiresAt <= today;
const newId = (prefix) => prefix + '-' + Math.random().toString(36).slice(2, 8);

app.get('/api/expeditions', auth, (req, res) => {
  res.json(db.expeditions.filter((e) => e.tenantId === req.tenantId));
});

app.get('/api/expeditions/:id', auth, (req, res) => {
  const expedition = db.expeditions.find((e) => e.id === req.params.id);
  if (!expedition) return res.status(404).json({ error: 'expedition not found' });
  res.json(expedition);
});

app.post('/api/expeditions', auth, jitter(30, 120), (req, res) => {
  const { stockItemId, quantity, customerRef } = req.body || {};

  const item = db.stockItems.find(
    (s) => s.id === stockItemId && s.tenantId === req.tenantId
  );
  if (!item) return res.status(404).json({ error: 'stock item not found' });

  if (!item.isExpeditionAllowed) {
    return res.status(422).json({ error: 'item may not be expedited' });
  }

  if (typeof quantity !== 'number' || quantity <= 0) {
    return res.status(400).json({ error: 'quantity must be a positive number' });
  }

  const today = todayStr();
  const candidates = db.batches
    .filter(
      (b) =>
        b.tenantId === req.tenantId &&
        b.stockItemId === stockItemId &&
        b.quantity > 0 &&
        !isExpired(b, today)
    )
    .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));

  let remaining = quantity;
  const lines = [];
  for (const batch of candidates) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity, remaining);
    batch.quantity -= take;
    remaining -= take;
    lines.push({ batchId: batch.id, lotCode: batch.lotCode, quantity: take });
  }

  if (remaining > 0) {
    return res.status(409).json({ error: 'insufficient stock', missing: remaining });
  }

  const expedition = {
    id: newId('e'),
    tenantId: req.tenantId,
    stockItemId,
    quantity,
    customerRef: customerRef || null,
    lines,
    createdAt: new Date().toISOString(),
  };
  db.expeditions.push(expedition);

  for (const line of lines) {
    db.movements.push({
      id: newId('m'),
      tenantId: req.tenantId,
      batchId: line.batchId,
      type: 'EXPEDITION',
      quantity: line.quantity,
      reasonCode: 'EXPEDITION_SALE',
      expeditionId: expedition.id,
      createdAt: expedition.createdAt,
    });
  }

  res.status(201).json(expedition);
});

app.get('/api/stock-levels', auth, (req, res) => {
  const today = todayStr();
  const items = db.stockItems.filter((s) => s.tenantId === req.tenantId);

  res.json(
    items.map((item) => {
      const batches = db.batches.filter(
        (b) => b.tenantId === req.tenantId && b.stockItemId === item.id
      );
      const blockedBatches = batches.filter(
        (b) => item.dateMarkingType === 'use_by' && isExpired(b, today)
      );
      const sum = (rows) => rows.reduce((acc, b) => acc + b.quantity, 0);
      const blocked = sum(blockedBatches);
      const available = sum(batches) - blocked;
      return {
        stockItemId: item.id,
        sku: item.sku,
        unit: item.unit,
        available,
        blocked,
        belowThreshold: available < item.reorderThreshold,
      };
    })
  );
});

// Test helper: restore the seed data.
app.post('/api/_reset', (req, res) => {
  db = seed();
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, '..', 'public')));

const port = process.env.PORT || 3100;
app.listen(port, () => {
  console.log(`ARTOSoft QA sandbox listening on http://localhost:${port}`);
});
