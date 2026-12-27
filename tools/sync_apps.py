"""Reproduce pinned excerpts used by the interactive articles only.

The full applications are served by their own GitHub Pages projects.
Do not add launchable apps here. Their former entry points are redirects.
Check out the article sources beside this repository before running this tool.
Use --check to compare bytes without writing files, or --app to select an excerpt.
"""
import argparse
from pathlib import Path
from subprocess import check_output

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "adv": ("b65a3abd4b88f6f24394109c7ea131e535c5d7c6", ("data/maps/kagaribi_f1.json",)),
    "D3": ("b86f3d381849184220af3496fcac491f93fb7af7", ("src/framing.js",)),
    "vector": ("5a8d31db821e4d8792ba8dc50a20c98dccdc40d5", (
        "src/adapters/renderedSelectionGeometry.js", "src/adapters/selectionGeometry.js",
        "src/model/selectionRegion.js", "src/model/selectionSample.js",
    )),
    "Pinball6": ("b02c08e8748b634cc37565da005555348e18406a", (
        "practice.css", "src/practice.js", "src/shots.js", "src/game.js",
        "src/rules.js", "src/physics.js", "src/render.js", "src/table.js",
    )),
    "saw": ("cda93e4400bc4bc3eaad90c0f2f6fae0f0998f74", ("src/core/patrol.js",)),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--app", choices=sorted(SOURCES), help="Only sync this application")
    args = parser.parse_args()
    files = {}
    for name, (sha, paths) in SOURCES.items():
        if args.app and args.app != name:
            continue
        repo = ROOT.parent / name
        for path in paths:
            files[ROOT / "apps" / name / path] = check_output(
                ["git", "-C", str(repo), "show", sha + ":" + path]
            )
    for dest, contents in files.items():
        if args.check:
            if not dest.is_file() or dest.read_bytes() != contents:
                raise SystemExit("Does not match upstream: " + str(dest))
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(contents)
    print(len(files), "article files match the pinned source commits")


if __name__ == "__main__":
    main()
