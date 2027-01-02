// The built app in a browser: its pages open and start, ask nobody but its own server, have no fault that axe finds, and
// can be used on a phone and by keyboard.

import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

/** One of each kind, and addresses of none: the long name has no place to break, and its line would pass a phone's width. */
const PAGES = [
  { path: "/", heading: "Overview", status: 200 },
  { path: "/projects/Cinder", heading: "Cinder", status: 200 },
  { path: "/home", heading: "my-home", status: 200 },
  { path: "/projects/Another", heading: "There is no such page", named: "Error 404", status: 404 },
  { path: `/projects/${"a".repeat(60)}`, heading: "There is no such page", named: "Error 404", status: 404 },
  { path: "/another", heading: "There is no such page", named: "Error 404", status: 404 },
];
const PHONE = { width: 360, height: 700 };
const LOOKS = (["light", "dark"] as const).flatMap((colorScheme) =>
  [{ width: 1280, height: 800 }, PHONE].map((viewport) => ({ colorScheme, viewport })),
);
const groundOf = (page: Page): Promise<string> => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** What has neither a role nor words, by where it stands. */
const SHEET = "dialog > :last-child";
const LIGHT_BEHIND = "main > [aria-hidden] > div";
const SOLID = "main [style*='--lean-x']";
/** Of the entry that is pointed at, and of the one that is open. */
const POINTED = "nav > [aria-hidden]:first-child";
const CHOSEN = "nav > [aria-hidden]:last-child";

const moving = (page: Page): Promise<number> => page.evaluate(() => document.getAnimations().length);

/**
 * What axe finds. Of a text that stands over a picture it says that it cannot tell the contrast, and not that it fails: so the
 * grain, the light and the grid are taken away first, which leaves the plain colour of the ground, and the menu of a phone has
 * its own on itself. Of a single letter, as the
 * initial on a mark, it cannot tell either: `marks.svelte.test.ts` measures those.
 */
async function faultsOf(page: Page): Promise<unknown[]> {
  const plain = `
    body, main { background-image: none !important }
    main > [aria-hidden]:has(> div), canvas, ${SHEET}::before { display: none !important }
    ${SHEET} { background: var(--color-control) }`;
  await page.evaluate((styles) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(styles);
    document.adoptedStyleSheets.push(sheet);
  }, plain);
  const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
  const untold = incomplete.filter(({ id }) => id === "color-contrast").flatMap(({ nodes }) => nodes);
  const ofWords = untold.filter(({ failureSummary }) => !failureSummary?.includes("too short"));
  return [...violations, ...ofWords.map(({ target, failureSummary }) => ({ target, failureSummary }))];
}

/** Until two pictures of the grid in a row are the same. */
const standsStill = async (page: Page): Promise<void> => {
  let before = "";
  await expect
    .poll(async () => {
      const now = await drawn(page);
      const isSame = now === before;
      before = now;
      return isSame;
    })
    .toBe(true);
};

/** SvelteKit adds it once the script of the page has started. */
const started = (page: Page): Promise<void> => expect(page.locator("#svelte-announcer")).toBeAttached();

for (const { path, heading, named = heading, status } of PAGES) {
  test(`${path} opens in the frame, with nothing refused or asked of another address`, async ({ baseURL, page }) => {
    const troubles: string[] = [];
    const asked = new Set<string>();
    page.on("console", (said) => {
      // The browser says so of the page itself, whose status is looked at below.
      const isPage = status === 404 && said.location().url === `${baseURL}${path}`;
      if (["error", "warning"].includes(said.type()) && !isPage) troubles.push(said.text());
    });
    page.on("pageerror", (error) => troubles.push(error.message));
    page.on("request", (request) => asked.add(new URL(request.url()).origin));

    const answer = await page.goto(path);
    await started(page);
    expect(answer?.status()).toBe(status);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page).toHaveTitle(`${named} · Honsha`);
    const menu = page.getByRole("navigation", { name: "Portal" });
    await expect(menu.getByRole("link")).toHaveCount(10);
    await expect(page.locator("nav > ul [aria-current=page]")).toHaveText(
      status === 200 ? [new RegExp(`^\\W*\\w?\\W*${heading}`)] : [],
    );

    const policy = answer?.headers()["content-security-policy"] ?? "";
    expect(policy).toMatch(/^default-src 'none'; /);
    expect(policy).toMatch(/script-src 'self' 'nonce-[^']+'; /);
    expect(policy).toContain("frame-ancestors 'none'");

    expect([...asked]).toEqual([baseURL]);
    expect(troubles).toEqual([]);
  });
}

