import { expect, type Page, test } from "@playwright/test";

const email = process.env.E2E_EMAIL ?? "";
const password = process.env.E2E_PASSWORD ?? "";

// Le plan Free de Xano renvoie 429 au-delà d'environ 10 requêtes / 20 s. Un login
// enchaîne déjà ~4 appels Xano (login, me, mes formations, analytics) : on laisse la
// fenêtre se vider avant chaque rafale.
const XANO_WINDOW_MS = 20_000;
function waitForXanoWindow(page: Page) {
  return page.waitForTimeout(XANO_WINDOW_MS);
}

async function login(page: Page, pwd = password, loginEmail = email) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(loginEmail);
  await page.getByLabel("Mot de passe").fill(pwd);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

function courseCard(page: Page) {
  return page.getByRole("link", { name: /Automatiser avec Make/ });
}

test.beforeAll(() => {
  if (!email || !password) {
    throw new Error(
      "Variables manquantes pour l'e2e : E2E_EMAIL, E2E_PASSWORD",
    );
  }
});

test("wrong password shows error", async ({ page }) => {
  await login(page, `${password}-wrong`);
  await expect(
    page.getByText("Email ou mot de passe incorrect."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("learner completes a module", async ({ page }) => {
  test.slow();
  await waitForXanoWindow(page);
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Mes formations" }),
  ).toBeVisible();
  await expect(courseCard(page).getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await expect(courseCard(page)).toContainText(/(^|\D)0 %/);

  await courseCard(page).click();
  await expect(page).toHaveURL(/\/courses\/automatiser-avec-make$/);
  const first = page
    .getByRole("button", { name: /^(Marquer comme terminé|Terminé)$/ })
    .first();
  await expect(first).toHaveText("Marquer comme terminé");
  await waitForXanoWindow(page);
  await first.click();
  await expect(first).toHaveText("Terminé");
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "20",
  );
  await expect(page.getByText("20 %")).toBeVisible();

  await page.goto("/");
  await expect(courseCard(page).getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "20",
  );
  await expect(courseCard(page)).toContainText("20 %");
});

test("not enrolled course is 404", async ({ page }) => {
  test.slow();
  await waitForXanoWindow(page);
  // Email en majuscules : le login doit le normaliser (lowercase) avant Xano.
  await login(page, password, email.toUpperCase());
  await expect(
    page.getByRole("heading", { name: "Mes formations" }),
  ).toBeVisible();
  const res = await page.goto("/courses/ia-generative-au-travail");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^(Marquer comme terminé|Terminé)$/ }),
  ).toHaveCount(0);
});

test("protected route redirects", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("expired session shows message", async ({ page, context }) => {
  // Token invalide : Xano renvoie le même 401 que pour un JWT expiré.
  await context.addCookies([
    {
      name: "ema_session",
      value: "expired-or-invalid-token",
      url: "http://localhost:3000",
    },
  ]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login\?expired=1$/);
  await expect(
    page.getByText("Votre session a expiré, reconnectez-vous."),
  ).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.some((c) => c.name === "ema_session")).toBe(false);
});
