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
    expect(page.get_by_text("Use your RoninDojo app password, available in the Umbrel app menu.")).to_be_visible()
    # The first visit receives an SSR login form before the client attaches handlers.
    page.wait_for_function("() => !document.body.inert")
    page.get_by_placeholder("Password", exact=True).fill("incorrect-test-password")
    page.get_by_role("button", name="Sign In", exact=True).click()
    expect(page.get_by_text("Invalid RoninDojo app password")).to_be_visible(timeout=15000)
    page.get_by_placeholder("Password", exact=True).fill(password)
    page.get_by_role("button", name="Sign In", exact=True).click()
    expect(page.get_by_role("button", name="Restart device", exact=True)).to_be_visible(timeout=30000)
    expect(page).to_have_title("System | RoninDojo")
    expect(page.get_by_role("button", name="RoninDojo", exact=True)).to_be_visible()
    icon = page.locator('link[rel="icon"]')
    expect(icon).to_have_attribute("href", "/RoninDojo-01f.svg")
    svg = context.request.get(base + icon.get_attribute("href")).text()
    assert ".cls-1{fill:#c11f20;}" in svg and ".cls-2{fill:#000000;}" in svg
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
        if path == "/overview":
            expect(page).to_have_title("Overview | RoninDojo")
        expect(page.get_by_text("Something went wrong", exact=True)).to_have_count(0)
    app_id = os.environ.get("APP_ID", "denny-roninui")
    for route, label, destination in [
        ("/dojo", "Dojo settings", f"/?dialog=app-settings&app={app_id}"),
        ("/troubleshooting", "Open Dojo logs", f"/settings?dialog=troubleshoot&app={app_id}"),
    ]:
        page.goto(base + route, wait_until="domcontentloaded")
        page.get_by_role("button", name=label, exact=True).click()
        page.wait_for_url(desktop + destination, wait_until="domcontentloaded")
    page.goto(base + "/logs/nodejs", wait_until="domcontentloaded")
    expect(page.get_by_text("RoninUI and Dojo", exact=True)).to_be_visible()
    page.get_by_role("button", name="Open logs", exact=True).first.click()
    page.wait_for_url(desktop + f"/settings?dialog=troubleshoot&app={app_id}")
    fixture_key = os.environ.get("RONINUI_TEST_DOJO_ADMIN_KEY")
    if fixture_key:
        page.goto(base + "/dojo", wait_until="domcontentloaded")
        page.get_by_role("button", name="Maintenance Tool", exact=True).click()
        expect(page.get_by_role("textbox", name="Dojo administrator key")).to_have_count(0)
        with page.expect_response(lambda response: response.request.method == "POST") as key_response:
            page.get_by_role("button", name="Show administrator key", exact=True).click()
        assert "no-store" in key_response.value.headers.get("cache-control", "")
        expect(page.get_by_role("textbox", name="Dojo administrator key")).to_have_value(fixture_key)
        page.keyboard.press("Escape")
        page.get_by_role("button", name="Maintenance Tool", exact=True).click()
        expect(page.get_by_role("button", name="Show administrator key", exact=True)).to_be_visible()
    assert not errors, errors
    browser.close()
    print("Authenticated RoninUI routes and all three umbrelOS system actions passed.")