for (const { colorScheme, viewport } of LOOKS) {
  test.describe(`${colorScheme}, ${viewport.width} pixels wide`, () => {
    test.use({ colorScheme, viewport });
    for (const { path } of PAGES)
      test(`${path} has no fault that axe finds, and does not scroll sideways`, { tag: "@edge" }, async ({ page }) => {
        await page.goto(path);
        await started(page);
        expect(await faultsOf(page)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      });
  });
}

for (const colorScheme of ["light", "dark"] as const)
  test(`on a phone the menu opens over the page, has no fault, and leads to a page: ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(PHONE);
    await page.goto("/");
    await started(page);
    await page.getByRole("button", { name: /^Menu/ }).click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    await expect.poll(() => moving(page)).toBe(0);
    expect(await faultsOf(page)).toEqual([]);
    await drawer.getByRole("link", { name: "Fjord" }).click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL("/projects/Fjord");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
  });

test("on a phone the menu comes from the pill and goes back there, as the page opens by a wave from behind it", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  const pill = page.getByRole("button", { name: /^Menu/ });
  const sheet = page.locator(SHEET);
  /** It is cut to the pill: to its height, and to half its width at each side of the middle. */
  const isInPill = async (): Promise<boolean> => {
    const half = ((await pill.evaluate((part) => (part instanceof HTMLElement ? part.offsetWidth : 0))) / 2).toString();
    const clip = await sheet.evaluate((part) => getComputedStyle(part).clipPath);
    return clip.startsWith(`inset(calc(100% - 48px) calc(50% - ${half}px)`);
  };
  await expect.poll(isInPill).toBe(true);
  // What darkens the page under the open menu, and is not drawn at all without it.
  const veil = page.locator(".veil");
  await expect(veil).toHaveCSS("visibility", "hidden");

  await pill.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect.poll(() => moving(page)).toBe(0);
  await expect(sheet).toHaveCSS("clip-path", /^inset\(0px round 28px\)$/);
  await expect(veil).toHaveCSS("visibility", "visible");
  await expect(veil).toHaveCSS("opacity", "1");
  const box = await menu.boundingBox();
  expect([box?.x, box?.width, (box?.y ?? 0) + (box?.height ?? 0)]).toEqual([10, 340, 686]);
  // It has the focus, so that a screen reader says it, and shows none: nothing in it was chosen yet.
  await expect(menu).toBeFocused();
  await expect(menu).toHaveCSS("outline-style", "none");

  await page.evaluate(() => {
    const look = (): void => {
      const root = document.documentElement;
      const { clipPath } = getComputedStyle(root, "::view-transition-new(panel)");
      if (clipPath.startsWith("circle")) {
        root.dataset.cut = clipPath;
        root.dataset.over = getComputedStyle(root, "::view-transition-group(dock)").zIndex;
        root.dataset.goes = getComputedStyle(root, "::view-transition-old(dock)").transformOrigin;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await menu.getByRole("link", { name: "Fjord" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
  // The panel begins 8 pixels from the left and from the top; the middle of the pill is 38 from the bottom.
  await expect.poll(() => cut(page)).toMatch(/at 172px 654px\)$/);
  expect(await page.evaluate(() => document.documentElement.dataset.over)).toBe("3");
  // The picture of the menu goes there too.
  expect(await page.evaluate(() => document.documentElement.dataset.goes)).toBe("180px 662px");
  await expect.poll(isInPill).toBe(true);
  await expect(veil).toHaveCSS("visibility", "hidden");
});

test("the edge of a wave and the page that it uncovers go by one number, and of the menu nothing is drawn again", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  await page.getByRole("button", { name: /^Menu/ }).click();
  await expect.poll(() => moving(page)).toBe(0);
  // All that moves, from the first frame of the wave to its last.
  const seen = page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const moves = new Set<string>();
        let isPassing = false;
        const look = (): void => {
          const all = document.getAnimations();
          const now = all.some(
            ({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement === "::view-transition-new(panel)",
          );
          if (isPassing && !now) {
            done([...moves].toSorted());
            return;
          }
          isPassing = now;
          for (const move of now ? all : []) {
            const { effect } = move;
            if (!(effect instanceof KeyframeEffect)) continue;
            const isOfMenu = effect.target?.closest(".dock, .veil") ?? null;
            const where = effect.pseudoElement ?? (isOfMenu === null ? effect.target?.localName : "the menu");
            const what = move instanceof CSSAnimation ? move.animationName : "transition";
            moves.add(`${where}: ${what}`);
          }
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );
  await page.getByRole("dialog").getByRole("link", { name: "Fjord" }).click();
  expect(await seen).toEqual([
    "::view-transition-new(panel): spread",
    "::view-transition-old(dock): shrinks",
    "::view-transition-old(veil): goes",
    "span: fade",
    "span: spread",
  ]);
});

test("the menu of a phone is cut to its pill also where the letters are larger", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = "24px"));
  const pill = page.getByRole("button", { name: /^Menu/ });
  await expect.poll(async () => (await pill.boundingBox())?.height).toBe(72);
  await expect(page.locator(SHEET)).toHaveCSS("clip-path", /^inset\(calc\(100% - 72px\) .* round 36px\)$/);

  await pill.click();
  await expect.poll(() => moving(page)).toBe(0);
  // Its picture goes into the middle of the pill, which is 57 pixels from the bottom.
  const goes = page.evaluate(
    () =>
      new Promise<string>((done) => {
        const look = (): void => {
          const { animationName, transformOrigin } = getComputedStyle(
            document.documentElement,
            "::view-transition-old(dock)",
          );
          // In pixels once the picture has a size.
          if (animationName === "shrinks" && transformOrigin.endsWith("px")) done(transformOrigin);
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );
  await page.getByRole("dialog").getByRole("link", { name: "Fjord" }).click();
  expect(await goes).toBe("180px 643px");
});

// The smallest and the largest that Edge and Chrome offer by name.
for (const letters of ["9px", "24px"])
  test(`the frame holds where the letters of the browser are of ${letters}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto(`/projects/${"a".repeat(60)}`);
    await started(page);
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), letters);
    const sideways = (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await expect.poll(sideways).toBe(0);
    await page.getByRole("button", { name: /^Menu/ }).click();
    await expect.poll(() => moving(page)).toBe(0);
    const { x, y, width, height } = (await page.getByRole("dialog").boundingBox()) ?? new DOMRect();
    expect([x >= 0, y >= 0, x + width <= 360, y + height <= 700]).toEqual([true, true, true, true]);
    await page.getByRole("dialog").getByRole("link", { name: "Grove" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grove");
    await expect.poll(sideways).toBe(0);
  });

test("nothing of the menu of a phone that reaches past its edges is a full rectangle, which Safari draws black there", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  await page.getByRole("button", { name: /^Menu/ }).click();
  const radius = await page.locator(SHEET).evaluate((sheet) => getComputedStyle(sheet, "::before").borderTopLeftRadius);
  expect(radius).toBe("52px");
});

test("at both edges of the window there is the colour of the ground, for Safari to give its bars, in light and in dark", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  // Those alone that can be met: what lies under an open dialog is inert, and Safari passes over it.
  const colours = async (): Promise<string[]> =>
    await page.evaluate(() => {
      const within = document.querySelector("dialog:modal") ?? document.body;
      return [...within.querySelectorAll(".tint")]
        .filter((one) => one.checkVisibility({ visibilityProperty: true }))
        .map((one) => getComputedStyle(one).backgroundColor);
    });
  const LIGHT = ["rgb(243, 243, 244)", "rgb(243, 243, 244)"];
  const DARK = ["rgb(8, 9, 10)", "rgb(8, 9, 10)"];
  await expect.poll(colours).toEqual(LIGHT);
  await page.getByRole("button", { name: /^Menu/ }).click();
  await expect.poll(colours).toEqual(LIGHT);
  await page.getByRole("button", { name: "Change between light and dark" }).click();
  await expect.poll(colours).toEqual(DARK);
  await page.keyboard.press("Escape");
  await expect.poll(colours).toEqual(DARK);
});

test("what Safari colours its bars by fades once the circle of the theme has passed, which it waits for", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  await page.getByRole("button", { name: /^Menu/ }).click();
  await expect(page.locator("dialog .tint")).toHaveCount(2);
  await expect.poll(() => moving(page)).toBe(0);
  const times = page.evaluate(
    () =>
      new Promise<{ circle: number; fades: { from: number; lasts: number }[] }>((done) => {
        const look = (): void => {
          const all = document
            .getAnimations()
            .filter((one) => !(one instanceof CSSTransition) || one.transitionProperty === "background-color")
            .flatMap(({ effect }) => (effect instanceof KeyframeEffect ? [effect] : []));
          const circle = all.find(({ pseudoElement }) => pseudoElement === "::view-transition-new(root)");
          if (!circle) {
            requestAnimationFrame(look);
            return;
          }
          done({
            circle: Number(circle.getComputedTiming().endTime),
            fades: all
              .filter(({ target }) => target?.matches("dialog .tint"))
              .map((effect) => effect.getComputedTiming())
              .map(({ delay, duration }) => ({ from: Number(delay), lasts: Number(duration) })),
          });
        };
        look();
      }),
  );
  await page.getByRole("button", { name: "Change between light and dark" }).click();
  const { circle, fades } = await times;
  expect(fades).toHaveLength(2);
  for (const { from, lasts } of fades) {
    // At once as it ends, and soon: what is at the edges would be seen to come late.
    expect(from).toBe(circle);
    expect(from + lasts).toBeLessThanOrEqual(500);
  }
});

/** Each sign of how something stands: an icon, and its words for a screen reader. */
const SIGN = "span:has(> svg + .sr-only)";
/** What each sign says, and how far the middle of what is drawn in it is from the middle of its disc, across and down. */
const offCentre = async (signs: Locator): Promise<[words: string, across: number, down: number][]> => {
  const all = await signs.evaluateAll((discs) =>
    discs.map((disc) => {
      const icon = disc.querySelector("svg");
      const matrix = icon?.getScreenCTM();
      if (!icon || !matrix) throw new Error("A sign with no icon");
      const { x, y, width, height } = icon.getBBox();
      const drawn = new DOMPoint(x + width / 2, y + height / 2).matrixTransform(matrix);
      const box = disc.getBoundingClientRect();
      const words = disc.textContent.trim();
      return { words, across: drawn.x - box.x - box.width / 2, down: drawn.y - box.y - box.height / 2 };
    }),
  );
  return all.map(({ words, across, down }) => [words, tenths(across), tenths(down)]);
};
/** Never -0, which is not 0 for a test. */
const tenths = (one: number): number => Math.round(one * 10) / 10 + 0;

for (const [name, words] of [
  ["Cinder", "Needs attention"],
  ["Atlas", "Something is due"],
  ["Grove", "Not known"],
] as const) {
  test(`the sign on the pill of a phone is in the middle of its disc: ${words}`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto(`/projects/${name}`);
    expect(await offCentre(page.getByRole("button", { name: /^Menu/ }).locator(SIGN))).toEqual([[words, 0, 0]]);
  });
}

