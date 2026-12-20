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

    // 4. Upgrade via Mock Razorpay 3-Month INR Checkout -> unlocks backend-served 71-exercise bank & unlimited routines
    await page.getByRole("button", { name: /INR/i }).click();
    await page.getByRole("button", { name: /Go Pro · ₹200\/3 months/i }).click();
    await expect(page.getByRole("dialog", { name: /Mock Razorpay Checkout/i })).toBeVisible();
    await page.getByRole("button", { name: /Pay ₹200 \(Simulate Success\)/i }).click();

    // Now /exercises is immediately unlocked via backend API!
    await expect(page.getByText("Showing 71 of 71 exercises")).toBeVisible();
    await page.getByPlaceholder(/Search exercise/i).fill("Nadi Shodhana");
    await page.getByRole("link", { name: /PRN-01/i }).click();
    await expect(page).toHaveURL(/\/exercises\/prn-01/i);
    await expect(page.getByText("नाड़ी शोधन").first()).toBeVisible();
    await expect(page.getByRole("img", { name: /Nadi Shodhana/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Play audio guide/i })).toBeVisible();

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

  test("Voice & Pronunciation Check analyzes uploaded WAV pitch locally, flags Hindi words, and saves to My bank", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // Synthesize a valid 1.6s 16kHz mono 16-bit WAV at 140 Hz with a trailing volume drop
    const sr = 16000;
    const n = Math.floor(sr * 1.6);
    const buf = Buffer.alloc(44 + n * 2);
    buf.write("RIFF", 0);
    buf.writeUInt32LE(36 + n * 2, 4);
    buf.write("WAVEfmt ", 8);
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(sr, 24);
    buf.writeUInt32LE(sr * 2, 28);
    buf.writeUInt16LE(2, 32);
    buf.writeUInt16LE(16, 34);
    buf.write("data", 36);
    buf.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const val = t >= 0.65 && t <= 1.0 ? 0 : (t < 1.3 ? 0.55 : 0.22) * Math.sin(2 * Math.PI * 140 * t);
      buf.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
    }

    await page.goto("/voice-check", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Voice & pronunciation check/i })).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles({
      name: "test-hindi.wav",
      mimeType: "audio/wav",
      buffer: buf,
    });

    await page.getByRole("button", { name: /Analyze pronunciation & voice/i }).click();

    // Real in-browser DSP pitch detection (~140 Hz) + flagged Nuqta words + save to My bank
    await expect(page.getByText(/Pronunciation clarity/i)).toBeVisible();
    await expect(page.getByText(/140(\.\d)? Hz|139(\.\d)? Hz|141(\.\d)? Hz/).first()).toBeVisible();
    await expect(page.getByText(/Tap any word to replay/i)).toBeVisible();
    await expect(page.getByText(/Nuqta contrast/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Save to My bank/i }).click();
    await expect(page.getByText(/Saved to My bank/i)).toBeVisible();

    // Confirm saved words appear in My bank
    await page.getByRole("link", { name: /Open My bank/i }).click();
    await expect(page).toHaveURL(/\/vocab$/);
    await expect(page.getByText(/Flagged in Voice Check/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Multi-tier INR/USD pricing, backend 403 security gate, viral voice tools PNG export & bilingual guides work cleanly", async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // 1. Backend API strictly rejects non-Pro catalog requests with HTTP 403
    const unauthCatalog = await request.post("/api/content/catalog", { data: { action: "catalog" } });
    expect(unauthCatalog.status()).toBe(403);

    // 2. Synthesized MP3 audio demos are publicly servable
    const mp3Res = await request.get("/audio/pitch-glide-hills.mp3");
    expect(mp3Res.status()).toBe(200);

    // 3. Multi-tier India (INR) & US (USD) pricing switch
    await page.goto("/pricing", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /India \(INR\)/i }).click();
    await expect(page.getByText("₹79").first()).toBeVisible();
    await expect(page.getByText("₹200").first()).toBeVisible();
    await expect(page.getByText("₹600").first()).toBeVisible();

    await page.getByRole("button", { name: /US & Global \(USD\)/i }).click();
    await expect(page.getByText("$4.99").first()).toBeVisible();
    await expect(page.getByText("$11.99").first()).toBeVisible();
    await expect(page.getByText("$34.99").first()).toBeVisible();

    // 4. Viral Free Voice Tools + PNG Shareable Card export (118 Hz warm baritone WAV)
    const sr = 16000;
    const n = Math.floor(sr * 1.4);
    const wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + n * 2, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(sr, 24);
    wav.writeUInt32LE(sr * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) {
      wav.writeInt16LE(Math.round(0.45 * Math.sin(2 * Math.PI * 118 * (i / sr)) * 32767), 44 + i * 2);
    }

    await page.goto("/tools", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Test your voice in 30 seconds/i })).toBeVisible();
    await page.getByRole("link", { name: /Voice Pitch & Deepest Tone Analyzer/i }).click();
    await expect(page).toHaveURL(/\/tools\/voice-pitch/);

    await page.getByTestId("pitch-upload-input").setInputFiles({ name: "baritone.wav", mimeType: "audio/wav", buffer: wav });
    await expect(page.getByTestId("pitch-hz-readout")).toContainText(/11[6-9]|12[0-1]/);
    await expect(page.getByText(/Warm Baritone/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Generate Shareable PNG Voice Card/i }).click();
    const previewSrc = await page.getByTestId("share-card-preview").getAttribute("src");
    expect(previewSrc).toMatch(/^data:image\/png;base64,/);

    // Volume meter & Breath/Pace pages
    await page.goto("/tools/volume-meter", { waitUntil: "networkidle" });
    await page.getByTestId("volume-upload-input").setInputFiles({ name: "vol.wav", mimeType: "audio/wav", buffer: wav });
    await expect(page.getByTestId("volume-db-readout")).toContainText(/dB/);

    await page.goto("/tools/breath-pace", { waitUntil: "networkidle" });
    await page.getByTestId("breath-upload-input").setInputFiles({ name: "aakar.wav", mimeType: "audio/wav", buffer: wav });
    await expect(page.getByTestId("breath-sec-readout")).toContainText(/1\.[2-5]s/);

    // 5. Bilingual SEO Guides Hub + Article
    await page.goto("/guides", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Voice & Speech Training Guides/i })).toBeVisible();
    await page.getByRole("link", { name: /How to Build a Deeper, Resonant Voice Naturally/i }).click();
    await expect(page).toHaveURL(/\/guides\/deep-voice-naturally/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Deeper, Resonant Voice/i);

    // 6. Quiet Mode & Calendar Reminder in Account + Before/After Voice Journal in Progress
    await page.goto("/account", { waitUntil: "networkidle" });
    await expect(page.getByText(/Quiet \/ Shared-Room Mode/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Add to Calendar/i })).toBeVisible();

    await page.goto("/progress", { waitUntil: "networkidle" });
    await expect(page.getByText(/Before & After Voice Journal/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
