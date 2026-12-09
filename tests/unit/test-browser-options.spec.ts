/**
 * Unit tests for the browser launch options (config/settings.ts) and how playwright.config.ts hands them to each project.
 *
 * `--disable-extensions`, `--no-sandbox` and `--disable-dev-shm-usage` are Chromium switches. WebKit's launcher rejects an option it
 * does not know ("Cannot parse arguments: Unknown option --disable-extensions") and exits, so every webkit test failed in
 * browserType.launch. No browser is started here.
 */
import { test, expect } from "@playwright/test";
import config from "../../playwright.config.js";
import { settings } from "../../config/settings.js";

let savedCi: string | undefined;

test.beforeEach(() => {
  savedCi = process.env.CI;
  delete process.env.CI;
});

test.afterEach(() => {
  if (savedCi === undefined) delete process.env.CI;
  else process.env.CI = savedCi;
});

test("chromium gets --disable-extensions", () => {
  expect(settings.getBrowserOptions("chromium").args).toEqual(["--disable-extensions"]);
});

test("chromium gets the container flags on CI only", () => {
  process.env.CI = "true";
  expect(settings.getBrowserOptions("chromium").args).toEqual(["--disable-extensions", "--no-sandbox", "--disable-dev-shm-usage"]);
});

for (const browser of ["firefox", "webkit"] as const) {
  test(`${browser} gets no Chromium switches, on CI or not`, () => {
    expect(settings.getBrowserOptions(browser).args ?? []).toEqual([]);
    process.env.CI = "true";
    expect(settings.getBrowserOptions(browser).args ?? []).toEqual([]);
  });

  test(`${browser} keeps headless and slowMo`, () => {
    const options = settings.getBrowserOptions(browser);
    expect(options.headless).toBe(settings.HEADLESS);
    expect(options.slowMo).toBe(settings.SLOW_MO);
  });
}

test("with no argument the options follow BROWSER", () => {
  expect(settings.getBrowserOptions()).toEqual(settings.getBrowserOptions(settings.BROWSER));
});

test.describe("playwright.config.ts projects", () => {
  // What the project launches with: its own `use` over the top-level one, as Playwright merges them.
  const launchOptionsOf = (name: string) => {
    const project = config.projects?.find((p) => p.name === name);
    expect(project, `project ${name}`).toBeDefined();
    return { ...config.use, ...project?.use }.launchOptions;
  };

  test("the chromium project launches with the Chromium switches", () => {
    expect(launchOptionsOf("chromium")?.args).toContain("--disable-extensions");
  });

  for (const browser of ["firefox", "webkit"]) {
    test(`the ${browser} project launches with no args`, () => {
      expect(launchOptionsOf(browser)?.args ?? []).toEqual([]);
    });
  }
});