test("each sign of the menu is in the middle of its disc, also where the menu is folded", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await started(page);
  const signs = page.locator(`nav > ul ${SIGN}`);
  const all = [
    ["Something is due", 0, 0],
    ["Needs attention", 0, 0],
    ["Not known", 0, 0],
  ];
  expect(await offCentre(signs)).toEqual(all);
  await page.keyboard.press("Control+b");
  await expect(page.locator("html")).toHaveAttribute("data-menu", "folded");
  await expect.poll(async () => await offCentre(signs)).toEqual(all);
});

test("the menu of a phone scrolls where the window is too low for it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 300 });
  await page.goto("/");
  await started(page);
  await page.getByRole("button", { name: /^Menu/ }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect.poll(() => moving(page)).toBe(0);
  const box = await menu.boundingBox();
  expect([box?.y, box?.height]).toEqual([14, 272]);
  const last = menu.getByRole("link", { name: "Grove" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});

test("the menu is at the side from 768 pixels on, and in its pill below them", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 700 });
  await page.goto("/");
  const button = page.getByRole("button", { name: /^Menu/ });
  const menu = page.getByRole("navigation", { name: "Portal" });
  await expect(menu).toBeVisible();
  await expect(button).toBeHidden();
  await page.setViewportSize({ width: 767, height: 700 });
  await expect(menu).toBeHidden();
  await expect(button).toBeVisible();
});

test("the head of a page says where it is, on a phone only by its title and the pill", async ({ page }) => {
  await page.goto("/projects/Atlas");
  // The words of the heading again, which a screen reader is not to say twice.
  const where = page.getByRole("main").locator("div[aria-hidden=true]", { hasText: /^\s*A\s*Atlas\s*$/ });
  await expect(where).toHaveAttribute("aria-hidden", "true");
  await page.setViewportSize(PHONE);
  await expect(where).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Atlas" })).toBeVisible();
});

