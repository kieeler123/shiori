# 2026-08-21 Shiori — Q&A

## 1. Why did navigation return home?

The undefined API path likely reached the SPA wildcard redirect to `/`.

## 2. Why are two IDs needed?

Attachments are stored in the log JSON array; logId selects the log and attachmentId selects the entry.

## 3. Why do images break?

Relative paths resolve against the current web URL.

## 4. What is a Signed URL for?

It provides time-limited access to the target Storage object.

## 5. Why centralize viewer routing?

To prevent inconsistent behavior between edit and detail screens.

## 6. How do Markdown and PDF differ?

Markdown can reflow; existing PDF content positions are fixed.

## 7. What does ResizeObserver do?

It observes changes in the viewer container size.

## 8. Why can a successful update still show an error?

dbGet may fail to retrieve the row through the View.

## 9. Was there a maximum length limit?

No. The View had no maximum length condition; substring filtering was the cause.

## 10. Why did fixing the View not suffice?

The front end still applied the same filter.

## 11. Why use an explicit test tag?

It classifies test entries without misidentifying ordinary words.

## 12. What causes TS5103 here?

The installed TypeScript may not accept the ignoreDeprecations value.

## 13. Are editor diagnostics sufficient?

No; check the actual npm run build result.

## 14. What should be checked on Vercel?

Check the pushed commit, configuration and TypeScript version.

## 15. What remains for later?

PDF zoom, downloads and an image viewer are future candidates.
