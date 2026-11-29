---
type: regex
target: {source: file, path: src/modules/invoices/handlers/VoidInvoiceHandler.js}
match: contains
flags: m
---
^[ \t]*(?:async[ \t]+)?execute[ \t]*\(