test("the menu and the page of no address lead back to the overview", async ({ page }) => {
  const overview = page.getByRole("heading", { level: 1, name: "Overview" });
  await page.goto("/projects/Atlas");
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Overview", exact: true }).click();
  await expect(overview).toBeVisible();
  await expect(page).toHaveURL("/");
  await page.goto("/another");
  await page.getByRole("link", { name: "Go to the overview" }).click();
  await expect(overview).toBeVisible();
  await page.goto("/home");
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Overview" }).click();
  await expect(overview).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("by keyboard the first stop leads past the menu, and the menu to a page, with a focus that is seen", async ({
  browserName,
  page,
}) => {
  test.skip(
    browserName === "webkit",
    "Safari passes over links by Tab, until its person asks for them in its settings",
  );
  await page.goto("/");
  await started(page);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Go to the content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  await page.goto("/");
  await started(page);
  // The one that leads past the menu, the name of the portal, the overview, the home, and the first project.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const project = page.getByRole("link", { name: "Atlas" });
  await expect(project).toBeFocused();
  await expect(project).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/projects/Atlas");
});

// Only Edge says which font it drew with.
test(
  "Latin letters are in the app's own Inter, and those that it lacks in a font of the system",
  {
    tag: "@edge",
  },
  async ({ page }) => {
    await page.goto("/");
    await started(page);
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("DOM.enable");
    await devtools.send("CSS.enable");
    const fontsOf = async (text: string): Promise<{ inter: boolean; own: boolean }[]> => {
      await page.getByRole("heading", { level: 1 }).evaluate(async (heading, words) => {
        heading.textContent = words;
        await document.fonts.load("600 25px 'Inter Variable'", words);
        // The browser says which fonts it drew with once it laid the words out.
        heading.getBoundingClientRect();
      }, text);
      const { root } = await devtools.send("DOM.getDocument");
      const { nodeId } = await devtools.send("DOM.querySelector", { nodeId: root.nodeId, selector: "h1" });
      const { fonts } = await devtools.send("CSS.getPlatformFontsForNode", { nodeId });
      return fonts.map(({ familyName, isCustomFont }) => ({
        inter: familyName.startsWith("Inter"),
        own: isCustomFont,
      }));
    };
    expect(await fontsOf("Overview")).toEqual([{ inter: true, own: true }]);
    expect(await fontsOf("Łódź, Čeština")).toEqual([{ inter: true, own: true }]);
    expect(await fontsOf("Обзор")).toEqual([{ inter: false, own: false }]);
  },
);

test("the theme that was chosen is on the page as the server writes it, and holds on the others", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await started(page);
  const light = await groundOf(page);
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await groundOf(page);
  expect(dark).not.toBe(light);
  await page.getByRole("button", { name: "Change between light and dark" }).click();
  await expect.poll(() => groundOf(page)).toBe(light);

  const answer = await page.goto("/home");
  expect(await answer?.text()).toContain('data-theme="light"');
  expect(await groundOf(page)).toBe(light);
});

test("the browser refuses a script and an image that are not the portal's own", async ({ page }) => {
  await page.goto("/");
  // It comes back once both were refused: where one is not, the test ends by its own limit.
  const refused = await page.evaluate(async () => {
    const found: string[] = [];
    const both = new Promise<void>((resolve) => {
      document.addEventListener("securitypolicyviolation", ({ effectiveDirective }) => {
        if (found.push(effectiveDirective) === 2) resolve();
      });
    });
    const script = document.createElement("script");
    script.textContent = "document.title = 'taken'";
    const image = document.createElement("img");
    image.src = "http://127.0.0.1:9/a.png";
    document.body.append(script, image);
    await both;
    return found.toSorted();
  });
  expect(refused).toEqual(["img-src", "script-src-elem"]);
  await expect(page).toHaveTitle("Overview · Honsha");
});

test("the font is asked for with the page, and the code of another page as its link is pointed at", async ({
  page,
}) => {
  const answer = await page.goto("/");
  await started(page);
  const asked = (await answer?.text())?.match(/<link [^>]*as="font"[^>]*>/g);
  expect(asked).toEqual([expect.stringContaining("inter-latin-opsz-normal")]);

  const code = page.waitForRequest(/\/_app\/immutable\/nodes\//);
  await page.getByRole("link", { name: "Fjord" }).hover();
  await code;
  await expect(page).toHaveURL("/");
});

/** How the page that opens is cut, the last time that it was. Empty where none opened by a wave since the page came. */
const cut = (page: Page): Promise<string> => page.evaluate(() => document.documentElement.dataset.cut ?? "");

test.describe("a page that is chosen", () => {
  test.beforeEach(async ({ page }) => {
    // Written down at each frame, since the wave is over before a test could ask.
    await page.addInitScript(() => {
      const look = (): void => {
        const root = document.documentElement;
        const { clipPath } = getComputedStyle(root, "::view-transition-new(panel)");
        if (clipPath.startsWith("circle")) root.dataset.cut = clipPath;
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto("/");
    await started(page);
  });

  test("opens by a wave from the point of the click", async ({ page }) => {
    const main = await page.getByRole("main").boundingBox();
    const link = await page.getByRole("link", { name: "Fjord" }).boundingBox();
    if (main === null || link === null) throw new Error("the page has no panel, or no link");
    const y = link.y + 4;
    await page.mouse.click(link.x + 30, y);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
    await expect.poll(() => cut(page)).toMatch(new RegExp(`at 0px ${y - main.y}px\\)$`));
  });

  test("opens from the middle of its entry where it is chosen by keyboard", async ({ page }) => {
    const main = await page.getByRole("main").boundingBox();
    const fjord = page.getByRole("link", { name: "Fjord" });
    const link = await fjord.boundingBox();
    if (main === null || link === null) throw new Error("the page has no panel, or no link");
    await fjord.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
    await expect.poll(() => cut(page)).toMatch(new RegExp(`at 0px ${link.y + link.height / 2 - main.y}px\\)$`));
  });

  test("is there at once by back and forward, and where less movement is asked for", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("link", { name: "Fjord" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Overview");
    await page.goForward();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
    await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
    expect(await cut(page)).toBe("");
  });

  test("has a wave whose edge fades well before it ends", async ({ page }) => {
    const edge = page.locator("main + [aria-hidden=true] > span");
    await expect(edge).toBeAttached();
    // Held at three moments of its time, as soon as it is there.
    const clear = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const look = (): void => {
            const span = document.querySelector("main + [aria-hidden=true] > span");
            const moves = span?.getAnimations() ?? [];
            if (span === null || moves.length === 0) {
              requestAnimationFrame(look);
              return;
            }
            const at = (part: number): number => {
              for (const move of moves) {
                move.pause();
                move.currentTime = Number(move.effect?.getComputedTiming().duration) * part;
              }
              return Number(getComputedStyle(span).opacity);
            };
            const seen = [at(0.3), at(0.5), at(0.7)];
            for (const move of moves) move.finish();
            done(seen);
          };
          look();
        }),
    );
    await page.getByRole("link", { name: "Fjord" }).click();
    const [early = 0, half = 1, late = 1] = await clear;
    expect(early).toBeGreaterThan(0.8);
    expect(half).toBeLessThan(0.45);
    expect(late).toBeLessThan(0.15);
  });

  for (const colorScheme of ["light", "dark"] as const)
    test(`has a wave that is seen as it passes, and leaves nothing on the page at rest: ${colorScheme}`, async ({
      browserName,
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      const edge = page.locator("main + [aria-hidden=true] > span");
      /** Whether the page looks another with the colours of the edge than without them. */
      const isSeen = async (): Promise<boolean> => {
        const withIt = await page.screenshot();
        await page.evaluate(() => {
          const without = new CSSStyleSheet();
          without.replaceSync("main + [aria-hidden=true] > span { background: none !important }");
          document.adoptedStyleSheets = [without];
        });
        const withoutIt = await page.screenshot();
        await page.evaluate(() => {
          document.adoptedStyleSheets = [];
        });
        // Nothing else may have changed meanwhile, or the two would tell nothing of the edge.
        expect((await page.screenshot()).equals(withIt)).toBe(true);
        return !withIt.equals(withoutIt);
      };
      await expect(edge).toBeAttached();
      await expect.poll(() => moving(page)).toBe(0);
      await expect(async () => expect(await isSeen()).toBe(false)).toPass();

      test.skip(
        browserName !== "chromium",
        "Playwright's Firefox with no window, and its WebKit on Windows, do not draw such a change of page",
      );
      await page.evaluate(() => {
        const hold = (): void => {
          // The three of the wave, which do not begin in one frame, and not that of the entry that is pointed at.
          const moves = document
            .getAnimations()
            .filter((move) => move instanceof CSSAnimation && /(?:uncover|spread|fade)$/.test(move.animationName));
          if (moves.length < 3) requestAnimationFrame(hold);
          for (const move of moves) {
            move.pause();
            move.currentTime = 150;
          }
        };
        hold();
      });
      await page.getByRole("link", { name: "Fjord" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
      // The browser refuses a picture while it takes those of the two pages.
      await expect(async () => expect(await isSeen()).toBe(true)).toPass();

      await page.evaluate(() => {
        for (const move of document.getAnimations()) move.finish();
      });
      await expect.poll(() => moving(page)).toBe(0);
      await expect(async () => expect(await isSeen()).toBe(false)).toPass();
    });

  test("is the last one, where others were chosen while it opened", async ({ page }) => {
    const troubles: string[] = [];
    page.on("pageerror", (error) => troubles.push(error.message));
    // Each as the one before is there, its wave still passing: until then the browser gives a click to nothing.
    const title = page.getByRole("heading", { level: 1 });
    await page.getByRole("link", { name: "Fjord" }).click();
    await expect(title).toHaveText("Fjord");
    await page.getByRole("link", { name: "Atlas" }).click();
    await expect(title).toHaveText("Atlas");
    await page.getByRole("link", { name: "Ember" }).click();
    await expect(page).toHaveURL("/projects/Ember");
    await expect(title).toHaveText("Ember");
    expect(troubles).toEqual([]);
  });
});

test("a page that nobody touches does no work, also after a wave", async ({ page }) => {
  await page.addInitScript(() => {
    const own = globalThis.requestAnimationFrame.bind(globalThis);
    globalThis.requestAnimationFrame = (callback) => {
      const { dataset } = document.documentElement;
      dataset.asked = String(Number(dataset.asked ?? 0) + 1);
      return own(callback);
    };
  });
  await page.goto("/");
  await started(page);
  await page.getByRole("link", { name: "Fjord" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
  await expect.poll(() => moving(page)).toBe(0);
  /** In three tenths of a second. What followed the pointer to the link takes a moment to come to rest. */
  const asked = (): Promise<number> =>
    page.evaluate(async () => {
      const { dataset } = document.documentElement;
      const before = Number(dataset.asked);
      await new Promise((done) => setTimeout(done, 300));
      return Number(dataset.asked) - before;
    });
  await expect.poll(asked).toBe(0);
  expect([await asked(), await moving(page)]).toEqual([0, 0]);
});

/** Writes down in the page, at each frame, how what the browser draws by this name is cut: it is over before a test asks. */
const watchCut = (page: Page, drawn: string): Promise<void> =>
  page.evaluate((name) => {
    const look = (): void => {
      const root = document.documentElement;
      const { clipPath } = getComputedStyle(root, `::view-transition-new(${name})`);
      if (clipPath.startsWith("circle")) root.dataset.cut = clipPath;
      requestAnimationFrame(look);
    };
    look();
  }, drawn);

test("the theme turns by a circle from its button, and at once where less movement is asked for", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await started(page);
  await watchCut(page, "root");
  const button = page.getByRole("button", { name: "Change between light and dark" });
  const light = await groundOf(page);
  await button.click();
  const dark = await groundOf(page);
  expect(dark).not.toBe(light);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  expect(await cut(page)).toBe("");

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  const box = await button.boundingBox();
  if (box === null) throw new Error("the button is not there");
  await button.click();
  await expect.poll(() => groundOf(page)).toBe(light);
  await expect
    .poll(() => cut(page))
    .toMatch(new RegExp(`at ${box.x + box.width / 2}px ${box.y + box.height / 2}px\\)$`));
});

test("what is new is there at once where the browser gives the circle up, as for a window that turns, and nothing fails", async ({
  page,
}) => {
  const troubles: string[] = [];
  page.on("pageerror", (error) => troubles.push(error.message));
  await page.goto("/");
  await started(page);
  const before = await groundOf(page);
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (change) => {
      const passing = start(change);
      passing.skipTransition();
      return passing;
    };
  });
  await page.getByRole("button", { name: "Change between light and dark" }).click();
  await expect.poll(() => groundOf(page)).not.toBe(before);
  await page.getByRole("link", { name: "Fjord" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fjord");
  expect(troubles).toEqual([]);
});

test("a light follows the pointer on the page, in the colour of the project", async ({ page }) => {
  await page.goto("/projects/Fjord");
  await started(page);
  const light = page.locator(LIGHT_BEHIND);
  const middle = async (): Promise<{ x: number; y: number }> => {
    const { x, y, width, height } = (await light.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    return { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
  };
  await expect(light).toBeAttached();
  // It comes there little by little, and not in one jump: the places that it had, one a frame.
  const places = light.evaluate(
    (disc) =>
      new Promise<number>((done) => {
        const seen = new Set<string>();
        const began = performance.now();
        const look = (): void => {
          seen.add(getComputedStyle(disc).translate);
          if (performance.now() - began > 1000) done(seen.size);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await page.mouse.move(600, 300);
  expect(await places).toBeGreaterThan(5);
  await expect.poll(middle).toEqual({ x: 600, y: 300 });
  await page.mouse.move(900, 500);
  await expect.poll(middle).toEqual({ x: 900, y: 500 });
  const colour = (): Promise<string> => light.evaluate((disc) => getComputedStyle(disc).backgroundImage);
  const ofFjord = await colour();
  await page.getByRole("link", { name: "Cinder" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cinder");
  expect(await colour()).not.toBe(ofFjord);
});

const coloursOf = (part: Locator): Promise<string[]> =>
  part.evaluate((one) => getComputedStyle(one).backgroundImage.match(/oklch\([^)]+\)/g) ?? []);

test("the edge of a wave has the colours of the project's mark, all of them in each part that is seen", async ({
  page,
}) => {
  await page.goto("/projects/Atlas");
  await started(page);
  const ofMark = await coloursOf(page.locator(`${SOLID} .bg-mark`));
  const ofEdge = await coloursOf(page.locator(".edge span"));
  expect(new Set(ofEdge)).toEqual(new Set(ofMark));
  // From a menu at the side less than half of the ring is on the window, and from a corner a quarter.
  const turns = await page
    .locator(".edge span")
    .evaluate((edge) => getComputedStyle(edge).backgroundImage.match(/[\d.]+(?=deg)/g) ?? []);
  expect(Math.max(...turns.map(Number))).toBeLessThanOrEqual(120);
  // The wave counts in pixels, whatever the size of the letters.
  await page.evaluate(() => (document.documentElement.style.fontSize = "24px"));
  await expect(page.locator(".edge span")).toHaveCSS("width", "640px");
});

test("the edge of a wave goes around the circle that uncovers the page, also where the letters are larger", async ({
  page,
}) => {
  await page.goto("/projects/Atlas");
  await started(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = "24px"));
  /** How far the middle of the edge is from that of the circle, once the one has begun to grow. */
  const apart = page.evaluate(
    () =>
      new Promise<number>((done) => {
        const look = (): void => {
          const edge = document.querySelector(".edge span");
          if (!edge || edge.getAnimations().length === 0 || edge.getBoundingClientRect().width === 0) {
            requestAnimationFrame(look);
            return;
          }
          const { left, top, width, height } = edge.getBoundingClientRect();
          const panel = document.querySelector("main")?.getBoundingClientRect() ?? new DOMRect();
          const { style } = document.documentElement;
          const across = left + width / 2 - panel.left - parseFloat(style.getPropertyValue("--wave-x"));
          const down = top + height / 2 - panel.top - parseFloat(style.getPropertyValue("--wave-y"));
          done(Math.hypot(across, down));
        };
        requestAnimationFrame(look);
      }),
  );
  await page.getByRole("link", { name: "Fjord" }).click();
  expect(await apart).toBeLessThan(1);
});

test("a button goes in as it is pressed", async ({ page }) => {
  await page.goto("/");
  await started(page);
  const button = page.getByRole("button", { name: "Change between light and dark" });
  const widthOf = async (): Promise<number> => (await button.boundingBox())?.width ?? 0;
  const atRest = await widthOf();
  await button.hover();
  expect(await widthOf()).toBe(atRest);
  await page.mouse.down();
  await expect.poll(widthOf).toBeCloseTo(atRest * 0.9);
  await page.mouse.move(600, 300);
  await page.mouse.up();
  await expect.poll(widthOf).toBe(atRest);
});

test("the light stays where it is under a finger, and where less movement is asked for", async ({ page }) => {
  const light = page.locator(LIGHT_BEHIND);
  const placeAfter = (pointerType: string): Promise<string> =>
    light.evaluate(async (disc, type) => {
      dispatchEvent(new PointerEvent("pointermove", { pointerType: type, clientX: 600, clientY: 300 }));
      await new Promise((done) => setTimeout(done, 150));
      return getComputedStyle(disc).translate;
    }, pointerType);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await placeAfter("mouse")).toBe("0px");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  expect(await placeAfter("touch")).toBe("0px");
  expect(await placeAfter("mouse")).not.toBe("0px");
});

for (const { name, width } of [
  { name: "grain", width: 1280 },
  // Fainter on a phone, whose dots are so small that each of the grain is drawn on several.
  { name: "grain-faint", width: PHONE.width },
])
  test(`the grain of the ground is a file of the app, and the only one that is asked for: ${name}`, async ({
    page,
  }) => {
    const asked: string[] = [];
    page.on("response", (answer) => {
      const [, file] = /\/(grain[^./]*)\.[^/]+\.svg$/.exec(answer.url()) ?? [];
      if (file !== undefined) asked.push(`${file} ${answer.status()}`);
    });
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/", { waitUntil: "networkidle" });
    expect(asked).toEqual([`${name} 200`]);
    const isGrain = new RegExp(`/${name}\\.[^/]+\\.svg"\\)$`);
    await expect(page.locator("body")).toHaveCSS("background-image", isGrain);
    await expect(page.getByRole("main")).toHaveCSS("background-image", isGrain);
  });

/** Where the lines from above pass, in a row near the pointer and in the middle of two lines: no picture, whose edges a browser may soften anew. */
const drawn = (page: Page): Promise<string> =>
  page.locator("canvas").evaluate((canvas) => {
    const context = canvas instanceof HTMLCanvasElement ? canvas.getContext("2d") : null;
    if (!context) throw new Error("There is no grid");
    const { data } = context.getImageData(0, 288, context.canvas.width, 1);
    return Array.from({ length: context.canvas.width }, (_, at) => at)
      .filter((at) => (data[at * 4 + 3] ?? 0) > 20)
      .join();
  });
/** How many dots of a line there are in the first column of the grid, 100 pixels up and down from here. */
const linesAtTheEdge = (page: Page, middle: number): Promise<number> =>
  page.locator("canvas").evaluate((canvas, y) => {
    const context = canvas instanceof HTMLCanvasElement ? canvas.getContext("2d") : null;
    if (!context) throw new Error("There is no grid");
    const { data } = context.getImageData(2, y - 100, 1, 200);
    return data.filter((part, at) => at % 4 === 3 && part > 20).length;
  }, middle);

test("behind a page that is not there a grid bends towards the pointer, up to its edges, and lies straight again", async ({
  page,
}) => {
  await page.goto("/another");
  await started(page);
  const { x, y } = (await page.locator("canvas").boundingBox()) ?? { x: 0, y: 0 };
  await expect.poll(() => linesAtTheEdge(page, 300)).toBeGreaterThanOrEqual(6);
  const straight = await drawn(page);
  await page.mouse.move(x + 90, y + 300);
  await expect.poll(() => drawn(page)).not.toBe(straight);
  await standsStill(page);
  expect(await linesAtTheEdge(page, 300)).toBeGreaterThanOrEqual(6);
  // Over a word of the page it goes on.
  await page.getByRole("link", { name: "Go to the overview" }).hover();
  await standsStill(page);
  expect(await drawn(page)).not.toBe(straight);
  // Over the menu it does not.
  await page.mouse.move(40, 400);
  await expect.poll(() => drawn(page)).toBe(straight);
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, viewport: PHONE });

  test("the grid bends, and lies straight as it goes and where less movement is asked for", async ({ page }) => {
    await page.goto("/another");
    await started(page);
    await expect.poll(() => linesAtTheEdge(page, 300)).toBeGreaterThanOrEqual(6);
    // Or the browser would take the finger for itself as it moves, to scroll. Two of them still enlarge the page.
    await expect(page.getByRole("main")).toHaveCSS("touch-action", "pinch-zoom");
    // So it is with letters of another size, of which the room around the panel is made.
    await page.evaluate(() => (document.documentElement.style.fontSize = "12px"));
    await expect.poll(async () => (await page.getByRole("main").boundingBox())?.height).toBe(688);
    await expect(page.getByRole("main")).toHaveCSS("touch-action", "pinch-zoom");
    await page.evaluate(() => (document.documentElement.style.fontSize = ""));
    await expect.poll(async () => (await page.getByRole("main").boundingBox())?.height).toBe(684);
    await standsStill(page);
    const straight = await drawn(page);
    const putOn = (): Promise<boolean> =>
      page
        .locator("canvas")
        .evaluate((canvas) =>
          canvas.dispatchEvent(
            new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true, clientX: 150, clientY: 330 }),
          ),
        );
    await putOn();
    await expect.poll(() => drawn(page)).not.toBe(straight);
    // One of the browser's own, which comes and goes.
    await page.touchscreen.tap(150, 330);
    await expect.poll(() => drawn(page)).toBe(straight);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/another");
    await started(page);
    await expect.poll(() => drawn(page)).toBe(straight);
    await putOn();
    await standsStill(page);
    expect(await drawn(page)).toBe(straight);
  });
});

test("a page of no address that is longer than the window is scrolled by a finger", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(`/projects/${"a".repeat(1500)}`);
  await started(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true);
  await expect(page.getByRole("main")).toHaveCSS("touch-action", "auto");
});

test("the grid ends where the panel does, at its round corners too", async ({ page }) => {
  await page.goto("/another");
  await expect(page.locator("canvas")).toHaveCSS("border-bottom-left-radius", "14px");
});

test("the menu opens and folds at once where less movement is asked for", async ({ page }) => {
  const movesBy = async (name: string | RegExp): Promise<number> => {
    await expect.poll(() => moving(page)).toBe(0);
    return page.getByRole("button", { name }).evaluate((button) => {
      if (button instanceof HTMLElement) button.click();
      return document.getAnimations().length;
    });
  };
  await page.goto("/");
  // It comes a moment after the page, and fades in.
  await expect(page.locator(LIGHT_BEHIND)).toBeAttached();
  await expect.poll(() => movesBy("Fold or open the menu")).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await movesBy("Fold or open the menu")).toBe(0);
  await page.setViewportSize(PHONE);
  expect(await movesBy(/^Menu/)).toBe(0);
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await movesBy(/^Menu/)).toBeGreaterThan(0);
});

for (const viewport of [{ width: 1280, height: 800 }, PHONE])
  test(`nothing shifts as a page loads: ${viewport.width} pixels wide`, { tag: "@edge" }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/projects/Cinder", { waitUntil: "networkidle" });
    await started(page);
    const shifts = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          let count = 0;
          new PerformanceObserver((list) => (count += list.getEntries().length)).observe({
            type: "layout-shift",
            buffered: true,
          });
          setTimeout(() => done(count), 600);
        }),
    );
    expect(shifts).toBe(0);
  });

/** Whether what stands over the title is not turned at all. */
const isFlat = (page: Page): Promise<boolean> =>
  page.locator(`${SOLID} > *`).evaluate((solid) => new DOMMatrix(getComputedStyle(solid).transform).isIdentity);

for (const path of ["/projects/Fjord", "/home"])
  test(`${path} has a solid that leans where the pointer is near, and lies flat where it is not`, async ({ page }) => {
    await page.goto(path);
    await started(page);
    const { x, y, width, height } = (await page.locator(SOLID).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    expect([width, height]).toEqual([92, 92]);
    const beside = (by: number): Promise<void> => page.mouse.move(x + width / 2 + by, y + height / 2);
    await beside(175);
    await page.mouse.move(x + width / 2 + 180, y + height / 2 + 20);
    expect(await isFlat(page)).toBe(true);
    await beside(60);
    await expect.poll(() => isFlat(page)).toBe(false);
    await beside(300);
    await expect.poll(() => isFlat(page)).toBe(true);
  });

test("a solid lies flat where a finger touches the page elsewhere, and where less movement is asked for", async ({
  page,
}) => {
  const pointWith = (pointerType: string): Promise<void> =>
    page.locator(SOLID).evaluate((solid, type) => {
      const { x, y } = solid.getBoundingClientRect();
      dispatchEvent(new PointerEvent("pointermove", { pointerType: type, clientX: x + 80, clientY: y + 20 }));
    }, pointerType);
  /** What it is to do it does at once: a style says how far it is to lean. */
  const isAskedToLean = async (): Promise<boolean> =>
    (await page.locator(SOLID).getAttribute("style"))?.includes("--open: 1") ?? false;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projects/Fjord");
  await started(page);
  await pointWith("mouse");
  expect(await isAskedToLean()).toBe(false);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/projects/Fjord");
  await started(page);
  await pointWith("touch");
  expect(await isAskedToLean()).toBe(false);
  await pointWith("mouse");
  expect(await isAskedToLean()).toBe(true);
});

test("a solid follows the finger that is put on it, and lies flat again as this goes", async ({ page }) => {
  await page.goto("/projects/Fjord");
  await started(page);
  const solid = page.locator(SOLID);
  const touch = (type: string, right: number, down: number): Promise<void> =>
    solid.evaluate(
      (on, [kind, x, y]) => {
        const box = on.getBoundingClientRect();
        const at = { clientX: box.left + 46 + x, clientY: box.top + 46 + y };
        on.firstElementChild?.dispatchEvent(new PointerEvent(kind, { pointerType: "touch", bubbles: true, ...at }));
      },
      [type, right, down] as const,
    );
  // The page does not scroll under a finger that turns it.
  await expect(solid).toHaveCSS("touch-action", "none");
  await touch("pointerdown", 46, 0);
  await expect(solid).toHaveAttribute("style", /--lean-x: 24\.00; --lean-y: 0\.00/);
  // It holds the finger also where this goes past its edge.
  await touch("pointermove", 0, 300);
  await expect(solid).toHaveAttribute("style", /--lean-x: 0\.00; --lean-y: -24\.00/);
  await touch("pointerup", 0, 300);
  // It takes its time, and more where the machine gives the browser few frames.
  await expect(solid).toHaveAttribute("style", /--lean-x: 0\.00; --lean-y: 0\.00; --open: 0/, { timeout: 15_000 });
  await touch("pointerdown", -46, 0);
  await touch("pointercancel", -46, 0);
  await expect(solid).toHaveAttribute("style", /--lean-x: 0\.00; --lean-y: 0\.00; --open: 0/, { timeout: 15_000 });
});

test("a solid leans by how far along it the finger is, also where the letters are larger", async ({ page }) => {
  await page.goto("/projects/Fjord");
  await started(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = "24px"));
  const solid = page.locator(SOLID);
  await solid.evaluate((on) => {
    const { left, top, width, height } = on.getBoundingClientRect();
    const at = { clientX: left + width * 0.75, clientY: top + height / 2 };
    on.firstElementChild?.dispatchEvent(
      new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true, ...at }),
    );
  });
  await expect(solid).toHaveAttribute("style", /--lean-x: 12\.00; --lean-y: 0\.00/);
});

