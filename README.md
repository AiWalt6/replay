# REPLAY Studio local clip workflow

This branch is an integration bundle, not a standalone copy of Studio. It contains the local rehearsal UI, approval adapter, model launcher, tests and guides. It does not contain the underlying Studio application, model weights, media, or test data.

Start with the [workflow walkthrough](docs/LOCAL-CLIP-WORKFLOW.md) or its [Word version](docs/REPLAY-Studio-Local-Clip-Workflow.docx).

## Apply to your own matching Studio checkout

1. Copy the `components`, `docs`, `lib`, `scripts` and `tests` directories from this bundle into your matching Studio source tree, merging directories. These are additions. Do not replace the base application's README with this file.
2. From the base source root, run `git apply --check --unidiff-zero /path/to/bundle/studio-integration.patch`. If it succeeds on the matching base, run `git apply --unidiff-zero /path/to/bundle/studio-integration.patch`. The patch contains only the integration edits to existing files. If your source differs, review and port the edits rather than forcing the patch.
3. Follow [local development](docs/LOCAL-DEVELOPMENT.md) for prerequisites and testing. Machine-local example links and generated reports in the guides refer to the original test run; run your own test to create local media and review links.
