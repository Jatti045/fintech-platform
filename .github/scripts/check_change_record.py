"""Validate the change record selected by a pull request."""
import json
import os
from pathlib import Path
import re
import subprocess

with open(os.environ["GITHUB_EVENT_PATH"], encoding="utf-8") as event:
    request = json.load(event)["pull_request"]

paths = re.findall(
    r"^Change record: `?(docs/changes/[a-z0-9][a-z0-9-]*\.md)`?\s*$",
    request.get("body") or "",
    re.MULTILINE,
)
if len(paths) != 1 or paths[0] == "docs/changes/template.md":
    raise SystemExit("Set exactly one Change record line to a real record under docs/changes/.")

base, head = (request[side]["sha"] for side in ("base", "head"))
if not all(re.fullmatch(r"[0-9a-f]{40}", sha) for sha in (base, head)):
    raise SystemExit("Invalid pull request revision.")
path = paths[0]
changed = subprocess.check_output(
    ["git", "diff", "--name-only", "--no-renames", "--diff-filter=AM", f"{base}...{head}", "--", path],
    text=True,
).splitlines()
if path not in changed or not Path(path).is_file() or Path(path).is_symlink():
    raise SystemExit("The selected change record must be added or updated in this PR.")

record = Path(path).read_text(encoding="utf-8")
parts = re.split(r"^## (.+?)\s*$", record, flags=re.MULTILINE)
sections = dict(zip(parts[1::2], parts[2::2]))
for required in ("Requirements", "Acceptance criteria", "Verification"):
    body = re.sub(r"<!--.*?-->", "", sections.get(required, ""), flags=re.DOTALL)
    if not re.search(r"[A-Za-z0-9]", body):
        raise SystemExit(f"Complete the {required} section of {path}.")
print(f"Change record structure verified: {path}")