test("a solid leans under a finger that trembles, never from the beginning again, and swings back slowly", async ({
  page,
}) => {
  await page.goto("/projects/Fjord");
  await started(page);
  const seen = await page.locator(`${SOLID} > *`).evaluate(
    (on) =>
      new Promise<{ transitions: number; held: number; soon: number }>((done) => {
        const { left, top } = on.getBoundingClientRect();
        const touch = (type: string, right: number): boolean =>
          on.dispatchEvent(
            new PointerEvent(type, { pointerType: "touch", bubbles: true, clientX: left + right, clientY: top + 46 }),
          );
        const lean = (): number => (Math.asin(-new DOMMatrix(getComputedStyle(on).transform).m13) * 180) / Math.PI;
        const from = performance.now();
        let [count, transitions, held, release] = [0, 0, 0, 0];
        const step = (): void => {
          const now = performance.now();
          if (release === 0) {
            // A transition would begin again at each move, and Safari show none of it until the finger is still.
            touch("pointermove", 76 + (count % 2) * 0.6);
            transitions += on.getAnimations().length;
            // By the frames too, which are few where the machine has much to do.
            if (++count > 60 && now - from > 600) {
              held = lean();
              touch("pointerup", 76);
              release = now;
            }
          } else if (now - release > 80) {
            done({ transitions, held, soon: lean() });
            return;
          }
          requestAnimationFrame(step);
        };
        touch("pointerdown", 76);
        requestAnimationFrame(step);
      }),
  );
  expect(seen.transitions).toBe(0);
  expect(seen.held).toBeGreaterThan(15);
  // All at once it would be nearly flat by then.
  expect(seen.soon).toBeGreaterThan(8);
  await expect.poll(() => isFlat(page), { timeout: 15_000 }).toBe(true);
});

