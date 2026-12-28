---
name: deploy
description: Ship merged code to our own server (vps-fornex). There is no Railway and no Fly.io.
---

A merge ships nothing. Shipping is by hand, on the owner's word, with a way back.

Follow the skill `production-deployment`: build beside the running image, keep
the old one under a `before-<sha>` tag, swap, look at the health and the logs,
and go back if either is wrong.

Never switch off a hook and never push to `main`: a pull request is the only way in.
