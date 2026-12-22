---
publish_at: 2026-12-22 21:30   # ролик тижня 21.12, за рішенням власника 22.12 виходить одразу (не 28.12): річні звіти, пастка множення рядків, тренажер SQL, жива демонстрація make_live_demo.py, слот з next_slot
link: false
media: motion
video: en/sql-join-trap.mp4
---
3,123 orders became 7,946 in the report. Nobody sold anything extra: one JOIN did it.

Year-end reports are being assembled right now. Live demo, SQL trainer, lesson 12: orders joined to their lines. An order with three lines appears three times, so count() returns 7,946 rows while count(DISTINCT) returns 3,123 orders.

The opposite trap sits one lesson earlier: a plain JOIN drops a store with no sales. LEFT JOIN keeps it: Nova Darnytsia, 0 orders.

The fix: count the key with DISTINCT, or total the lines first and join after. Put both counts side by side before the report goes out.

What changes: an inflated total is caught before the board sees it, not after the annual report is signed.

Synthetic data, SQLite runs in your browser. SQL trainer in the Data Lab, link in bio.

Does your report count orders or order lines?

#SQL #dataanalytics #dataquality #reporting #BI