test("the folder of the home opens as the pointer comes to it, and closes as it goes", async ({ page }) => {
  await page.goto("/home");
  await started(page);
  const folder = page.locator(SOLID);
  await expect(folder).toBeAttached();
  const sheet = folder.locator(".bg-on-mark").first();
  const topOf = (): Promise<number> => sheet.evaluate((paper) => paper.getBoundingClientRect().top);
  const closed = await topOf();
  await folder.hover();
  await expect.poll(topOf).toBeLessThan(closed - 8);
  await page.mouse.move(900, 600);
  await expect.poll(topOf).toBeCloseTo(closed, 0);
});

/**
 * Writes down in the page what of the menu begins to slide: the box of the pointer, the shine over
 * the sign of the portal, or a button by its name. An event says so,
 * however few frames the machine gives the browser.
 */
const watchSlides = (page: Page): Promise<void> =>
  page.evaluate(() => {
    document.addEventListener("transitionrun", ({ propertyName, pseudoElement, target }) => {
      if (propertyName !== "translate" || !(target instanceof Element)) return;
      const ofPart = target.matches("nav > :first-child") ? "the box" : target.querySelector("button")?.ariaLabel;
      const what = pseudoElement === "::after" ? "the shine" : ofPart;
      const { dataset } = document.documentElement;
      if (what) dataset.slid = [...(dataset.slid?.split(", ") ?? []), what].toSorted().join(", ");
    });
  });
