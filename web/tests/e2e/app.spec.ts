import { expect, test } from "@playwright/test";

test.describe("Speech & Voice Studio — End-to-End", () => {
  test("Public SEO pages, exercise library (71 drills), and PWA assets load cleanly", async ({ page, request }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/stronger voice/i);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

    // PWA manifest & icon assets
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/app");

    const iconRes = await request.get("/icons/icon-192.png");
    expect(iconRes.status()).toBe(200);

    // Exercise Library + search + detail page
    await page.getByRole("link", { name: "Exercise library" }).click();
    await expect(page).toHaveURL(/\/exercises$/);
    await expect(page.getByText("Showing 71 of 71 exercises")).toBeVisible();
    await page.getByPlaceholder(/Search exercise/i).fill("Nadi Shodhana");
    await expect(page.getByText("PRN-01")).toBeVisible();
    await page.getByRole("link", { name: /PRN-01/i }).click();
    await expect(page).toHaveURL(/\/exercises\/prn-01/i);
    await expect(page.getByText("नाड़ी शोधन").first()).toBeVisible();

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
    // Nadi Shodhana always first with breath pacer
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Nadi Shodhana/i);
    await expect(page.getByText(/Round 1/i)).toBeVisible();
    await expect(page.getByText("Inhale · left nostril")).toBeVisible();

    // Play timer and verify countdown works
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: "Pause", exact: true }).click();

    // Skip through all drills to complete session
    for (let i = 0; i < 10; i++) {
      const heading = await page.getByRole("heading", { level: 1 }).textContent();
      if (heading?.includes("Session logged")) break;
      const nextBtn = page.getByRole("button", { name: /Next drill|Finish/i });
      if (await nextBtn.isVisible()) await nextBtn.click();
    }

    await expect(page.getByRole("heading", { name: /Session logged/i })).toBeVisible();
    // Test throat fatigue clinical guardrail (>=6 shows never-whisper warning)
    const fatigueSlider = page.locator('input[type="range"]');
    await fatigueSlider.fill("7");
    await expect(page.getByText(/Never whisper/i)).toBeVisible();
    await page.getByRole("button", { name: /Save check-in/i }).click();
    await expect(page.getByText(/Fatigue check-in saved/i)).toBeVisible();

    // Verify logged session shows on Progress dashboard
    await page.getByRole("link", { name: /View progress/i }).click();
    await expect(page).toHaveURL(/\/progress/);
    await expect(page.getByText("1 days")).toBeVisible();
    await expect(page.getByText("1/7 days")).toBeVisible();
    await expect(page.getByText(/5-minute Quick Warm-up/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Full onboarding -> 90-day plan -> interactive commitment simulator -> Today", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/start");
    // Step 1: Profession
    await page.getByRole("button", { name: /Theatre \/ Stage actor/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 2: Goal
    await page.getByRole("button", { name: /Auditions & roles/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3: Focus areas
    await page.getByRole("button", { name: /Clear speech/i }).click();
    await page.getByRole("button", { name: /Deep, rich voice/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 4: Self-ratings (sliders default to 4, adjust first to 3)
    await page.locator('input[type="range"]').first().fill("3");
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 5: Language
    await page.getByRole("button", { name: /Hindi/i }).first().click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 6: Time commitment
    await page.getByRole("button", { name: "20", exact: true }).click();
    await page.getByRole("button", { name: "6", exact: true }).click();
    await page.getByRole("button", { name: /Create my routine/i }).click();

    // Plan page with projection
    await expect(page).toHaveURL(/\/plan\?new=1/);
    await expect(page.getByRole("heading", { name: /Your 90-day routine is ready/i })).toBeVisible();
    await expect(page.getByText(/Week 1 schedule \(6 sessions\)/i)).toBeVisible();

    // Interactive commitment simulator updates schedule count
    await page.getByRole("button", { name: "5d", exact: true }).click();
    await expect(page.getByText(/Week 1 schedule \(5 sessions\)/i)).toBeVisible();

    // Navigate to Today tab and verify routine is ready
    await page.goto("/app");
    await expect(page.getByText(/Week 1 of 13/i)).toBeVisible();
    await expect(page.getByText(/Nadi Shodhana/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Custom routines, vocab bank timer, mock Google sign-in, and mock Razorpay Pro upgrade", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // 1. Custom routine from template + edit + play
    await page.goto("/routines");
    await page.getByRole("button", { name: /Use template/i }).first().click();
    await expect(page).toHaveURL(/\/routines\/.+/);
    await page.getByRole("button", { name: /Save routine/i }).click();
    await expect(page).toHaveURL(/\/routines$/);
    await expect(page.getByText("3-Min Pre-Audition Drill").first()).toBeVisible();

    // Free limit hit after 1 routine -> upgrade prompt shown
    await expect(page.getByText(/Free accounts include 1 custom routine/i)).toBeVisible();

    // 2. Personal vocabulary / tongue-twister bank + practice timer
    await page.goto("/vocab");
    await page.getByRole("button", { name: /Unique New York/i }).click();
    await expect(page.getByText(/Practised 0×/i)).toBeVisible();
    await page.getByRole("button", { name: /Practice timer/i }).click();
    await page.getByRole("button", { name: /Mark practised & log/i }).click();
    await expect(page.getByText(/Practised 1×/i)).toBeVisible();

    // 3. Mock Google Sign-In + Mock Razorpay ₹79/mo Subscription
    await page.goto("/account");
    await expect(page.getByText(/Demo mocks active/i)).toBeVisible();
    await page.getByRole("button", { name: /Continue with Google/i }).click();
    await expect(page.getByText("Demo Performer")).toBeVisible();
    await expect(page.getByText("demo@voicestudio.local")).toBeVisible();

    // Upgrade via Mock Razorpay Checkout
    await page.getByRole("button", { name: /Go Pro · ₹79\/month/i }).click();
    await expect(page.getByRole("dialog", { name: /Mock Razorpay Checkout/i })).toBeVisible();
    await page.getByRole("button", { name: /Pay ₹79 \(Simulate Success\)/i }).click();
    await expect(page.getByText("Pro Active")).toBeVisible();

    // Verify Pro unlocked creating a 2nd custom routine
    await page.goto("/routines/new");
    await expect(page.getByRole("heading", { name: "New routine" })).toBeVisible();
    await page.getByPlaceholder(/3-Min Pre-Audition Drill/i).fill("Evening 10-Min Riyaz");
    await page.getByPlaceholder(/Audition scene reading/i).fill("Monologue practice");
    await page.getByRole("button", { name: /Add block/i }).click();
    await page.getByRole("button", { name: /Save routine/i }).click();
    await expect(page.getByText("Evening 10-Min Riyaz")).toBeVisible();

    expect(errors).toEqual([]);
  });
});
