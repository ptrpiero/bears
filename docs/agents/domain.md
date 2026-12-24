# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Layout

Single-context. ADRs live in `docs/decisions/`: wherever a skill says `docs/adr/`, use `docs/decisions/`.

```
/
├── GLOSSARY.md
├── docs/decisions/
│   └── 0001-source-layout.md
└── src/
```

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`docs/decisions/`**: the ADRs that touch the area you're about to work in. New ADRs go here, with the next number (`NNNN-slug.md`).
- **`docs/improvements/decisions.md`** and **`docs/functional/README.md`**: why the exercises and Degrees work as they do. Read them before changing that behaviour.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR 0001 (source layout), but worth reopening because…_
