"""Generate the loopback-only Umbrel package from the production package."""
import base64
import re
import shutil
import sys
from pathlib import Path

STORE_ID = "roninlocal"
APP_ID = f"{STORE_ID}-roninui"


def replace_once(text, pattern, replacement):
    text, count = re.subn(pattern, lambda _: replacement, text, flags=re.MULTILINE)
    if count != 1:
        raise ValueError(f"Expected one production template entry matching {pattern!r}, found {count}")
    return text


def render(template, destination, image):
    if not re.fullmatch(r"127\.0\.0\.1:18547/roninui@sha256:[a-f0-9]{64}", image):
        raise ValueError("Expected a loopback registry image pinned by manifest digest")
    destination.mkdir()
    app = destination / APP_ID
    shutil.copytree(template, app)
    manifest_path = app / "umbrel-app.yml"
    manifest = manifest_path.read_text()
    version = re.search(r'^version: "([^"]+)"$', manifest, flags=re.MULTILINE)
    if not version:
        raise ValueError("Expected a quoted package version")
    icon = base64.b64encode((app / "icon.svg").read_bytes()).decode("ascii")
    manifest = replace_once(manifest, r"^id: denny-roninui$", f"id: {APP_ID}")
    manifest = replace_once(manifest, r'^version: "[^"]+"$', f'version: "{version[1]}.local.h{image.split(":")[-1][:16]}"')
    manifest = replace_once(manifest, r"^icon: .+$", f"icon: data:image/svg+xml;base64,{icon}")
    manifest = replace_once(manifest, r"^port: 8470$", "port: 18471")
    manifest = replace_once(manifest, r"^gallery:\n(?:  - [^\n]+\n)+", "gallery: []\n")
    manifest = replace_once(manifest, r"^repo: .+$", "repo: https://git.ronindojo.io/Ronin/monorepo")
    manifest_path.write_text(manifest)
    compose_path = app / "docker-compose.yml"
    compose = replace_once(compose_path.read_text(), r"^    image: .+$", f"    image: {image}")
    compose = replace_once(compose, r"^      APP_HOST: denny-roninui_web_1$", f"      APP_HOST: {APP_ID}_web_1")
    if re.search(r"^      APP_ID:", compose, flags=re.MULTILINE):
        compose = replace_once(compose, r"^      APP_ID: .+$", f"      APP_ID: {APP_ID}")
    else:
        compose = replace_once(compose, r'^      USE_REAL_DATA: "true"$', f'      USE_REAL_DATA: "true"\n      APP_ID: {APP_ID}')
    compose_path.write_text(compose.replace("APP_DENNY_RONINUI_", "APP_RONINLOCAL_RONINUI_"))
    exports = app / "exports.sh"
    exports.write_text(exports.read_text().replace("APP_DENNY_RONINUI_", "APP_RONINLOCAL_RONINUI_"))
    (destination / "umbrel-app-store.yml").write_text(f"id: {STORE_ID}\nname: RoninUI local\n")


if __name__ == "__main__":
    template, destination, image = sys.argv[1:]
    render(Path(template), Path(destination), image)