/** What slid since this was asked the last time. */
const slidOf = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => {
    const { dataset } = document.documentElement;
    const { slid: what } = dataset;
    delete dataset.slid;
    return what;
  });

test("the buttons under the menu slide to their new places as it folds and as it opens, and do not jump", async ({
  page,
}) => {
  await page.goto("/");
  await started(page);
  await watchSlides(page);
  const fold = page.getByRole("button", { name: "Fold or open the menu" });
  const theme = page.getByRole("button", { name: "Change between light and dark" });
  const places = async (): Promise<(number | undefined)[]> => {
    const [one, other] = [await theme.boundingBox(), await fold.boundingBox()];
    return [one?.x, one?.y, other?.x, other?.y];
  };
  const open = [11, 678, 49, 678];
  expect(await places()).toEqual(open);
  await fold.click();
  await expect.poll(places).toEqual([11, 640, 11, 678]);
  expect(await slidOf(page)).toBe("Change between light and dark, Fold or open the menu");
  await fold.click();
  await expect.poll(places).toEqual(open);
  expect(await slidOf(page)).toBe("Change between light and dark, Fold or open the menu");
});

test("the pill has the focus once the menu is closed, and shows it to who uses the keyboard alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await started(page);
  const pill = page.getByRole("button", { name: "Menu" });
  const menu = page.getByRole("dialog", { name: "Menu" });
  await pill.click();
  await expect(menu).toBeVisible();
  await page.mouse.click(195, 40);
  await expect(pill).toBeFocused();
  await expect(pill).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pill).toBeFocused();
  await expect(pill).toHaveCSS("outline-style", "solid");
});

test("the mark of a project has the same room above, below and at its left", async ({ page }) => {
  await page.goto("/");
  await started(page);
  const rooms = (): Promise<number[]> =>
    page.locator("nav li a:has([data-colour]):visible").evaluateAll((entries) => [
      ...new Set(
        entries.flatMap((entry) => {
          const box = entry.getBoundingClientRect();
          const mark = entry.querySelector("[data-colour]")?.getBoundingClientRect() ?? new DOMRect();
          return [mark.top - box.top, box.bottom - mark.bottom, mark.left - box.left];
        }),
      ),
    ]);
  expect(await rooms()).toEqual([6]);
  await page.keyboard.press("Control+b");
  await expect(page.locator("html")).toHaveAttribute("data-menu", "folded");
  expect(await rooms()).toEqual([6]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Menu" }).click();
  await expect.poll(() => moving(page)).toBe(0);
  expect(await rooms()).toEqual([12]);
});

/** The entry of the menu that has the box of the pointer, by where this is. */
const boxed = (page: Page): Promise<string | null> =>
  page.evaluate((pointed) => {
    const box = document.querySelector(pointed)?.getBoundingClientRect();
    const entry = [...document.querySelectorAll("nav li a")].find((link) => {
      const { top, left, width, height } = link.getBoundingClientRect();
      return (
        Math.abs(top - (box?.top ?? -1)) < 0.5 && left === box?.left && width === box.width && height === box.height
      );
    });
    return entry?.querySelector(".truncate")?.textContent ?? null;
  }, POINTED);
test("the entry that is pointed at has a box, which comes there at once and slides to the next one", async ({
  page,
}) => {
  await page.goto("/");
  await started(page);
  await watchSlides(page);
  expect(await boxed(page)).toBeNull();
  await page.getByRole("link", { name: "Dune" }).hover();
  await expect.poll(() => boxed(page)).toBe("Dune");
  expect(await slidOf(page)).toBeUndefined();
  await page.getByRole("link", { name: "Fjord" }).hover();
  await expect.poll(() => boxed(page)).toBe("Fjord");
  expect(await slidOf(page)).toBe("the box");
  // Over the heading, and as the menu is folded.
  await page.getByRole("link", { name: "my-home" }).hover();
  await expect.poll(() => boxed(page)).toBe("my-home");
  await page.keyboard.press("Control+b");
  await expect.poll(() => boxed(page)).toBe("my-home");
  await page.mouse.move(900, 600);
  await expect(page.locator(POINTED)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("link", { name: "Dune" }).hover();
  await slidOf(page);
  await page.getByRole("link", { name: "Grove" }).hover();
  await expect.poll(() => boxed(page)).toBe("Grove");
  expect(await slidOf(page)).toBeUndefined();
});

/** What would move by a style as soon as something changes, each part named by its tag and its classes. */
const readyToMove = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *")].flatMap((part) =>
      ["", "::before", "::after"]
        .filter((pseudo) => {
          const { transitionProperty, transitionDuration, animationName } = getComputedStyle(part, pseudo);
          return animationName !== "none" || (transitionProperty !== "none" && /[1-9]/.test(transitionDuration));
        })
        .map((pseudo) => `${part.localName}.${part.getAttribute("class") ?? ""}${pseudo}`),
    ),
  );

