"""Build a portable, offline HTML/ZIP. Usage: python build.py v0.12 [--allow-missing-art]."""
import argparse, base64, json, re, shutil, zipfile
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("version")
p.add_argument("--allow-missing-art", action="store_true")
p.add_argument("--pages", action="store_true", help="Also build the split static site in docs/.")
a = p.parse_args()
if not re.fullmatch(r"v[0-9]+(?:\.[0-9]+)+", a.version):
    p.error("Use a version such as v0.12.")
root = Path(__file__).resolve().parent
art, missing = {}, []
CARD_COUNT = 30
for i in range(CARD_COUNT):
    f = root / "art" / f"{i:02}.jpg"
    if f.is_file():
        b = f.read_bytes()
        if not b.startswith(b"\xff\xd8\xff"):
            p.error(f"{f.name} is not a JPEG.")
        art[i] = "data:image/jpeg;base64," + base64.b64encode(b).decode("ascii")
    else:
        missing.append(i)
if missing and not a.allow_missing_art:
    p.error(f"Missing card illustrations: {missing}.")
leaders = {}
for i in range(3):
    f = root / "art" / "leaders" / f"{i:02}.jpg"
    if f.is_file():
        b = f.read_bytes()
        if not b.startswith(b"\xff\xd8\xff"):
            p.error(f"{f.name} is not a JPEG.")
        leaders[i] = "data:image/jpeg;base64," + base64.b64encode(b).decode("ascii")
if a.version != "v0.12" and len(leaders) < 2 and not a.allow_missing_art:
    p.error("At least two leader portraits are required.")
def read_jpegs(folder, ids):
    result = {}
    for i in ids:
        f = root / folder / f"{i:02}.jpg"
        if not f.is_file():
            continue
        data = f.read_bytes()
        if not data.startswith(b"\xff\xd8\xff"):
            p.error(f"{f.relative_to(root)} is not a JPEG.")
        result[i] = "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")
    return result

signature_ids = (6, 8, 9, 19)
full_art = read_jpegs(Path("art/full"), signature_ids)
version = tuple(int(n) for n in a.version[1:].split("."))
if version >= (0,14) and not a.allow_missing_art:
    if set(full_art) != set(signature_ids) or len(leaders) != 3:
        p.error("This release requires all four full-art cards and three leader skins.")
    if not all((root / f).is_file() for f in ("fx.js", "fx.css")):
        p.error("Combat effects sources are missing.")
def source(name):
    f = root / name
    return f.read_text(encoding="utf-8") if f.is_file() else ""
shell = source("shell.html")
name = f"Resonance-TCG-{a.version}"
out = root / "dist"
out.mkdir(exist_ok=True)
html = out / f"{name}.html"
replacements = {
    "__VERSION__": a.version,
    "__ART__": json.dumps(art),
    "__LEADER_ART__": json.dumps(leaders),
    "__STYLE__": source("style.css"),
    "__CARDS__": source("cards.js"),
    "__ENGINE__": source("engine.js"),
    "__UI__": source("ui.js"),
    "__FX__": source("fx.js"),
    "__FX_CSS__": source("fx.css"),
}
if "__FULL_ART__" in shell:
    replacements["__FULL_ART__"] = json.dumps(full_art)
else:
    # Transitional support while the shell's asset declaration is being updated.
    replacements["__LEADER_ART__"] += ", FULL_ART=" + json.dumps(full_art)
html.write_text(re.sub(r"__[A-Z_]+__", lambda m: replacements.get(m[0], m[0]), shell), encoding="utf-8")
with zipfile.ZipFile(out / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as z:
    z.write(html, html.name)
    z.write(root / "README.md", "遊び方.md")
print(f"Built {html.name} with {len(art)}/{CARD_COUNT} card illustrations and {len(leaders)} leader skins.")

if a.pages:
    # Publish ordinary static files, no bundled/base64 images or inline code.
    docs = root / "docs"
    docs.mkdir(exist_ok=True)
    (docs / ".nojekyll").touch()
    styles = docs / "css"
    scripts = docs / "js"
    styles.mkdir(exist_ok=True)
    scripts.mkdir(exist_ok=True)
    for f in ("style.css", "fx.css"):
        shutil.copyfile(root / f, styles / f)
    for f in ("cards.js", "engine.js", "fx.js", "ui.js"):
        shutil.copyfile(root / f, scripts / f)
    def paths(items, folder):
        return {i: f"art/{folder}{i:02}.jpg" for i in items}
    (scripts / "art-assets.js").write_text(
        "// Absolute URLs also work in CSS custom properties on external stylesheets.\n"
        "const resolveArt=items=>Object.fromEntries(Object.entries(items).map(([id,url])=>[id,new URL(url,document.baseURI).href]));\n"
        "const ART=resolveArt(" + json.dumps(paths(art, "")) +
        "), LEADER_ART=resolveArt(" + json.dumps(paths(leaders, "leaders/")) +
        "), FULL_ART=resolveArt(" + json.dumps(paths(full_art, "full/")) + ");\n",
        encoding="utf-8",
    )
    for items, folder in ((art, ""), (leaders, "leaders/"), (full_art, "full/")):
        (docs / "art" / folder).mkdir(parents=True, exist_ok=True)
        for i in items:
            f = Path("art") / folder / f"{i:02}.jpg"
            shutil.copyfile(root / f, docs / f)
    split = shell.replace("<style>__STYLE__</style>", '<link rel="stylesheet" href="css/style.css">')
    split = split.replace('<style id="battle-effects">__FX_CSS__</style>', '<link rel="stylesheet" id="battle-effects" href="css/fx.css">')
    split = split.replace('<script id="art-assets">const ART=__ART__, LEADER_ART=__LEADER_ART__, FULL_ART=__FULL_ART__;</script>',
                          '<script src="js/art-assets.js"></script>')
    for key, file in (("CARDS","cards.js"),("ENGINE","engine.js"),("FX","fx.js"),("UI","ui.js")):
        split = split.replace("<script>__"+key+"__</script>", '<script src="js/'+file+'"></script>')
    split = split.replace("__VERSION__", a.version)
    if re.search(r"__[A-Z_]+__", split):
        p.error("Unresolved placeholder in Pages HTML.")
    (docs / "index.html").write_text(split, encoding="utf-8")
    print(f"Built split Pages entry point with {len(art)+len(leaders)+len(full_art)} JPEG files.")
