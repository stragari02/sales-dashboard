# Sales Dashboard

A sales dashboard for a small online store: orders, payments, stock and metrics. Built with React 19, TypeScript and plain CSS. It has no backend: the data is invented and lives in two JSON files.

## What it does

- **Overview:** money collected today, in 7 or 30 days, compared with the previous period; low-stock warning; best sellers; sales by city.
- **Orders:** four steps (confirm payment, prepare, on the way, delivered), filters, detail panel and undo.
- **Payments:** confirming a payment updates stock and metrics at once.
- **Products:** price and stock, with a form to add or edit.
- **Search** with `Ctrl K`, keyboard navigation, light and dark mode, English and Spanish, and a phone layout.

Changes stay in memory: reloading the page brings the sample data back.

## Run it

```bash
npm install
npm run dev
npm test
npm run build
```

Requires Node 22 or later.

## How it is organized

| Path | What it has |
| --- | --- |
| `src/data` | Sample orders and products (JSON) and the loader that places them relative to today |
| `src/sales.ts` | Pure functions: totals, comparison, stock and sales by city |
| `src/store.tsx` | Orders and products in memory, with undo |
| `src/components` | Screens and their pieces |
| `src/ui` | Basic components from [react-ui-kit](https://github.com/stragari02/react-ui-kit) |
| `tests` | Calculations and main flows |

---

**En español:** panel de ventas con React 19 y TypeScript, sin servidor y con datos de ejemplo. Incluye resumen, pedidos, pagos, productos, buscador, modo oscuro y dos idiomas.
