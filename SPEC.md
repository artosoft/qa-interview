# Spec — Expedition, write-offs and stock levels (sprint 14)

Status: **Ready for testing** · Product owner: warehouse team · Applies to both tenants.

This sprint adds three things to the warehouse module:

1. **Expedition orders** — dispatching finished products to a customer, with automatic
   batch selection.
2. **Stricter stock movements** — reason codes and expiry rules for consumption and
   write-offs.
3. **Stock levels** — available vs. blocked quantity per item, with a reorder warning.

Read [README.md](README.md) first for the domain basics (batches, best-before vs. use-by,
tenants).

---

## 1. Expiry

A batch's date is in `expiresAt` (`YYYY-MM-DD`).

- A batch is **expired from the day after its date**. On the date itself it is still
  valid: a loaf with best-before *today* may be sold today.
- Expired batches stay in stock until someone writes them off. They never disappear by
  themselves.

What an expired batch may still be used for depends on its item's `dateMarkingType`:

| Movement out of an **expired** batch | `best_before` (quality) | `use_by` (safety) |
|---|---|---|
| Expedition (sale) | refused | refused |
| Consumption in production | allowed | **refused** |
| Write-off, `WRITE_OFF_DAMAGE` | allowed | allowed |
| Write-off, `WRITE_OFF_EXPIRY` | allowed | allowed |

A refused movement returns `422` and changes nothing. Expedition *orders* (section 2)
don't refuse: they skip expired batches when picking.

## 2. Expedition orders

The dispatcher picks a product and a quantity, and the system picks the batches.

**Batch selection is FEFO (First Expired, First Out):**

- Take batches of that item, belonging to the caller's tenant, with quantity > 0, that are
  not expired.
- Use the batch with the **earliest `expiresAt`** first. If two batches have the same date,
  use the one received earlier first.
- If one batch is not enough, continue with the next one. One order may be split across
  several batches; each part is a *line* of the order.

**All or nothing.** If the non-expired stock is not enough for the whole quantity, the
order is refused with `409` and **nothing changes**: no batch quantity, no movement, no
order.

On success the system:

- decreases each batch used by its line quantity,
- records one `EXPEDITION` movement per line with reason `EXPEDITION_SALE`,
- stores the order and returns it.

Only items with `isExpeditionAllowed: true` can be expedited (`422` otherwise). Every
expedition must identify the customer it goes to, so that a recall can be traced to the
customer.

**Visibility.** A tenant sees only its own orders. Asking for another tenant's order by its
id returns `404`, never `403`: the response must not even confirm that the order exists.

### API

| Method & path | Body / result |
|---|---|
| `POST /api/expeditions` | Body: `stockItemId` (string, required), `quantity` (number > 0, required), `customerRef` (string, optional). `201` with the order: `{ id, stockItemId, quantity, customerRef, lines: [{ batchId, lotCode, quantity }], createdAt }` |
| `GET /api/expeditions` | The caller's orders. |
| `GET /api/expeditions/:id` | One order, or `404`. |

UI: the **Expedice** form and table at the bottom of the page.

## 3. Stock movements (`POST /api/movements`)

Changes to the existing endpoint:

- **The reason code is mandatory** and must fit the movement type:

  | Type | Allowed reason codes |
  |---|---|
  | `CONSUMPTION` | `CONSUMPTION_PRODUCTION` |
  | `WRITE_OFF` | `WRITE_OFF_DAMAGE`, `WRITE_OFF_EXPIRY` |
  | `EXPEDITION` | `EXPEDITION_SALE` |

  A missing or unfitting reason code returns `400`.
- `WRITE_OFF_EXPIRY` may be used **only on an expired batch**. Writing off a valid batch
  is `WRITE_OFF_DAMAGE`.
- The expiry rules from section 1 apply.
- A movement may never take more than the batch holds. Quantity can never go below zero.

## 4. Stock levels

`GET /api/stock-levels` returns one row per stock item of the caller's tenant:

```json
{ "stockItemId": "si-001", "sku": "MOU-T530", "unit": "kg",
  "available": 190, "blocked": 25, "belowThreshold": true }
```

- `available` is the sum of quantities in **non-expired** batches.
- `blocked` is the sum of quantities in **expired** batches, whatever their date type.
- The warehouse wants a warning when available stock falls below the item's
  `reorderThreshold`.

| Field | Rule |
|---|---|
| `belowThreshold` | `true` when `available ≤ reorderThreshold` |

UI: the **Stav zásob** table.

## 5. Out of scope

- Items tracked by plain quantity (`trackingMode: QUANTITY`) have no batches yet; their
  levels show `0`. Do not report this.
- Approval workflows, customers as entities, printing of delivery notes.
- The single-batch **Expedovat 1** button from the previous sprint stays as it is, but the
  movement rules in section 3 apply to it as well.

## Glossary (new words)

`expedice` = expedition / dispatch order · `odběratel` = customer · `stav zásob` = stock
levels · `dostupné` = available · `blokované` = blocked · `pod limitem` = below threshold ·
`výrobek` = product · `ano / ne` = yes / no
