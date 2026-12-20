import { expect, test } from "@playwright/test";

test.describe("Speech & Voice Studio — End-to-End", () => {
  test("Public SEO pages, PWA assets, and anti-crawl exercise bank gate work cleanly", async ({ page, request }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/stronger voice/i);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

    // PWA manifest, icons & robots.txt (disallows /exercises)
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/app");

    const iconRes = await request.get("/icons/icon-192.png");
    expect(iconRes.status()).toBe(200);

    const robotsText = await (await request.get("/robots.txt")).text();
    expect(robotsText).toContain("Disallow: /exercises");

    // Exercise bank MUST be locked for unauthenticated guests
    await page.goto("/exercises", { waitUntil: "networkidle" });
    await expect(page.getByText(/Unlock your full 90-day program/i)).toBeVisible();
    await expect(page.getByText("Showing 71 of 71 exercises")).toHaveCount(0);

    await page.goto("/exercises/prn-01", { waitUntil: "networkidle" });
    await expect(page.getByText(/Unlock your full 90-day program/i)).toBeVisible();
    await expect(page.getByText("नाड़ी शोधन")).toHaveCount(0);

    // Pricing, Help, Legal pages (Razorpay compliance)
    for (const path of ["/pricing", "/help", "/about", "/contact", "/privacy", "/terms", "/refund-policy"]) {
      const res = await page.goto(path, { waitUntil: "networkidle" });
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test("Free guest can run 5-min Quick Warm-up with breath pacer & log session", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/practice?type=quick&min=5");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Nadi Shodhana/i);
    await expect(page.getByText(/Round 1/i)).toBeVisible();
    await expect(page.getByText("Inhale · left nostril")).toBeVisible();

    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: "Pause", exact: true }).click();

    for (let i = 0; i < 10; i++) {
      const heading = await page.getByRole("heading", { level: 1 }).textContent();
      if (heading?.includes("Session logged")) break;
      const nextBtn = page.getByRole("button", { name: /Next drill|Finish/i });
      if (await nextBtn.isVisible()) await nextBtn.click();
    }

    await expect(page.getByRole("heading", { name: /Session logged/i })).toBeVisible();
    await page.locator('input[type="range"]').fill("7");
    await expect(page.getByText(/Never whisper/i)).toBeVisible();
    await page.getByRole("button", { name: /Save check-in/i }).click();
    await expect(page.getByText(/Fatigue check-in saved/i)).toBeVisible();

    await page.getByRole("link", { name: /View progress/i }).click();
    await expect(page).toHaveURL(/\/progress/);
    await expect(page.getByText("1 days")).toBeVisible();
    await expect(page.getByText("1/7 days")).toBeVisible();
    await expect(page.getByText(/5-minute Quick Warm-up/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Onboarding supports merged actor/goal, all 6 focus areas, and enforces Free 5-10m & 2-week limits", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/start");
    // Step 1: Merged Actor (Stage & Screen)
    await page.getByRole("button", { name: /Actor \(Stage & Screen\)/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 2: Merged Auditions, roles & live stage
    await page.getByRole("button", { name: /Auditions, roles & live stage/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3: Select ALL 6 focus areas (no 3-option cap)
    await page.getByRole("button", { name: /Select all 6/i }).click();
    await expect(page.getByText("6 of 6 selected")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 4: All 6 self-rating sliders present
    await expect(page.locator('input[type="range"]')).toHaveCount(6);
    await page.locator('input[type="range"]').first().fill("3");
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 5: Language
    await page.getByRole("button", { name: /Hindi/i }).first().click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 6: Free users cannot pick 60 min (locked behind Pro), can pick 5 or 10 min
    await page.getByRole("button", { name: /^60/ }).click();
    await expect(page.getByText(/15–60 minute routines and the full 90-day course are part of/i)).toBeVisible();
    await page.getByRole("button", { name: "10", exact: true }).click();
    await page.getByRole("button", { name: "6", exact: true }).click();
    await page.getByRole("button", { name: /Create my routine/i }).click();

    // Plan shows 2-week starter routine & 10m/day limit
    await expect(page).toHaveURL(/\/plan\?new=1/);
    await expect(page.getByRole("heading", { name: /Your 2-week starter routine is ready/i })).toBeVisible();
    await expect(page.getByText(/Week 1 schedule \(6 sessions · 10m\/day\)/i)).toBeVisible();

    // Trying 60m on plan shows Pro nudge; switching days updates schedule
    await page.getByRole("button", { name: /60m/ }).click();
    await expect(page.getByText(/15–60 min daily routines & 90-day progression/i)).toBeVisible();
    await page.getByRole("button", { name: "5d", exact: true }).click();
    await expect(page.getByText(/Week 1 schedule \(5 sessions · 10m\/day\)/i)).toBeVisible();

    // Today view shows Week 1 of 2 for Free tier
    await page.goto("/app");
    await expect(page.getByText(/Week 1 of 2/i)).toBeVisible();
    await expect(page.getByText(/Nadi Shodhana/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Custom routines, vocab timer, mock Google sign-in, mock Razorpay Pro upgrade unlock 71-exercise bank", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // 1. Custom routine from template (free limit = 1)
    await page.goto("/routines");
    await page.getByRole("button", { name: /Use template/i }).first().click();
    await expect(page).toHaveURL(/\/routines\/.+/);
    // Free user cannot browse 71-exercise bank inside routine editor
    await expect(page.getByText(/Browsing the 71-exercise bank requires a Pro subscription/i)).toBeVisible();
    await page.getByRole("button", { name: /Save routine/i }).click();
    await expect(page).toHaveURL(/\/routines$/);
    await expect(page.getByText("3-Min Pre-Audition Drill").first()).toBeVisible();
    await expect(page.getByText(/Free accounts include 1 custom routine/i)).toBeVisible();

    // 2. Vocab bank + timer
    await page.goto("/vocab");
    await page.getByRole("button", { name: /Unique New York/i }).click();
    await expect(page.getByText(/Practised 0×/i)).toBeVisible();
    await page.getByRole("button", { name: /Practice timer/i }).click();
    await page.getByRole("button", { name: /Mark practised & log/i }).click();
    await expect(page.getByText(/Practised 1×/i)).toBeVisible();

    // 3. Mock Google Sign-In (signed in, still Free -> exercise bank still locked)
    await page.goto("/account");
    await expect(page.getByText(/Demo mocks active/i)).toBeVisible();
    await page.getByRole("button", { name: /Continue with Google/i }).click();
    await expect(page.getByText("Demo Performer")).toBeVisible();

    await page.goto("/exercises", { waitUntil: "networkidle" });
    await expect(page.getByText(/exclusive to Pro members/i)).toBeVisible();

    // 4. Upgrade via Mock Razorpay ₹79/mo Checkout -> unlocks 71-exercise bank & unlimited routines
    await page.getByRole("button", { name: /Go Pro · ₹79\/month/i }).click();
    await expect(page.getByRole("dialog", { name: /Mock Razorpay Checkout/i })).toBeVisible();
    await page.getByRole("button", { name: /Pay ₹79 \(Simulate Success\)/i }).click();

    // Now /exercises is immediately unlocked!
    await expect(page.getByText("Showing 71 of 71 exercises")).toBeVisible();
    await page.getByPlaceholder(/Search exercise/i).fill("Nadi Shodhana");
    await page.getByRole("link", { name: /PRN-01/i }).click();
    await expect(page).toHaveURL(/\/exercises\/prn-01/i);
    await expect(page.getByText("नाड़ी शोधन").first()).toBeVisible();

    // Pro user can create a 2nd custom routine & browse 71-exercise picker
    await page.goto("/routines/new");
    await expect(page.getByRole("button", { name: /Add exercise from bank \(71 drills\)/i })).toBeVisible();
    await page.getByPlaceholder(/3-Min Pre-Audition Drill/i).fill("Evening 10-Min Riyaz");
    await page.getByPlaceholder(/Audition scene reading/i).fill("Monologue practice");
    await page.getByRole("button", { name: /Add block/i }).click();
    await page.getByRole("button", { name: /Save routine/i }).click();
    await expect(page.getByText("Evening 10-Min Riyaz")).toBeVisible();

    expect(errors).toEqual([]);
  });
});
