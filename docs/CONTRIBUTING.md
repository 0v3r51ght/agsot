# Contributing to A.G.S.O.T

A.G.S.O.T is made by 0v3r51ght. Contributions are welcome under the A.G.S.O.T
Attribution License.

## Before you start

- Open an issue for non-trivial changes so scope is agreed.
- Do not include credentials, target data, session files, or evidence in a
  pull request.
- Keep the twelve-command interface exact. New user-facing commands require a
  design discussion.
- Keep README free of references to the underlying runtime project.

## Development

```bash
git clone https://github.com/0v3r51ght/agsot.git
cd agsot
./install.sh
```

Run the checks:

```bash
bash -n install.sh
bash -n bin/agsot*
node --check scripts/patch-runtime.mjs
shellcheck install.sh bin/agsot* scripts/*.sh 2>/dev/null || true
```

Test the installer in a throwaway home:

```bash
HOME=/tmp/agsot-contrib AGSOT_HOME=/tmp/agsot-contrib/.agsot AGSOT_BIN_DIR=/tmp/agsot-contrib/bin ./install.sh --no-mcp
```

## Pull requests

- Describe the problem and the observed behavior.
- Include exact commands and output for verification.
- Update `docs/CHANGELOG.md`.
- Do not bump `VERSION` in a feature PR; releases are cut by the maintainer.
- State that your contribution is your own work and licensed under CC BY 4.0.

## Attribution

By contributing, you agree that your contribution may be distributed under the
Creative Commons Attribution 4.0 International license (CC BY 4.0), and that credit to 0v3r51ght is preserved.
