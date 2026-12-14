"""Reproduce the published tools from sibling TomTomYoung Git checkouts.

Fetch the desired commits in sibling checkouts named in SOURCES. After testing each
upstream change, update the pinned SHA and files below, run python tools/sync_apps.py,
and commit the generated apps/ diff with this script. --check only compares bytes.
Pass --app AIPaint to sync just that tool. The website needs neither Git nor Python at runtime.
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
    "AIMusic": ("a6d40351f7f672357b647c50555e63c866a30258", (
        "index.html",
        "src/studio.css",
        "src/app.mjs",
        "src/core.mjs",
        "src/roll.mjs",
        "src/agent.mjs",
        "src/audio.mjs",
        "src/compose.mjs",
        "src/worker.mjs",
        "src/download.mjs",
        "src/recorded-samples.mjs",
        "src/study.mjs",
        "assets/bells/CREDITS.md",
        "assets/instruments/CREDITS.md",
        "assets/instruments/sources.json",
        "assets/instruments/rendered.json",
        "assets/bells/handbell.wav",
        "assets/bells/temple-bell.wav",
        "assets/bells/tubular-bell.wav",
        "assets/instruments/piano-low-soft.wav",
        "assets/instruments/piano-low-strong.wav",
        "assets/instruments/piano-mid-soft.wav",
        "assets/instruments/piano-mid-strong.wav",
        "assets/instruments/piano-high-soft.wav",
        "assets/instruments/piano-high-strong.wav",
        "assets/instruments/marimba-soft.wav",
        "assets/instruments/marimba-strong.wav",
        "assets/instruments/xylophone-soft.wav",
        "assets/instruments/xylophone-hard.wav",
        "assets/instruments/recorder-short.wav",
        "assets/instruments/recorder-sustain.wav",
        "assets/instruments/hat-closed.wav",
        "assets/instruments/acoustic-kick.wav",
        "assets/instruments/acoustic-snare.wav",
        "assets/instruments/hat-open.wav",
    )),
    "AIPaint": ("d15fea2002748fe0eb60b1813d2230cfe8a34325", (
        "index.html", "style.css", "modeler.html", "modeler.css", "examples/slime.json",
        "src/app.js", "src/agent.js", "src/core.js", "src/workspace.js", "src/samples.js",
        "src/tool-router.js", "src/modeler-app.js", "src/modeler-core.js",
    )),
    "shoot": ("41c7f186398629dbaa80fe162ff2a428f253556d", (
        "index.html", "style.css", "utils.js", "engine.js", "art.js", "arcade.js",
        "data/core.js", "data/library/enemies.js", "data/library/bosses.js",
        "data/library/bullets.js", "data/library/terrains.js", "data/library/scripts.js",
        "data/collision_lab_pack.js", "data/bullet_hell.js", "data/fantasy.js", "data/scifi.js",
    )),
    "GeoMaster": ("b30b957e8f65441eef97ad60f548abe505a520de", (
        "index.html", "src/app.js", "src/interaction.js", "src/geometry.js", "src/renderer.js",
    )),
    "p5geometry": ("3f757b94f0679e2bb3bbcdca56fbcf2d44ec772b", (
        "index.html", "studio.css", "src/studio.js", "src/patterns.js", "src/system/evaluator.js",
        "src/core/geometry.js", "src/core/math.js", "src/core/params.js", "src/core/transform.js",
    )),
    "calendar": ("34155b82612b5bb99916b23436a1045cd6958bb7", (
        "index.html", "calendar.css", "calendar-algorithms.js", "calendar-core.js",
        "calendar-extensions.js", "calendar-views.js", "data-export.js", "calendar-ui.js",
    )),
    "multimodal": ("005ba53195655ab16534093b1950c45b3bf536ea", (
        "index.html", "editor.css", "project-data.js", "geometry-adapter.js",
        "narrative-geometry.js", "prompt-core.js", "geometry-board.js", "main.js",
    )),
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
    print(len(files), "published files match the pinned source commits")


if __name__ == "__main__":
    main()
