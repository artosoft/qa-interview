# QA Automation — practical exercise

This is a stripped-down sandbox of the kind of system you'd be testing: a
multi-tenant ERP for bakeries. Two customers, **Consi** and **Pekárna Novák**,
use the same deployment. Neither may ever see the other's data.

The UI and the seed data are in Czech. You don't need to speak Czech — the
glossary below covers everything you need.

## Running it

```bash
npm install
npx playwright install chromium
npm run dev      # http://localhost:3100
npm test
```

The app runs at `/?token=tok-consi` (Consi) and `/?token=tok-novak`
(Pekárna Novák). The token is sent as the `x-tenant-token` header. There is a
`POST /api/_reset` endpoint that restores the seed data.

## The domain, in one paragraph

A **stock item** (`skladová položka`) is anything the bakery holds: an
ingredient, a packaging material, or a finished product. Items are tracked
either by plain quantity or **by batch** (`šarže`) — a specific delivery with
its own lot code and date. A date is either a **best-before**
(`minimální trvanlivost`, quality) or a **use-by** (`spotřebujte do`, safety —
selling past it is illegal). Every unit that leaves stock does so in exactly one
of three ways: it is **sold/expedited**, **consumed in production**, or
**written off**. Every movement carries a mandatory reason code.

Glossary: `sklad` = warehouse · `šarže` = batch · `příjem` = goods receipt ·
`množství` = quantity · `expedovat` = to dispatch/ship · `naskladněna` = received
into stock · `chyba` = error.

## Your task

The task is in **[TASK.md](TASK.md)**. The feature you will test is described in
**[SPEC.md](SPEC.md)**.

## Stack notes

Vanilla JS frontend, Express backend, in-memory store. The real system is
TypeScript, React, Prisma and PostgreSQL with row-level security — the sandbox
strips that away so you can start in one command rather than one afternoon.
