# Open5e open content

- Project: https://github.com/open5e/open5e-api (data/v2)
- Commit: bdcddf2b5f7995c42ac89722d8da563346b6744a (2026-11-02)
- Copied unmodified from `data/v2/<publisher>/<document>/`, plus `License.json` (full licence texts) and the repository `LICENSE.md`.
- Only documents released under an open licence are vendored (CC-BY 4.0, OGL 1.0a). Third-party
  SRD content in the Open5e repository is NOT redistributed here (SRD comes from 5e-database).
- Not vendored: the Level Up "A5E" books (a different rules variant), images/icons, 2024-rules documents,
  Wizards of the Coast SRD folders.

| Directory | Document | Licence | Content types |
|---|---|---|---|
| kobold-press/tob | Tome of Beasts | OGL 1.0a | creatures |
| kobold-press/tob-2023 | Tome of Beasts 1 (2023 Edition) | OGL 1.0a | creatures (supersedes tob; dedupe in normaliser) |
| kobold-press/tob2 | Tome of Beasts 2 | OGL 1.0a | creatures |
| kobold-press/tob3 | Tome of Beasts 3 | OGL 1.0a | creatures |
| kobold-press/ccdx | Creature Codex | OGL 1.0a | creatures |
| kobold-press/deepm | Deep Magic for 5th Edition | OGL 1.0a | spells |
| kobold-press/deepmx | Deep Magic Extended | OGL 1.0a | spells |
| kobold-press/kp | Kobold Press Compilation | OGL 1.0a | spells |
| kobold-press/vom | Vault of Magic | OGL 1.0a | magic items |
| kobold-press/toh | Tome of Heroes | OGL 1.0a | species, classes, backgrounds, feats, spells |
| kobold-press/wz | Warlock Zine | OGL 1.0a | spells |
| kobold-press/bfrd | Black Flag SRD | CC-BY 4.0 | classes, creatures |
| green-ronin/tdcs | Tal'dorei Campaign Setting | OGL 1.0a | backgrounds, classes, creatures, feats |
| somanyrobots/spells-that-dont-suck | Spells That Don't Suck | CC-BY 4.0 | spells |
| open5e/core | 5e Core Concepts | CC-BY 4.0 + OGL 1.0a | reference tables |
| open5e/open5e | Open5e Originals | OGL 1.0a | species, classes, backgrounds, spells |

## Obligations to honour in the app
- Every row keeps its `source` (document key) so the Licenses screen can list each document with publisher and licence.
- OGL 1.0a: include the licence text (License.json, `ogl-10a`) and the COPYRIGHT NOTICE of each OGL document used,
  and identify which content is Open Game Content. Do not use Product Identity.
- OGL 1.0a section 7: do not claim compatibility with a third party's trademark. Store text must avoid
  trademark-based compatibility claims (see docs/PLAN.md section P6.4).
- CC-BY 4.0: credit the creator, link the licence, indicate that the data was modified (normalised) for the app.
- Open game data is kept separate from the app's GPL-3.0-or-later code and keeps its own licence.
- Before release, re-verify each document's licence and attribution text against the publisher's current notice.
