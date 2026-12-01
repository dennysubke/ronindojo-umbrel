"""Exercise the shipped UI on the ordinary HTTP origin used by an Umbrel LAN."""
import os
import shutil
import sys
from http.client import HTTPConnection

from playwright.sync_api import expect, sync_playwright


host = sys.argv[1]
origin = "http://umbrel:8470"
path = "/sign-in?callbackUrl=%2Foverview"


def page_policy(protocol):
    conn = HTTPConnection(host, 8470, timeout=15)
    try:
        conn.request("GET", path, headers={"Host": "umbrel:8470", "X-Forwarded-Proto": protocol})
        response = conn.getresponse()
        assert response.status == 200
        return {part.strip() for part in response.getheader("Content-Security-Policy", "").split(";")}
    finally:
        conn.close()


with sync_playwright() as pw:
    chrome = os.environ.get("CHROMIUM_BIN") or shutil.which("google-chrome")
    assert chrome, "Set CHROMIUM_BIN or install Google Chrome."
    browser = pw.chromium.launch(executable_path=chrome, args=[f"--host-resolver-rules=MAP umbrel {host}"])
    page = browser.new_page(**pw.devices["Pixel 7"])
    page_errors = []
    failed_assets = []
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.on("requestfailed", lambda req: failed_assets.append(req.url) if "/assets/" in req.url else None)
    response = page.goto(origin + path, wait_until="domcontentloaded")
    assert response and response.status == 200
    assert not page.evaluate("window.isSecureContext"), "The test must use a plain HTTP LAN origin."
    assert not failed_assets, failed_assets
    page.wait_for_function("() => !document.body.inert")
    expect(page.get_by_role("button", name="Sign In", exact=True)).to_be_visible()
    assert page.evaluate("() => [...document.styleSheets].some(sheet => sheet.href?.endsWith('.css') && sheet.cssRules.length)")
    page.get_by_placeholder("Password", exact=True).fill(os.environ["APP_PASSWORD"])
    page.get_by_role("button", name="Sign In", exact=True).click()
    page.wait_for_url(origin + "/overview")
    expect(page.get_by_role("heading", name="Overview", exact=True).first).to_be_visible()
    assert not page_errors, page_errors
    assert not failed_assets, failed_assets
    browser.close()

http_policy = page_policy("http")
https_policy = page_policy("https")
assert "default-src 'self'" in http_policy
assert "upgrade-insecure-requests" not in http_policy
assert https_policy == http_policy | {"upgrade-insecure-requests"}
print("RoninDojo signed in over LAN HTTP and preserved HTTPS document policy.")
