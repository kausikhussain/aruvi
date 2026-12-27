import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const QA_DIR = path.join(process.cwd(), ".tmp", "visual-qa");

test.describe("ARUVI Digital Silk Atelier — Comprehensive Functional, Visual & Commerce QA", () => {
  test("complete 10-section interaction, bundle repricing, checkout & persistence journey", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "webkit",
      "Windows Playwright WinCairo WebKit headless crashes on full-screen WebGL shaders; full storefront UI & checkout on WebKit verified in fallback test below"
    );
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1536, height: 864 });
    await page.goto("/?replay=1", { waitUntil: "domcontentloaded" });

    // 1. Opening Curtain & Skip button
    const curtain = page.getByTestId("opening-curtain");
    const skipBtn = page.getByTestId("skip-opening-btn");
    await expect(curtain).toBeVisible();
    await skipBtn.click({ timeout: 4000 }).catch(() => {});
    await expect(curtain).toBeHidden();

    // Pause automatic silk cycling via the accessible ribbon Pause button for deterministic verification
    await page.getByTestId("global-motion-pause").click();
    await page.getByTestId("hero-swatch-1").click();

    // 2. Hero: 1 unified canvas, Magenta Shot Silk default, reversible half-drag + cancel swipe, rapid taps
    await expect(page.getByTestId("shared-webgl-canvas")).toHaveCount(1);
    await expect(page.getByTestId("hero-silk-name")).toHaveText("Magenta Shot Silk");

    // Half-drag swipe left then cancel back near start -> must stay on Magenta Shot Silk
    await page.mouse.move(900, 420);
    await page.mouse.down();
    await page.mouse.move(650, 420, { steps: 8 });
    await page.mouse.move(885, 420, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(260);
    await expect(page.getByTestId("hero-silk-name")).toHaveText("Magenta Shot Silk");

    // Rapid swatch taps + explicit check across ALL 8 single-model Studio Shoot hero silhouettes -> reset cleanly to default Magenta
    const expectedHeroOrder = [
      { idx: 0, name: "Sindoori Temple Weave", img: "/media/hero/hero-01.webp" },
      { idx: 1, name: "Magenta Shot Silk", img: "/media/hero/hero-02.webp" },
      { idx: 2, name: "Saffron Haldi Silk", img: "/media/hero/hero-03.webp" },
      { idx: 3, name: "Turquoise Kanjivaram with Fish Pallu", img: "/media/hero/hero-04.webp" },
      { idx: 4, name: "Kamala Rose Brocade", img: "/media/hero/hero-05.webp" },
      { idx: 5, name: "Neela Sapphire Kanjivaram", img: "/media/hero/hero-06.webp" },
      { idx: 6, name: "Swarna Tissue Drape", img: "/media/hero/hero-07.webp" },
      { idx: 7, name: "Chandrika Ivory Silk", img: "/media/hero/hero-08.webp" },
    ];
    for (const item of expectedHeroOrder) {
      await page.getByTestId(`hero-swatch-${item.idx}`).click();
      await expect(page.getByTestId("hero-silk-name")).toHaveText(item.name);
      await expect(page.locator("#hero").getByTestId("media-slot-shot-required")).toHaveCount(0);
      await expect
        .poll(() =>
          page.locator("#hero img").evaluateAll((els) => {
            const imgs = els as HTMLImageElement[];
            return imgs.map((i) => ({ src: (i.getAttribute("src") ?? "").split("?")[0], complete: i.complete, w: i.naturalWidth }));
          })
        )
        .toContainEqual({ src: item.img, complete: true, w: 900 });
    }
    await page.getByTestId("hero-swatch-1").click();
    await expect(page.getByTestId("hero-silk-name")).toHaveText("Magenta Shot Silk");
    await page.getByTestId("hero-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("1");

    // 3. Six Moods: cycle all 6 arches, verify 6 real loaded photos (zero cartoons), exclusive CTA & keyboard nav
    await page.locator("#moods").scrollIntoViewIfNeeded();
    const moodPhotoStatus = await page.locator("#moods img").evaluateAll((imgs) =>
      imgs.map((el) => {
        const img = el as HTMLImageElement;
        return { src: img.getAttribute("src"), complete: img.complete, naturalWidth: img.naturalWidth };
      })
    );
    expect(moodPhotoStatus.length).toBeGreaterThanOrEqual(6);
    for (const st of moodPhotoStatus) {
      expect(st.src).toMatch(/^\/media\/moods\/mood-0[1-6]\.webp(\?v=.+)?$/);
      expect(st.complete).toBe(true);
      expect(st.naturalWidth).toBe(1200);
    }
    for (const mId of [
      "wedding-edit",
      "kanchipuram-icons",
      "banarasi-heirlooms",
      "festive-radiance",
      "zari-signatures",
      "bridal-elan",
    ]) {
      await page.getByTestId(`mood-arch-${mId}`).click();
      await expect(page.getByTestId(`mood-arch-${mId}`)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByTestId(`mood-step-inside-${mId}`)).toBeVisible();
    }
    await page.getByTestId("mood-arch-wedding-edit").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("mood-arch-kanchipuram-icons")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("mood-arch-wedding-edit")).toHaveAttribute("aria-selected", "true");

    // 4. Full Look: verify ALL 8 looks + all 48 piece packshots load with 0 dummy fallbacks, calibrated focus + Escape + grouped add
    await page.locator("#full-look").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("full-look-name")).toHaveText("Turquoise Tide");
    await expect(page.locator("#full-look").getByTestId("media-slot-shot-required")).toHaveCount(0);
    const nextLookBtn = page.locator("#full-look").getByRole("button", { name: "Next look" }).first();
    for (let step = 0; step < 8; step++) {
      await expect
        .poll(() =>
          page.locator("#full-look img").evaluateAll((els) => {
            const visible = (els as HTMLImageElement[]).filter((i) => i.getClientRects().length > 0);
            const broken = visible.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute("src"));
            return { count: visible.length, broken };
          })
        )
        .toMatchObject({ broken: [] });
      await nextLookBtn.click();
    }
    await expect(page.getByTestId("full-look-name")).toHaveText("Turquoise Tide");
    await page.getByTestId("look-piece-bangles").locator("button").first().click();
    await page.getByTestId("look-piece-choker").locator("button").first().click();
    await page.keyboard.press("Escape");
    await page.getByTestId("full-look-blouse-size").selectOption("38");
    await page.getByTestId("add-full-look-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("7");

    // 5. Endless Saree / The Muse: drag interaction, keyboard arrows, button stepping + add
    await page.locator("#endless").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("endless-counter")).toContainText("1 of 10");
    await expect(page.getByTestId("endless-panel-name")).toHaveText("Wine Georgette Flight");

    // Drag left across canvas to advance panel
    await page.mouse.move(960, 440);
    await page.mouse.down();
    await page.mouse.move(760, 440, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(320);
    await expect(page.getByTestId("endless-counter")).toContainText("2 of 10");

    // Keyboard ArrowLeft steps cleanly back to panel 1
    const endlessSection = page.locator("#endless section");
    await endlessSection.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("endless-counter")).toContainText("1 of 10");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("endless-counter")).toContainText("2 of 10");
    await page.getByLabel("Previous panel on endless saree").click();
    await expect(page.getByTestId("endless-counter")).toContainText("1 of 10");

    await page.getByTestId("endless-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("8");

    // 6. Catalogue: Maalai Marigold center, search/sort/filter, real imagery, Clear filters, List View toggle
    await page.locator("#catalogue").scrollIntoViewIfNeeded();
    const catCount = page.getByTestId("catalogue-count");
    await expect(catCount).toHaveAttribute("aria-live", "polite");
    await expect(catCount).toContainText("Showing 42 of 42");

    // Verify centered real supplied saree portraits loaded cleanly
    const catImgStatuses = await page.locator("#catalogue img").evaluateAll((imgs) =>
      imgs.map((el) => {
        const img = el as HTMLImageElement;
        return { src: img.getAttribute("src"), complete: img.complete, w: img.naturalWidth };
      })
    );
    expect(catImgStatuses.length).toBeGreaterThanOrEqual(3);
    for (const st of catImgStatuses) {
      expect(st.src).toMatch(/^\/media\/sarees\/saree-\d{2}\.webp(\?v=.+)?$/);
      expect(st.complete).toBe(true);
      expect(st.w).toBe(800);
    }

    // Search by name & SKU, verify empty state + reset
    await page.getByTestId("catalogue-search-input").fill("Sandhanam");
    await expect(catCount).toContainText("Showing 1 of 42");
    await page.getByTestId("catalogue-search-clear").click();
    await expect(catCount).toContainText("Showing 42 of 42");
    await page.getByTestId("catalogue-search-input").fill("zzznonexistentweavename");
    await expect(page.getByTestId("catalogue-empty-state")).toBeVisible();
    await page.getByTestId("catalogue-empty-reset").click();
    await expect(catCount).toContainText("Showing 42 of 42");

    // Sort by price-asc then return to Featured
    await page.getByTestId("catalogue-sort-select").selectOption("price-asc");
    await page.waitForTimeout(250);
    await expect(page.getByTestId("catalogue-card-nil-saree-11")).toBeVisible();
    await page.getByTestId("catalogue-sort-select").selectOption("featured");
    await page.waitForTimeout(250);

    await page.getByTestId("cat-filter-kanjivaram").click();
    await expect(catCount).toContainText("Showing 11 of 42 weaves · Kanjivaram");
    await expect(page.locator("#catalogue")).not.toContainText(/Studio Shoot Required/i);
    await expect(page.locator("#catalogue")).not.toContainText(/card-upper-three-quarter/i);
    await expect(page.getByTestId("catalogue-clear-filters")).toBeVisible();
    await page.getByTestId("catalogue-clear-filters").click();
    await expect(catCount).toContainText("Showing 42 of 42");
    await page.getByTestId("catalogue-view-toggle").click();
    await expect(page.getByTestId("catalogue-list-grid")).toBeVisible();
    await expect(page.getByTestId("catalogue-list-grid")).not.toContainText(/Studio Shoot Required/i);
    await page.getByTestId("catalogue-view-toggle").click();
    await page.getByTestId("catalogue-add-nil-saree-11").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("9");

    // 7. The Rail: sarees without sizes + sized blouses with Size Help + availability + wishlist + focus restore
    await page.locator("#rail").scrollIntoViewIfNeeded();
    await page.getByTestId("rail-piece-rail-04").click();
    await expect(page.getByTestId("rail-detail-modal")).toBeVisible();
    await page.getByTestId("rail-availability-toggle").click();
    await expect(page.getByTestId("rail-availability-panel")).toBeVisible();
    await page.getByTestId("rail-wishlist-btn").click();
    await page.getByTestId("rail-wishlist-btn").click();
    await page.getByTestId("rail-view-back").click();
    await expect(page.getByTestId("rail-size-36")).toHaveCount(0);
    await page.getByTestId("rail-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("10");
    await page.getByTestId("rail-modal-next").click();
    await expect(page.getByTestId("rail-detail-route-link")).toHaveAttribute("href", "/sarees/magenta-shot-silk");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("rail-detail-modal")).toBeHidden();

    await page.getByTestId("rail-cat-half-sarees").click();
    await expect(page.getByTestId("rail-piece-rail-10")).toBeVisible();
    await page.getByTestId("rail-cat-checked-sarees").click();
    await expect(page.getByTestId("rail-piece-rail-01")).toBeVisible();
    await page.getByTestId("rail-cat-half-sleeve-blouses").click();
    await page.getByTestId("rail-piece-rail-18").click();
    await expect(page.getByTestId("rail-detail-modal")).toBeVisible();
    await page.getByTestId("rail-size-help-toggle").click();
    await expect(page.getByTestId("rail-size-help-panel")).toBeVisible();
    await expect(page.getByTestId("rail-add-btn")).toBeDisabled();
    await page.getByTestId("rail-size-36").click();
    await expect(page.getByTestId("rail-add-btn")).toBeEnabled();
    await page.getByTestId("rail-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("11");
    await page.keyboard.press("Escape");

    // 8. Films: open story modal, verify real <video> playback + seek/pause controls, add featured SKU, Escape restore
    await page.locator("#films").scrollIntoViewIfNeeded();
    await page.getByTestId("film-card-reel-02").click();
    await expect(page.getByTestId("film-story-modal")).toBeVisible();
    await expect(page.getByTestId("film-story-seek")).toBeVisible();
    const storyVideo = page.getByTestId("film-story-video");
    await expect(storyVideo).toBeVisible();
    await expect
      .poll(
        async () =>
          storyVideo.evaluate((v: HTMLVideoElement) => ({
            ready: v.readyState >= 2,
            paused: v.paused,
            dur: v.duration,
            cur: v.currentTime,
          })),
        { timeout: 8000 }
      )
      .toMatchObject({ ready: true, paused: false });
    const videoMeta = await storyVideo.evaluate((v: HTMLVideoElement) => ({
      duration: v.duration,
      currentTime: v.currentTime,
    }));
    expect(videoMeta.duration).toBeGreaterThan(2.5);
    expect(videoMeta.duration).toBeLessThan(5.0);
    await page.getByRole("button", { name: "Pause story", exact: true }).click();
    await expect.poll(() => storyVideo.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByRole("button", { name: "Resume story", exact: true }).click();
    await expect.poll(() => storyVideo.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
    await page.getByTestId("film-story-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("12");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("film-story-modal")).toBeHidden();

    // 9. Bridal Corridor: duplicate click on same lamp stays at 1; lighting 1..7 unique + wishlist + lamp nav
    await page.locator("#bridal").scrollIntoViewIfNeeded();
    await page.getByTestId("bridal-lamp-0").click();
    await page.getByTestId("bridal-lamp-0").click();
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("1 of 7 lamps lit");
    await page.getByTestId("bridal-quick-selector").selectOption("3");
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("2 of 7 lamps lit");
    await expect(page.getByTestId("bridal-active-details")).toContainText("Arakku Nischayam Silk");
    await page.getByTestId("bridal-wishlist-btn").click();
    await page.getByTestId("bridal-wishlist-btn").click();
    const expectedBridalNames = [
      "Padma Kumkum Bridal",
      "Sindoori Temple Weave",
      "Kalyani Gold Muhurtham",
      "Arakku Nischayam Silk",
      "Pachai Grove Silk",
      "Neela Sapphire Kanjivaram",
      "Chandrika Ivory Silk",
    ];
    for (let i = 0; i < 7; i++) {
      await page.getByTestId(`bridal-lamp-${i}`).click();
      await expect(page.getByTestId("bridal-active-details")).toContainText(expectedBridalNames[i]!);
      await expect(page.getByTestId("bridal-quick-selector")).toContainText(
        `Active · Lamp ${i + 1} of 7`
      );
      const framing = await page.evaluate(() => {
        const arch = document.querySelector("[data-testid='bridal-arch-frame']")?.getBoundingClientRect();
        const portrait = document.querySelector("[data-testid='bridal-portrait-box']") as HTMLElement | null;
        if (!arch || !portrait) return null;
        const pRect = portrait.getBoundingClientRect();
        const archKeystoneBottomY = arch.top + arch.height * 0.075;
        const clipPath = getComputedStyle(portrait).clipPath;
        const petal = document.querySelector("#bridal .bridal-petal") as HTMLElement | null;
        const petalBg = petal ? getComputedStyle(petal).backgroundColor : "rgba(0, 0, 0, 0)";
        return {
          clearancePx: pRect.top - archKeystoneBottomY,
          portraitW: pRect.width,
          archInnerW: arch.width * 0.665,
          clipPath,
          petalBg,
        };
      });
      expect(framing).not.toBeNull();
      expect(framing!.clearancePx).toBeGreaterThan(24);
      expect(framing!.clipPath).toBe("none");
      expect(framing!.petalBg).toBe("rgba(0, 0, 0, 0)");
    }
    await page.getByTestId("bridal-lamp-3").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("bridal-active-details")).toContainText("Pachai Grove Silk");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("bridal-active-details")).toContainText("Arakku Nischayam Silk");
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("7 of 7 lamps lit");
    await page.getByTestId("bridal-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("13");

    // 10. The Loom: 2-pick conditional estimate -> swap body row history -> finish -> add all 3 SKUs (+3 -> 16!)
    await page.locator("#loom").scrollIntoViewIfNeeded();
    const loomSectionEl = page.locator("#loom section");
    await expect(page.getByTestId("loom-conditional-estimate")).toBeVisible();
    await page.getByTestId("loom-throw-btn").click();
    await page.getByRole("button", { name: /Remove Koorai Madras Checks from Body/i }).click();
    await page.getByTestId("loom-swatch-loom-02").click();
    await page.getByTestId("loom-throw-btn").click();
    const historyAfterChange = await loomSectionEl.getAttribute("data-woven-history");
    expect(historyAfterChange).toContain("loom-01+loom-04+loom-06:");
    expect(historyAfterChange).toContain("|loom-01+loom-02+loom-06:");

    await page.getByTestId("loom-swatch-loom-06").click();
    await expect(page.getByTestId("loom-finished-panel")).toBeVisible({ timeout: 5000 });
    await page.getByTestId("loom-add-all-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("16");
    await page.getByTestId("loom-reset-btn").click();
    await expect(page.getByTestId("loom-slot-border")).toHaveText("Waiting for a silk");

    // 11. Bag Drawer: removing 1 Loom SKU reprices group & triggers explanation; Undo restores!
    await page.getByTestId("nav-bag-btn").click();
    await expect(page.getByTestId("bag-drawer")).toBeVisible();
    await page.getByTestId("bag-remove-nil-loom-06-loom-pallu").click();
    await expect(page.getByTestId("bag-repricing-notice")).toBeVisible();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("15");
    await page.getByTestId("bag-undo-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("16");
    await expect(page.getByTestId("bag-repricing-notice")).toBeHidden();

    // 12. Zero-Dummy Checkout & Admin Gates (unconfigured credentials fail closed cleanly while preserving real server quote)
    await page.getByTestId("bag-checkout-btn").click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByTestId("checkout-grand-total")).toContainText("₹");
    await expect(page.getByTestId("checkout-unconfigured-notice")).toBeVisible();
    await expect(page.getByTestId("checkout-create-order-btn")).toBeDisabled();

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("admin-unconfigured-notice")).toBeVisible();

    // 13. Direct Directory (/catalogue), Saree Detail PIN & Close-up, Footer newsletter
    await page.goto("/catalogue", { waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).not.toContainText(/Studio Shoot Required/i);
    await page.getByTestId("directory-search-input").fill("Padma Kumkum Bridal");
    await expect(page.getByTestId("directory-result-count")).toContainText("Showing 1 of");
    await expect(page.getByTestId("directory-card-nil-saree-28").locator("img")).toHaveAttribute(
      "src",
      /^\/media\/sarees\/saree-28\.webp(\?v=.+)?$/
    );
    await page.getByTestId("directory-search-input").fill("Maalai Marigold");
    await expect(page.getByTestId("directory-result-count")).toContainText("Showing 1 of");
    await expect(page.getByTestId("directory-card-nil-saree-11")).toBeVisible();

    await page.goto("/sarees/magenta-shot-silk", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Magenta Shot Silk" })).toBeVisible();
    await page.getByTestId("saree-detail-closeup-toggle").click();
    await expect(page.getByTestId("saree-detail-closeup-panel")).toBeVisible();
    await page.getByTestId("saree-pin-input").fill("600004");
    await page.getByTestId("saree-pin-btn").click();
    await expect(page.getByTestId("saree-pin-result")).toContainText("PIN 600004 format validated");

    // 13b. Persisted Contact Enquiry (/contact)
    await page.goto("/contact", { waitUntil: "domcontentloaded" });
    await page.locator("#enq-name").fill("Nandini Subramanian");
    await page.locator("#enq-email").fill("nandini@example.com");
    await page.locator("#enq-msg").fill("Checking bespoke border lengths for Festive Radiance.");
    await page.getByTestId("contact-enquiry-submit").click();
    await expect(page.getByTestId("contact-enquiry-status")).toContainText("ENQ-");

    // 14. Malformed localStorage graceful recovery
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.locator("#footer").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("footer-demo-disclosure")).toBeVisible();
    await page.locator("#footer-email").fill("demo@example.com");
    await page.getByTestId("footer-newsletter-btn").click();
    await expect(page.getByTestId("footer-newsletter-status")).toContainText("not configured");

    await page.evaluate(() => {
      localStorage.setItem("aruvi-storefront-v1", "{corrupt-json-payload!!");
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("nav-bag-count")).toHaveCount(0);

    // Fail on any unexpected JS/network/CSP errors
    const realErrors = errors.filter((e) => !e.includes("Failed to load resource") || browserName === "chromium");
    expect(realErrors).toEqual([]);

    // 15. Protected Order Lookup (/orders) rejects mismatched lookups with 403 cleanly
    await page.goto("/orders", { waitUntil: "domcontentloaded" });
    await page.getByTestId("order-lookup-number").fill("ARV-99999");
    await page.getByTestId("order-lookup-email").fill("missing@example.com");
    await page.getByTestId("order-lookup-submit").click();
    await expect(page.getByTestId("order-lookup-error")).toContainText("No matching order found");
  });

  test("responsive 14-viewport + landscape + 200% zoom + side-by-side reference screenshot captures", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Reference screenshot matrix captured on Chromium with SwiftShader WebGL");
    test.setTimeout(540_000);
    fs.mkdirSync(QA_DIR, { recursive: true });
    const viewports = [
      { width: 320, height: 568 },
      { width: 360, height: 800 },
      { width: 375, height: 667 },
      { width: 390, height: 844 },
      { width: 412, height: 915 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 844, height: 390 }, // landscape phone check
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
      { width: 1536, height: 864 },
      { width: 1917, height: 802 }, // short wide desktop check
      { width: 1917, height: 943 }, // Windows scaled desktop viewport
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.evaluate(() => {
        localStorage.removeItem("aruvi-storefront-v1");
        sessionStorage.setItem("aruvi-opening-played-v1", "1");
      });
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(350);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Horizontal overflow detected at ${vp.width}x${vp.height}`).toBe(false);

      // Capture reference screenshots across desktop (1920x1080, 1917x943, 1917x802, 1536x864, 1366x768) and phones (390x844, 360x800)
      if (
        (vp.width === 1920 && vp.height === 1080) ||
        (vp.width === 1917 && vp.height === 943) ||
        (vp.width === 1917 && vp.height === 802) ||
        (vp.width === 1536 && vp.height === 864) ||
        (vp.width === 1366 && vp.height === 768) ||
        (vp.width === 390 && vp.height === 844) ||
        (vp.width === 360 && vp.height === 800)
      ) {
        const tag = `${vp.width}x${vp.height}`;
        const sectionIds =
          vp.width === 1920 || vp.width === 390
            ? [
                "hero",
                "moods",
                "full-look",
                "endless",
                "catalogue",
                "rail",
                "films",
                "bridal",
                "loom",
                "footer",
              ]
            : vp.width === 1536 || vp.width === 1366 || vp.width === 360
              ? ["hero", "moods", "full-look", "endless", "catalogue", "rail", "bridal", "loom"]
              : ["hero", "moods", "full-look", "catalogue", "bridal", "loom"];
        for (const id of sectionIds) {
          await page.locator(`#${id}`).scrollIntoViewIfNeeded();
          await page.waitForTimeout(id === "footer" || id === "bridal" || id === "endless" ? 800 : 400);
          if (id === "hero" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("global-motion-pause").click();
            for (const swIdx of [0, 2, 3, 4, 5, 6, 7]) {
              await page.getByTestId(`hero-swatch-${swIdx}`).click();
              await page.waitForTimeout(480);
              await page.screenshot({ path: path.join(QA_DIR, `${tag}-hero-swatch-${swIdx}.png`) });
            }
            await page.getByTestId("hero-swatch-1").click();
            await page.waitForTimeout(380);
            // Capture 50% halfway drag reference seam (01b half-drag test)
            await page.mouse.move(1400, 480);
            await page.mouse.down();
            await page.mouse.move(960, 480, { steps: 10 });
            await page.waitForTimeout(180);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-hero-halfdrag.png`) });
            await page.mouse.move(1390, 480, { steps: 8 });
            await page.mouse.up();
            // Move mouse off desktop arch hitzones before scrolling down to Moods
            await page.mouse.move(24, 24);
            await page.waitForTimeout(300);
            continue;
          }
          if (id === "moods" && vp.width >= 1024) {
            if (vp.width === 1920) {
              await page.screenshot({ path: path.join(QA_DIR, `${tag}-moods-initial.png`) });
              for (const extraMood of ["wedding-edit", "kanchipuram-icons", "banarasi-heirlooms", "bridal-elan"]) {
                await page.getByTestId(`mood-arch-${extraMood}`).click();
                await page.waitForTimeout(820);
                await page.screenshot({ path: path.join(QA_DIR, `${tag}-moods-${extraMood}.png`) });
              }
            }
            await page.getByTestId("mood-arch-festive-radiance").click();
            await page.waitForTimeout(950);
          }
          if (id === "moods" && vp.width === 390) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByRole("button", { name: "Next silk mood" }).click();
            await page.waitForTimeout(750);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-moods-next.png`) });
            await page.getByRole("button", { name: "Previous silk mood" }).click();
            await page.waitForTimeout(650);
            continue;
          }
          if (id === "full-look" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("look-piece-choker").locator("button").first().click();
            await page.waitForTimeout(550);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-look-close.png`) });
            await page.keyboard.press("Escape");
            await page.waitForTimeout(400);
            await page.getByTestId("look-piece-belt").locator("button").first().click();
            await page.waitForTimeout(550);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-look-close-belt.png`) });
            await page.keyboard.press("Escape");
            await page.waitForTimeout(400);
            const nextLookBtn = page.locator("#full-look").getByRole("button", { name: "Next look" }).first();
            // Cycle & capture Look 05 (Mulberry Dusk) + calibrated bangles wrist + Look 06/07/08/01/02/03
            await nextLookBtn.click();
            await page.waitForTimeout(450);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-look-switch.png`) });
            await page.getByTestId("look-piece-bangles").locator("button").first().click();
            await page.waitForTimeout(550);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-look-05-bangles.png`) });
            await page.keyboard.press("Escape");
            await page.waitForTimeout(300);
            for (const lookTag of ["06", "07", "08", "01", "02", "03"]) {
              await nextLookBtn.click();
              await page.waitForTimeout(420);
              await page.screenshot({ path: path.join(QA_DIR, `${tag}-look-${lookTag}.png`) });
            }
            await nextLookBtn.click();
            await page.waitForTimeout(350);
            continue;
          }
          if (id === "full-look" && vp.width === 390) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("mobile-look-piece-choker").click();
            await page.waitForTimeout(450);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-full-look-focus.png`) });
            await page.getByTestId("mobile-look-piece-choker").click();
            await page.waitForTimeout(300);
            continue;
          }
          if (id === "endless" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByLabel("Next panel on endless saree").click();
            await page.waitForTimeout(750);
            await expect(page.getByTestId("endless-counter")).toContainText("2 of 10");
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-endless-step2.png`) });
            await page.getByLabel("Previous panel on endless saree").click();
            await page.waitForTimeout(450);
            continue;
          }
          if (id === "catalogue" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("catalogue-view-toggle").click();
            await page.waitForTimeout(350);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-catalogue-list.png`) });
            await page.getByTestId("catalogue-view-toggle").click();
            await page.waitForTimeout(250);
            continue;
          }
          if (id === "rail" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("rail-cat-half-sarees").click();
            await page.waitForTimeout(250);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-rail-half-sarees.png`) });
            await page.getByTestId("rail-cat-silk-sarees").click();
            await page.waitForTimeout(250);
            await page.getByTestId("rail-piece-rail-04").click();
            await page.waitForTimeout(450);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-rail-close.png`) });
            await page.keyboard.press("Escape");
            await page.waitForTimeout(280);
            continue;
          }
          if (id === "films" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("film-card-reel-02").click();
            await expect(page.getByTestId("film-story-modal")).toBeVisible({ timeout: 5000 });
            await page.waitForTimeout(350);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-films-modal.png`) });
            await page.getByTestId("film-story-close").click();
            await page.waitForTimeout(250);
            continue;
          }
          if (id === "bridal") {
            if (vp.width === 1920) {
              await page.screenshot({ path: path.join(QA_DIR, `${tag}-bridal-predawn.png`) });
            }
            for (const l of [1, 2, 4, 5, 3]) {
              await page.getByTestId(`bridal-lamp-${l}`).click();
            }
            await page.waitForTimeout(550);
          }
          if (id === "loom" && vp.width === 1920) {
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
            await page.getByTestId("loom-swatch-loom-06").click();
            await expect(page.getByTestId("loom-finished-panel")).toBeVisible({ timeout: 5000 });
            await page.waitForTimeout(500);
            await page.screenshot({ path: path.join(QA_DIR, `${tag}-loom-finished.png`) });
            await page.getByTestId("loom-reset-btn").click();
            continue;
          }
          await page.screenshot({ path: path.join(QA_DIR, `${tag}-${id}.png`) });
        }
      }
    }

    // 200% Zoom Simulation check (960x540 viewport / 200% effective density)
    await page.setViewportSize({ width: 960, height: 540 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const zoomOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(zoomOverflow).toBe(false);
  });

  test("no-WebGL fallback (?nowebgl=1), reduced-motion, and fast-scroll performance metrics", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Software WebGL fallback timing measured consistently on Chromium");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?skip=1&nowebgl=1", { waitUntil: "load" });
    await page.getByTestId("opening-curtain").waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(750);

    const initialHero = await page.getByTestId("hero-silk-name").textContent();
    await page.locator("#hero").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("hero-silk-name")).not.toHaveText(initialHero ?? "");
    await page.getByTestId("hero-swatch-2").click();
    await page.getByTestId("hero-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("1");

    await page.locator("#moods").scrollIntoViewIfNeeded();
    await page.getByTestId("mood-arch-festive-radiance").click();
    await page.waitForTimeout(950);
    fs.mkdirSync(QA_DIR, { recursive: true });
    await page.screenshot({ path: path.join(QA_DIR, "1440x900-moods-nowebgl.png") });
    await page.getByTestId("mood-arch-bridal-elan").click();
    await expect(page.getByTestId("mood-step-inside-bridal-elan")).toBeVisible();

    await page.locator("#endless").scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await expect(page.getByTestId("endless-counter")).toContainText("1 of 10");
    await page.getByLabel("Next panel on endless saree").click();
    await page.waitForTimeout(250);
    await expect(page.getByTestId("endless-counter")).toContainText("2 of 10");
    await page.getByLabel("Previous panel on endless saree").click();
    await expect(page.getByTestId("endless-counter")).toContainText("1 of 10");
    await page.waitForTimeout(1600);
    fs.mkdirSync(QA_DIR, { recursive: true });
    await page.screenshot({ path: path.join(QA_DIR, "1440x900-endless-nowebgl.png") });

    await page.locator("#catalogue").scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await expect(page.getByTestId("catalogue-count")).toContainText("Showing 42 of 42");
    await page.screenshot({ path: path.join(QA_DIR, "1440x900-catalogue-nowebgl.png") });

    await page.locator("#rail").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(QA_DIR, "1440x900-rail-nowebgl.png") });
    await page.getByTestId("rail-piece-rail-04").click();
    await expect(page.getByTestId("rail-detail-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("rail-detail-modal")).toBeHidden();

    await page.locator("#bridal").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    for (const l of [1, 2, 4, 5, 3]) {
      await page.getByTestId(`bridal-lamp-${l}`).click();
    }
    await page.waitForTimeout(450);
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("5 of 7 lamps lit");
    await page.screenshot({ path: path.join(QA_DIR, "1440x900-bridal-nowebgl.png") });

    await page.locator("#loom").scrollIntoViewIfNeeded();
    await page.getByTestId("loom-throw-btn").click();
    await page.getByTestId("loom-swatch-loom-06").click();
    await expect(page.getByTestId("loom-finished-panel")).toBeVisible({ timeout: 5000 });

    const metrics = await page.evaluate(async () => {
      const maxH = document.documentElement.scrollHeight - window.innerHeight;
      const deltas: number[] = [];
      await new Promise<void>((resolve) => {
        let prev = performance.now();
        let step = 0;
        const totalFrames = 48;
        const tick = (now: number) => {
          deltas.push(now - prev);
          prev = now;
          const progress =
            step <= totalFrames / 2
              ? step / (totalFrames / 2)
              : 1 - (step - totalFrames / 2) / (totalFrames / 2);
          window.scrollTo(0, maxH * progress);
          step++;
          if (step <= totalFrames) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
      deltas.shift();
      deltas.sort((a, b) => a - b);
      const mid = deltas[Math.floor(deltas.length * 0.5)] || 16.6;
      const p95 = deltas[Math.floor(deltas.length * 0.95)] || 16.6;
      return { count: deltas.length, medianMs: Number(mid.toFixed(2)), p95Ms: Number(p95.toFixed(2)) };
    });

    console.log("Measured scroll frame metrics:", metrics);
    expect(metrics.count).toBeGreaterThanOrEqual(40);
  });

  test("webkit storefront UI, bundle repricing, and checkout fallback journey (?nowebgl=1)", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "webkit", "Dedicated WebKit fallback suite runs on webkit project");
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?skip=1&nowebgl=1", { waitUntil: "load" });
    await page.getByTestId("opening-curtain").waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});

    // Exercise Hero -> Look -> Rail -> Loom -> Bag repricing/undo -> Checkout end-to-end on WebKit
    await expect(page.getByTestId("hero-silk-name")).toHaveText("Magenta Shot Silk");
    await page.getByTestId("hero-swatch-3").click();
    await expect(page.getByTestId("hero-silk-name")).toHaveText("Turquoise Kanjivaram with Fish Pallu");
    await page.getByTestId("hero-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("1");

    for (const midId of ["moods", "full-look", "endless", "catalogue", "rail", "films", "bridal", "loom"]) {
      await page.locator(`#${midId}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(180);
    }
    await page.getByTestId("loom-swatch-loom-06").click();
    await expect(page.getByTestId("loom-finished-panel")).toBeVisible({ timeout: 5000 });
    await page.getByTestId("loom-add-all-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("4");

    await page.getByTestId("nav-bag-btn").click();
    await page.getByTestId("bag-remove-nil-loom-06-loom-pallu").click();
    await expect(page.getByTestId("bag-repricing-notice")).toBeVisible();
    await page.getByTestId("bag-undo-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("4");

    await page.getByTestId("bag-checkout-btn").click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByTestId("checkout-grand-total")).toContainText("₹");
    await expect(page.getByTestId("checkout-unconfigured-notice")).toBeVisible();
    await expect(page.getByTestId("checkout-create-order-btn")).toBeDisabled();
  });

  test("repair verification: 4->5->6->5->4 + delayed/failed Look fallback, Kanjivaram 11/42 filter retention & Bridal 3->4->4->3 no-clipPath", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Repair verification suite runs on Chromium");
    test.setTimeout(120_000);

    // Delayed sharp + dual-resolution failure interceptors for Look 02 & Look 03
    let failLook3 = true;
    await page.route("**/media/looks/look-02-sharp.webp*", async (route) => {
      await new Promise((r) => setTimeout(r, 260));
      await route.continue();
    });
    await page.route("**/media/looks/look-03-*.webp*", async (route) => {
      if (failLook3) {
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });

    await page.setViewportSize({ width: 1917, height: 1078 });
    await page.goto("/?skip=1", { waitUntil: "load" });
    await page.getByTestId("global-motion-pause").click().catch(() => {});

    // 1. Try the Look 4 -> 5 -> 6 -> 5 -> 4 + verify exact Mulberry Dusk (₹73,800) & Emerald Pavilion (₹52,200)
    await page.locator("#full-look").scrollIntoViewIfNeeded();
    const nextBtn = page.locator("#full-look").getByRole("button", { name: "Next look" }).first();
    const prevBtn = page.locator("#full-look").getByRole("button", { name: "Previous look" }).first();
    await expect(page.getByTestId("full-look-name")).toHaveText("Turquoise Tide");

    await nextBtn.click();
    await expect(page.getByTestId("full-look-name")).toHaveText("Mulberry Dusk");
    await expect(page.locator("#full-look")).toContainText("₹73,800");
    await expect(page.locator("#full-look")).toContainText("Champagne Zari Blouse");

    await nextBtn.click();
    await expect(page.getByTestId("full-look-name")).toHaveText("Emerald Pavilion");
    await expect(page.locator("#full-look")).toContainText("₹52,200");
    await expect(page.locator("#full-look")).toContainText("Ochre Raw Silk Blouse");

    await prevBtn.click();
    await expect(page.getByTestId("full-look-name")).toHaveText("Mulberry Dusk");
    await prevBtn.click();
    await expect(page.getByTestId("full-look-name")).toHaveText("Turquoise Tide");

    // Wrap boundaries & delayed/failed fallback: Look 04 -> 01 (wrap via 5,6,7,8,1) -> delayed Look 02 -> failed Look 03 (holds Look 02!)
    for (let i = 0; i < 5; i++) await nextBtn.click();
    await expect(page.getByTestId("full-look-name")).toHaveText("Indigo Dawn");
    await nextBtn.click(); // Look 02 has 260ms delayed sharp -> keeps soft Look 02 first then promotes
    await expect(page.getByTestId("full-look-name")).toHaveText("Rani Courtyard");
    await nextBtn.click(); // Look 03 fails both -> holds Look 02 ("Rani Courtyard") & its matching pieces!
    await expect(page.getByTestId("full-look-load-error")).toBeVisible();
    await expect(page.getByTestId("full-look-name")).toHaveText("Rani Courtyard");
    await expect(page.locator("#full-look")).toContainText("Kamala Rose Brocade");

    failLook3 = false;
    await page.getByTestId("full-look-retry-btn").click();
    await expect(page.getByTestId("full-look-name")).toHaveText("Saffron Verandah");
    await expect(page.getByTestId("full-look-load-error")).toBeHidden();

    // 2. Catalogue: ALL 42 weaves across categories render genuine model portraits (zero Archival Weave fallbacks), Kanjivaram 11/42 filter retention on return
    await page.locator("#catalogue").scrollIntoViewIfNeeded();
    await page.getByTestId("catalogue-view-toggle").click();
    await expect(page.getByTestId("catalogue-list-grid").locator("article")).toHaveCount(42);
    await expect(page.locator("#catalogue [data-testid='media-slot-shot-required']")).toHaveCount(0);
    await expect(page.locator("#catalogue")).not.toContainText(/Archival Weave|Studio Shoot Required/i);
    await page.getByTestId("catalogue-view-toggle").click();

    await page.getByTestId("cat-filter-kanjivaram").click();
    await expect(page.getByTestId("catalogue-count")).toContainText("Showing 11 of 42 weaves · Kanjivaram");
    await page.getByTestId("catalogue-view-toggle").click();
    await expect(page.getByTestId("catalogue-list-grid").locator("article")).toHaveCount(11);
    for (const id of ["nil-saree-06", "nil-saree-26", "nil-saree-33", "nil-saree-38"]) {
      const card = page.getByTestId(`catalogue-list-card-${id}`);
      await expect(card).toBeVisible();
      await expect(card.locator("img")).toHaveCount(1);
    }

    // Navigate to NIL-SAREE-33 detail page and return -> Kanjivaram filter & List view remain retained!
    await page
      .getByTestId("catalogue-list-card-nil-saree-33")
      .getByRole("link", { name: "Revathi Crimson Kanjivaram" })
      .first()
      .click();
    await expect(page).toHaveURL(/\/sarees\/revathi-crimson-kanjivaram$/);
    await page.getByRole("link", { name: /Return to all 42 weaves/i }).click();
    await expect(page.getByTestId("catalogue-count")).toContainText("Showing 11 of 42 weaves · Kanjivaram");
    await page.getByTestId("catalogue-view-toggle").click();
    await page.getByTestId("catalogue-clear-filters").click();

    // 3. Bridal Seven Lamps exact 3 -> 4 -> 4 -> 3 ignition progression (1 -> 2 -> 2 -> 2) with clipPath === "none"
    await page.locator("#bridal").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("0 of 7 lamps lit");
    await page.getByTestId("bridal-lamp-2").click(); // Lamp 3
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("1 of 7 lamps lit");
    await page.getByTestId("bridal-lamp-3").click(); // Lamp 4
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("2 of 7 lamps lit");
    await page.getByTestId("bridal-lamp-3").click(); // Lamp 4 re-click
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("2 of 7 lamps lit");
    await page.getByTestId("bridal-lamp-2").click(); // Lamp 3 re-click
    await expect(page.getByTestId("bridal-lit-count")).toHaveText("2 of 7 lamps lit");
    await expect(page.getByTestId("bridal-active-details")).toContainText("Kalyani Gold Muhurtham");
    const clipStyle = await page
      .getByTestId("bridal-portrait-box")
      .evaluate((el) => getComputedStyle(el).clipPath);
    expect(clipStyle).toBe("none");
  });

  test("the rack: 4 new supplied sarees (rail-26..29) integrated across desktop, mobile, modal, bag, wishlist & product routes", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Expanded Rail QA runs on Chromium");
    test.setTimeout(150_000);

    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/?skip=1", { waitUntil: "load" });
    await page.getByTestId("global-motion-pause").click().catch(() => {});

    // Verify dynamic hydration (including RailCategoryBar) never pulls initial load away from the top hero
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.locator("#rail").scrollIntoViewIfNeeded();

    // Verify category counts (25 -> 29 total; Silk Sarees 9 -> 13; Zari & Brocade 4 -> 8; Checked/Half/Blouses intact)
    await expect(page.getByTestId("rail-cat-all-pieces")).toContainText("29");
    await expect(page.getByTestId("rail-cat-silk-sarees")).toContainText("13");
    await expect(page.getByTestId("rail-cat-half-sarees")).toContainText("4");
    await expect(page.getByTestId("rail-cat-full-sleeve-blouses")).toContainText("4");
    await expect(page.getByTestId("rail-cat-half-sleeve-blouses")).toContainText("8");
    await expect(page.getByTestId("rail-cat-checked-sarees")).toContainText("5");
    await expect(page.getByTestId("rail-cat-zari-brocade")).toContainText("8");

    // ALL 13 Silk Sarees (rail-01..09 + rail-26..29) render simultaneously across desktop widths without pagination
    const all13Ids = [
      "rail-01",
      "rail-02",
      "rail-03",
      "rail-04",
      "rail-05",
      "rail-06",
      "rail-07",
      "rail-08",
      "rail-09",
      "rail-26",
      "rail-27",
      "rail-28",
      "rail-29",
    ];
    for (const id of all13Ids) {
      const btn = page.getByTestId(`rail-piece-${id}`);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-8);
      expect(box!.x + box!.width).toBeLessThanOrEqual(1928);
      const imgMeta = await btn.locator("img").first().evaluate((img: HTMLImageElement) => ({
        src: img.getAttribute("src"),
        complete: img.complete,
        w: img.naturalWidth,
        h: img.naturalHeight,
      }));
      expect((imgMeta.src ?? "").split("?")[0]).toBe(`/media/rail/${id}-front.webp`);
      expect(imgMeta.complete).toBe(true);
      expect(imgMeta.w).toBe(660);
      expect(imgMeta.h).toBe(1100);
    }

    // Verify 1366x768 & 1536x864 also display all 13 Silk Sarees at once cleanly with zero overflow
    for (const deskVp of [
      { width: 1536, height: 864 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(deskVp);
      await page.waitForTimeout(250);
      const deskOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(deskOverflow).toBe(false);
      await expect(page.getByTestId("rail-piece-rail-01")).toBeVisible();
      await expect(page.getByTestId("rail-piece-rail-29")).toBeVisible();
      const lastBox = await page.getByTestId("rail-piece-rail-29").boundingBox();
      expect(lastBox).not.toBeNull();
      expect(lastBox!.x + lastBox!.width).toBeLessThanOrEqual(deskVp.width + 8);
    }
    await page.setViewportSize({ width: 1920, height: 1080 });

    // Zari & Brocade filter shows all 4 new sarees immediately alongside gold/zari signatures
    await page.getByTestId("rail-cat-zari-brocade").click();
    for (const newId of ["rail-26", "rail-27", "rail-28", "rail-29"]) {
      await expect(page.getByTestId(`rail-piece-${newId}`)).toBeVisible();
    }

    // Open Vana Mayil Forest Silk (rail-26), verify commerce + wishlist + Next stepping through all 4 new sarees + PDP navigation
    await page.getByTestId("rail-piece-rail-26").click();
    await expect(page.getByTestId("rail-detail-modal")).toBeVisible();
    await expect(page.getByTestId("rail-detail-modal")).toContainText("Vana Mayil Forest Silk");
    await expect(page.getByTestId("rail-detail-modal")).toContainText("₹28,400");
    await page.getByTestId("rail-wishlist-btn").click();
    await expect(page.getByRole("button", { name: "Open wishlist (1 items)" }).first()).toBeAttached();
    await page.getByTestId("rail-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("1");

    await page.getByTestId("rail-modal-next").click();
    await expect(page.getByTestId("rail-detail-modal")).toContainText("Nisha Hansa Charcoal Silk");
    await page.getByTestId("rail-modal-next").click();
    await expect(page.getByTestId("rail-detail-modal")).toContainText("Aranya Sindoor Brocade Silk");
    await page.getByTestId("rail-modal-next").click();
    await expect(page.getByTestId("rail-detail-modal")).toContainText("Padma Coral Zari Silk");

    // Navigate back to rail-26 and open its product record (/pieces/vana-mayil-forest-silk)
    await page.getByTestId("rail-modal-prev").click();
    await page.getByTestId("rail-modal-prev").click();
    await page.getByTestId("rail-modal-prev").click();
    await expect(page.getByTestId("rail-detail-route-link")).toHaveAttribute("href", "/pieces/vana-mayil-forest-silk");
    await page.getByTestId("rail-detail-route-link").click();
    await expect(page).toHaveURL(/\/pieces\/vana-mayil-forest-silk$/);
    await expect(page.locator("h1")).toHaveText("Vana Mayil Forest Silk");
    await page.getByTestId("piece-detail-add-btn").click();
    await expect(page.getByTestId("nav-bag-count")).toHaveText("2");
    await page.getByRole("link", { name: /Return to The Rack/i }).click();

    // Check required responsive mobile widths (390x844 and 360x800): all 13 silk sarees accessible with 0 overflow
    for (const vp of [
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.locator("#rail").scrollIntoViewIfNeeded();
      await page.getByTestId("rail-cat-silk-sarees").click();
      await page.waitForTimeout(250);
      const railMobileCheck = await page.evaluate(() => {
        const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
        const scroller = document.querySelector("#rail .overflow-x-auto") as HTMLElement | null;
        return {
          overflowX,
          hasHorizontalScroll: scroller ? scroller.scrollWidth > scroller.clientWidth : false,
          countButtons: document.querySelectorAll('#rail [data-testid^="rail-piece-"]').length,
        };
      });
      expect(railMobileCheck.overflowX).toBe(false);
      expect(railMobileCheck.hasHorizontalScroll).toBe(true);
      expect(railMobileCheck.countButtons).toBe(13);
      await expect(page.getByTestId("rail-piece-rail-29")).toBeAttached();
      await page.getByTestId("rail-piece-rail-29").scrollIntoViewIfNeeded();
      await expect(page.getByTestId("rail-piece-rail-29")).toBeVisible();
    }
  });
});