for (const address of ["/", "/home", "/projects/Birch", "/another"])
  test(`nothing is ready to move where less movement is asked for: ${address}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(address);
    await started(page);
    await expect(page.locator(LIGHT_BEHIND)).toBeAttached();
    await page.getByRole("button", { name: "Fold or open the menu" }).hover();
    await expect(page.locator("[role=tooltip]")).toBeVisible();
    expect(await readyToMove(page)).toEqual([]);
    await page.getByRole("link", { name: "Dune" }).hover();
    await expect(page.locator(POINTED)).toBeAttached();
    expect(await readyToMove(page)).toEqual([]);
    // The shine over the sign of the portal is there for who points at it alone.
    await page.getByRole("link", { name: "Honsha" }).hover();
    expect(await readyToMove(page)).toEqual([]);
    await page.setViewportSize(PHONE);
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    expect(await readyToMove(page)).toEqual([]);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await readyToMove(page)).not.toEqual([]);
  });

test("the box of the pointer and the tooltip go at once where less movement is asked for", async ({ page }) => {
  await page.goto("/");
  await started(page);
  const areThereStill = async (): Promise<boolean[]> => {
    await page.getByRole("button", { name: "Fold or open the menu" }).hover();
    await expect(page.locator("[role=tooltip]")).toBeVisible();
    const tip = await page.evaluate(async () => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      await new Promise((done) => setTimeout(done));
      return document.querySelector("[role=tooltip]") !== null;
    });
    const entry = page.getByRole("link", { name: "Dune" });
    await entry.hover();
    await expect(page.locator(POINTED)).toBeAttached();
    const box = await entry.evaluate(async (link, pointed) => {
      link.closest("ul")?.dispatchEvent(new PointerEvent("pointerleave"));
      await new Promise((done) => setTimeout(done));
      return document.querySelector(pointed) !== null;
    }, POINTED);
    await expect(page.locator(`${POINTED}, [role=tooltip]`)).toHaveCount(0);
    return [tip, box];
  };
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await areThereStill()).toEqual([false, false]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await areThereStill()).toEqual([true, true]);
});

/** Longer than a tooltip waits before it comes. */
const wouldHaveCome = (page: Page): Promise<void> => page.evaluate(() => new Promise((done) => setTimeout(done, 450)));

test("an entry has neither a box nor a tooltip under a finger", async ({ page }) => {
  await page.goto("/");
  await started(page);
  await page.keyboard.press("Control+b");
  const comeWith = (pointerType: string): Promise<void> =>
    page.getByRole("link", { name: "Dune" }).evaluate((link, type) => {
      link.dispatchEvent(new PointerEvent("pointerenter", { pointerType: type }));
    }, pointerType);
  await comeWith("touch");
  await wouldHaveCome(page);
  await expect(page.locator(`${POINTED}, [role=tooltip]`)).toHaveCount(0);
  await comeWith("mouse");
  await expect(page.locator(`${POINTED}, [role=tooltip]`)).toHaveCount(2);
});

test("the menu of a phone, where every word stands, has no tooltip", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await started(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Change between light and dark" }).hover();
  await wouldHaveCome(page);
  await expect(page.locator("[role=tooltip]")).toHaveCount(0);
});

test("a shine passes over the sign of the portal as it is pointed at", async ({ page }) => {
  await page.goto("/");
  await started(page);
  const sign = page.getByRole("link", { name: "Honsha" });
  const shineAt = (): Promise<number> =>
    sign.evaluate((link) => parseFloat(getComputedStyle(link.firstElementChild ?? link, "::after").translate) || 0);
  expect(await shineAt()).toBe(0);
  await watchSlides(page);
  await sign.hover();
  await expect.poll(shineAt).toBe(44);
  expect(await slidOf(page)).toBe("the shine");
  // It goes back unseen, and does not pass a second time.
  await page.mouse.move(900, 600);
  await expect.poll(shineAt).toBe(0);
  expect(await slidOf(page)).toBeUndefined();
});

for (const { name, where } of [
  { name: "Dune", where: "nav a [data-colour=umber]" },
  // The entry of the open page is seen in its box, which holds the entries once more.
  { name: "Birch", where: `${CHOSEN} [data-colour=moss]` },
])
  test(`the mark of a project has a glow in its colour as its entry is pointed at, and stands still: ${name}`, async ({
    page,
  }) => {
    await page.goto("/projects/Birch");
    await started(page);
    const mark = page.locator(where).first();
    const glow = (): Promise<string> => mark.evaluate((one) => getComputedStyle(one, "::after").opacity);
    expect(await glow()).toBe("0");
    const before = await mark.boundingBox();
    await page.getByRole("link", { name }).hover();
    await expect.poll(glow).toBe("1");
    expect(await mark.boundingBox()).toEqual(before);
    const glows = await page.locator("nav:visible [data-colour]").evaluateAll((marks) =>
      marks.map((one) => {
        const { opacity, boxShadow } = getComputedStyle(one, "::after");
        return { opacity, boxShadow };
      }),
    );
    // No other: each that glows is drawn by itself, also where the box cuts it away.
    expect(glows.filter(({ opacity }) => opacity !== "0")).toHaveLength(1);
    // Each in its own colour: the entries stand there twice, and the projects are seven.
    expect(new Set(glows.map(({ boxShadow }) => boxShadow)).size).toBe(7);
    await page.mouse.move(900, 600);
    await expect.poll(glow).toBe("0");
  });

test("the menu that was folded is so as the server writes the page, and says its entries beside them", async ({
  page,
}) => {
  await page.goto("/");
  await started(page);
  const side = page.getByRole("navigation", { name: "Portal" });
  const widthOf = async (): Promise<number> => Math.round((await side.boundingBox())?.width ?? 0);
  const tip = page.locator("[role=tooltip]");
  expect(await widthOf()).toBe(236);
  await side.getByRole("link", { name: "Cinder" }).hover();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
  await expect(tip).toBeHidden();

  await page.getByRole("button", { name: "Fold or open the menu" }).click();
  await expect.poll(widthOf).toBe(52);
  const answer = await page.goto("/projects/Fjord");
  expect(await answer?.text()).toContain('data-menu="folded"');
  await started(page);
  expect(await widthOf()).toBe(52);
  // Each entry is as wide as it is tall, with the badge of how it stands at the corner of it.
  const places = await page.locator(`nav > ul ${SIGN}`).evaluateAll((signs) =>
    signs.map((sign) => {
      const entry = sign.closest("a")?.getBoundingClientRect();
      const { right, top, width } = sign.getBoundingClientRect();
      return [entry?.width, entry?.height, right - (entry?.right ?? 0), top - (entry?.top ?? 0), width];
    }),
  );
  expect(places).toEqual([1, 2, 3].map(() => [32, 32, 5, -5, 16]));

  await side.getByRole("link", { name: "Cinder" }).hover();
  await expect(tip).toHaveText("Cinder · Needs attention");
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await side.getByRole("link", { name: "Dune" }).hover();
  await expect(tip).toHaveText("Dune");
  await page.mouse.move(900, 600);
  await expect(tip).toBeHidden();
});

test("a tooltip is there for the focus of the keyboard too, and stays as the pointer goes to it", async ({
  browserName,
  page,
}) => {
  await page.goto("/");
  await started(page);
  const button = page.getByRole("button", { name: "Fold or open the menu" });
  const tip = page.locator("[role=tooltip]");
  await button.hover();
  await expect(tip).toHaveText(/^Fold the menu ?(?:Ctrl\+B|⌘B)$/);
  await tip.hover();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
  await expect(tip).toBeVisible();
  await button.click();
  await page.mouse.move(900, 600);
  await expect(tip).toBeHidden();
  test.skip(browserName === "webkit", "Tab passes over links in WebKit");
  await button.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(tip).toHaveText(/^Switch to (?:light|dark)$/);
  await page.keyboard.press("Shift+Tab");
  await expect(tip).toHaveText("Grove · Not known");
});

test("the box of the chosen entry slides to the next one, and is there at once where less movement is asked for", async ({
  page,
}) => {
  await page.goto("/projects/Atlas");
  await started(page);
  const ink = page.locator(CHOSEN);
  /** The tops that it had, one a frame, until it stands still. */
  const topsAs = async (name: string): Promise<number[]> => {
    const tops = ink.evaluate(
      (box) =>
        new Promise<number[]>((done) => {
          const seen: number[] = [];
          const began = performance.now();
          const look = (): void => {
            seen.push(Number.parseFloat(getComputedStyle(box).clipPath.slice("inset(".length)));
            if (performance.now() - began > 1200) done([...new Set(seen)]);
            else requestAnimationFrame(look);
          };
          look();
        }),
    );
    await page.getByRole("link", { name }).click();
    return tops;
  };
  // The first change has the browser make ready, and may take some of its frames.
  await topsAs("Birch");
  const slid = await topsAs("Grove");
  // More than where it was and where it goes.
  expect(slid.length).toBeGreaterThan(2);
  expect(slid).toEqual(slid.toSorted((one, other) => one - other));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projects/Atlas");
  await started(page);
  expect(await topsAs("Ember")).toHaveLength(2);
});

for (const colorScheme of ["light", "dark"] as const)
  test(`the folded menu has no fault that axe finds: ${colorScheme}`, { tag: "@edge" }, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/projects/Cinder");
    await started(page);
    await page.getByRole("button", { name: "Fold or open the menu" }).click();
    await page.getByRole("link", { name: "Atlas" }).hover();
    await expect(page.locator("[role=tooltip]")).toBeVisible();
    await expect.poll(() => moving(page)).toBe(0);
    expect(await faultsOf(page)).toEqual([]);
  });
