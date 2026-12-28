# OMRL personal research laboratory

The notebook is an educational workspace, not a verification or certification service. All modes write to the same personal notebook and work with the same browser mathematical modules.

- **Quick notes:** title, free-form working, optional original outlines and experiment attachments.
- **Guided investigation:** optional expandable prompts for scope, assumptions, hypotheses, methods, observations, failed approaches, conclusions and next steps.
- **Formal research:** adds definitions/notation, derivations and proof, optional author assessment, and external review notes. Nothing in this notebook is automatically certified. Users can record references and review scope; OMRL does not establish that a claim is proved.

Switch modes freely: sections that are not currently displayed remain in the draft, in saved records and in text exports. Search includes all written sections and attachment names. Continuing an investigation as new copies the complete record and leaves the original unchanged.

## Experiments and storage

Attach up to twelve modern OMRL or supported legacy experiment JSON files, each at most 1 MB, to one investigation. Select multiple files together: a selection is added only if every file is accepted and the draft can be exported. A matched file checksum verifies the file's integrity at import, not mathematical correctness, authenticity or authorship. An optional download-name field replaces the blocking filename prompt in this notebook, with a unique reference still added to each file. Use Save Work to preserve all experiment data; text/Markdown export contains the written sections and attachment names. Use Save experiment on a stored record to obtain the individual experiment for reopening in its original module.

Drafts and investigations are local browser data, not cloud backups. The notebook still supports all existing version 1 notebook/experiment exports. The enhanced notebook uses version 2 *notebook payloads* inside the same version 1 portable/checksummed envelope; existing experiment files stay version 1, and the current application accepts both notebook versions. Older installed versions must update before opening a version 2 notebook. Old local records and drafts are copied forward when first used or saved; their original v1 keys remain untouched. The newer editor stores its own v2 records/draft separately. Do not continue editing an outdated installed copy after upgrading; export its work separately if it has newer changes.

Upload Work validates the complete file before merging. An incoming conflict on record ID refuses the whole merge; duplicate identical records are not duplicated. The current draft is preserved, and an imported backup draft with content becomes its own saved investigation. An invalid or unreadable local store is not overwritten. Attachments, notes and sections can be exported individually using Save Work from the record. The full portable envelope is limited to 5 MB; if a large collection exceeds this limit, export individual records separately. Always verify files exist in external storage.

## Free local regression test

```sh
node tests/notebook.test.mjs
```

Covers version 1 migration without mutating source, version 2 mode/data preservation, multiple attachments, checksummed round trip, merge and conflict handling, malformed and tampered inputs and complete written-text export. This is not a substitute for browser, installed-iPhone and offline acceptance checks.
