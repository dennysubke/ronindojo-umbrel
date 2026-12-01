"""Smoke-test the production app. Native owner actions are intercepted before execution."""
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = os.environ["RONINUI_TEST_URL"].rstrip("/")
password = os.environ["RONINUI_TEST_PASSWORD"]
cookie_name = os.environ.get("APP_ID", "denny-roninui").replace("-", "_") + "_session"
desktop = "http://dashboard.test"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 1280, "height": 850})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    context.route(desktop + "/**", lambda route: route.fulfill(
        status=200, content_type="text/html", body="<title>Umbrel test destination</title>"))
    page.goto(base + "/system", wait_until="domcontentloaded")
    expect(page.get_by_role("button", name="Sign In", exact=True)).to_be_visible(timeout=30000)
    # The first visit receives an SSR login form before the client attaches handlers.
    page.wait_for_function("() => !document.body.inert")
    page.get_by_placeholder("Password", exact=True).fill("incorrect-test-password")
    page.get_by_role("button", name="Sign In", exact=True).click()
    expect(page.get_by_text("Invalid RoninUI app password")).to_be_visible(timeout=15000)
    page.get_by_placeholder("Password", exact=True).fill(password)
    page.get_by_role("button", name="Sign In", exact=True).click()
    expect(page.get_by_role("button", name="Restart device", exact=True)).to_be_visible(timeout=30000)
    assert urlsplit(page.url).path == "/system"
    assert any(c["name"] == cookie_name and c["httpOnly"] for c in context.cookies())
    page.evaluate("(origin) => localStorage.setItem('roninui.umbrel.dashboard-origin', origin)", desktop)
    for name, path in [
        ("Restart device", "/settings?dialog=restart"),
        ("Shut down device", "/settings?dialog=shutdown"),
        ("Check for updates", "/settings/software-update"),
    ]:
        page.get_by_role("button", name=name, exact=True).click()
        page.wait_for_url(desktop + path, wait_until="domcontentloaded")
        page.goto(base + "/system", wait_until="domcontentloaded")
    for path in ["/overview", "/bitcoin-core", "/dojo", "/applications", "/settings", "/logs", "/troubleshooting"]:
        response = page.goto(base + path, wait_until="domcontentloaded")
        assert response and response.ok, f"{path}: {response.status if response else 'No response'}"
        expect(page.get_by_text("Something went wrong", exact=True)).to_have_count(0)
    assert not errors, errors
    browser.close()
    print("Authenticated RoninUI routes and all three umbrelOS system actions passed.")
