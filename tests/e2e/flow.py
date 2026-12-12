import re, sys
from playwright.sync_api import sync_playwright, expect

B = "http://localhost:3000"
errs = []
def step(m): print("✓", m, flush=True)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={"width": 1366, "height": 900}, geolocation={"latitude": 16.5062, "longitude": 80.648}, permissions=["geolocation"])
    pg = ctx.new_page()
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))

    pg.goto(B + "/"); pg.wait_for_load_state("networkidle")
    pg.screenshot(path="01_landing.jpg", full_page=True, type="jpeg", quality=65); step("landing")

    # protected route redirects to login with next
    pg.goto(B + "/detect"); pg.wait_for_url(re.compile(r"/login\?next=%2Fdetect")); step("protected redirect → login")

    # register (client-side validation first)
    pg.goto(B + "/register"); pg.wait_for_load_state("networkidle")
    pg.get_by_label("Full name").fill("Ravi Kumar")
    pg.get_by_label("Email").fill("ravi@example.com")
    pg.get_by_label(re.compile(r"^Password")).fill("short")
    pg.get_by_role("checkbox").check()
    pg.get_by_role("button", name="Create account").click()
    expect(pg.get_by_text("Use at least 8 characters.")).to_be_visible(); step("register client validation")
    pg.get_by_label(re.compile(r"^Password")).fill("kisan2026Safe")
    pg.get_by_text("తెలుగు").first.click()
    pg.screenshot(path="02_register.jpg", type="jpeg", quality=70)
    pg.get_by_role("button", name="Create account").click()
    pg.wait_for_url(B + "/dashboard"); pg.wait_for_load_state("networkidle")
    expect(pg.get_by_role("heading", name=re.compile("Ravi"))).to_be_visible()
    expect(pg.get_by_text("Welcome to AgriSmart AI").first).to_be_visible()
    pg.wait_for_timeout(600)
    pg.screenshot(path="03_dashboard_new.jpg", full_page=True, type="jpeg", quality=65); step("registered → dashboard with real data")

    # set location from dashboard weather card
    pg.get_by_role("button", name="Use my location").click()
    expect(pg.get_by_text("Farm location saved")).to_be_visible()
    expect(pg.get_by_text("Partly cloudy")).to_be_visible(timeout=10000); step("geolocation saved → weather loaded")

    # notifications bell
    pg.get_by_role("button", name=re.compile("Notifications, 1 unread")).click()
    pg.get_by_role("button", name="Mark all read").click()
    expect(pg.get_by_role("button", name=re.compile(r"^Notifications$"))).to_be_visible(); step("notifications mark-all-read")
    pg.keyboard.press("Escape")

    # profile
    pg.goto(B + "/profile"); pg.wait_for_load_state("networkidle")
    pg.get_by_label("District").fill("Krishna")
    pg.get_by_label("State").select_option("Andhra Pradesh")
    pg.get_by_label("Pincode").fill("12")
    pg.get_by_role("button", name="Rice / Paddy").click()
    pg.get_by_role("button", name="Chilli").click()
    pg.get_by_role("button", name="Tomato").click()
    pg.get_by_role("button", name="Save changes").click()
    expect(pg.get_by_text("Enter a valid 6-digit pincode.")).to_be_visible(); step("profile validation")
    pg.get_by_label("Pincode").fill("521001")
    pg.get_by_label("Phone (optional)").fill("+91 98765 43210")
    pg.get_by_role("button", name="Save changes").click()
    expect(pg.get_by_text("Profile saved")).to_be_visible()
    expect(pg.get_by_text("100%").first).to_be_visible(); step("profile saved, 100% complete")
    pg.screenshot(path="04_profile.jpg", full_page=True, type="jpeg", quality=65)

    # detect: blurry → rejected, good → honest unavailable
    pg.goto(B + "/detect"); pg.wait_for_load_state("networkidle")
    expect(pg.get_by_label("Crop")).to_have_value("rice"); step("detect preselects my crop")
    pg.get_by_label("Crop").select_option("tomato")
    pg.locator('input[aria-label="Choose photo from gallery"]').set_input_files("blurry.jpg")
    pg.get_by_role("button", name="Analyse photo").click()
    expect(pg.get_by_text("Please retake this photo")).to_be_visible(); step("blurry photo rejected by backend quality gate")
    pg.screenshot(path="05_detect_rejected.jpg", type="jpeg", quality=70)
    pg.get_by_role("button", name="Remove photo").click()
    pg.locator('input[aria-label="Choose photo from gallery"]').set_input_files("leaf.jpg")
    pg.get_by_role("button", name="Analyse photo").click()
    expect(pg.get_by_text("Photo quality looks good")).to_be_visible()
    expect(pg.get_by_text(re.compile("not available yet"))).to_be_visible(); step("good photo → honest 'model unavailable'")
    pg.screenshot(path="06_detect_ok.jpg", type="jpeg", quality=70)

    # crops
    pg.goto(B + "/crops"); pg.wait_for_load_state("networkidle")
    pg.get_by_label("Search crops").fill("మిరప")
    expect(pg.get_by_role("heading", name="Chilli")).to_be_visible(); step("crop search in Telugu")
    pg.get_by_label("Search crops").fill("")
    pg.screenshot(path="07_crops.jpg", full_page=True, type="jpeg", quality=65)

    # dashboard after profile complete
    pg.goto(B + "/dashboard"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(800)
    pg.screenshot(path="08_dashboard.jpg", full_page=True, type="jpeg", quality=65)

    # session persists across reload
    pg.reload(); pg.wait_for_load_state("networkidle")
    expect(pg.get_by_role("heading", name=re.compile("Ravi"))).to_be_visible(); step("session survives reload")

    # logout + login + wrong password
    pg.get_by_role("button", name="Sign out").first.click()
    pg.wait_for_url(re.compile("/login")); step("logout")
    pg.goto(B + "/dashboard"); pg.wait_for_url(re.compile("/login")); step("dashboard blocked after logout")
    pg.get_by_label("Email").fill("ravi@example.com"); pg.get_by_label(re.compile(r"^Password")).fill("wrongpass1")
    pg.get_by_role("button", name="Sign in").click()
    expect(pg.get_by_text("Email or password is incorrect.")).to_be_visible(); step("wrong password error")
    pg.screenshot(path="09_login_error.jpg", type="jpeg", quality=70)
    pg.get_by_label(re.compile(r"^Password")).fill("kisan2026Safe"); pg.get_by_role("button", name="Sign in").click()
    pg.wait_for_url(B + "/dashboard"); step("login")

    # mobile views
    m = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    mp = m.new_page()
    mp.goto(B + "/login"); mp.get_by_label("Email").fill("ravi@example.com"); mp.get_by_label(re.compile(r"^Password")).fill("kisan2026Safe")
    mp.get_by_role("button", name="Sign in").click(); mp.wait_for_url(B + "/dashboard"); mp.wait_for_load_state("networkidle"); mp.wait_for_timeout(800)
    mp.screenshot(path="10_m_dashboard.jpg", full_page=True, type="jpeg", quality=55)
    mp.goto(B + "/detect"); mp.wait_for_load_state("networkidle"); mp.screenshot(path="11_m_detect.jpg", type="jpeg", quality=60)
    mp.goto(B + "/"); mp.wait_for_load_state("networkidle"); mp.screenshot(path="12_m_landing.jpg", type="jpeg", quality=60)
    step("mobile screens")
    br.close()

real = [e for e in errs if "Failed to load resource" not in e]
print("console errors:", real or "none")
print("401/4xx resource logs (expected from wrong-password test):", len(errs) - len(real))
