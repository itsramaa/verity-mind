---
description: VERITY MIND ownership discipline. Applies whenever a change would destroy or overwrite something.
globs:
  - "**/*"
alwaysApply: true
---

# VERITY MIND ownership rule

Never destroy or overwrite without asking first. Two cases, one principle:

- Do not replace or clobber a file the user created. Merge the content we own
  into it (never a wholesale overwrite), and when a replacement is the only
  option, ask before writing.
- Do not delete code just because nothing references it. "Unused" is not the
  same as "dead": it may be a stub that was never finished. Ask whether to
  implement, delete, or keep it, and show the trade-offs of each - the decision
  is the user's, not yours.

When a change is hard to reverse, stop and ask. A question is cheaper than an
unwanted deletion.
