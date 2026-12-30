import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format, startOfWeek } from "date-fns";
async function confirmDeferredDelete(page, message, apiPath) {
  const toast = page
    .locator("[data-sonner-toast]")
    .filter({ hasText: message })
    .last();
  await expect(toast).toBeVisible();
  const sent = page.waitForResponse(
    (response) =>
      response.url().includes(apiPath) &&
      response.request().method() === "DELETE",
  );
  await toast.getByRole("button", { name: "Fermer la notification" }).click();
  const response = await sent;
  if (!response.ok())
    throw new Error(
      "Suppression refusée " + response.status() + " " + (await response.text()),
    );
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function openTab(page, name, mobile) {
  const link = page.getByRole("link", {
    name,
    ...(typeof name === "string" ? { exact: true } : {}),
  });
  if (mobile) await link.evaluate((node) => node.click());
  else await link.click();
}

const base = process.env.STUDIO_TEST_URL;
if (!base)
  throw new Error("Définir STUDIO_TEST_URL et préparer les fixtures QA.");
const { identities } = JSON.parse(
  readFileSync("/tmp/le-studio-auth-qa.json", "utf8"),
);
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
try {
  const anonymous = await browser.newContext();
  const login = await anonymous.newPage();
  await login.goto(base);
  await expect(
    login.getByRole("link", { name: "Continuer avec Discord" }),
  ).toBeVisible();
  assert.equal(await login.getByRole("navigation").count(), 0);
  await anonymous.close();
  const pending = await browser.newContext();
  await pending.addCookies([
    { name: "studio-session", value: identities.waiting.token, url: base },
  ]);
  const waiting = await pending.newPage();
  await waiting.goto(base);
  await expect(
    waiting.getByRole("heading", { name: "Votre accès est en attente." }),
  ).toBeVisible();
  assert.equal(await waiting.getByRole("navigation").count(), 0);
  await pending.close();
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 1000 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    await context.addCookies([
      { name: "studio-session", value: identities.admin.token, url: base },
    ]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(base);
    await expect(
      page.getByRole("heading", { name: "Vue d’ensemble", exact: true }),
    ).toBeVisible();
    await openTab(page, "Disponibilités", mobile);
    await expect(
      page.getByRole("heading", { name: "À chacun son rythme." }),
    ).toBeVisible();
    if (mobile) {
      await expect(
        page.getByRole("list", { name: "Disponibilités par membre" }),
      ).toBeVisible();
    } else {
      await expect(
        page.getByRole("grid", { name: "Disponibilités de l’équipe" }),
      ).toBeVisible();
    }
    await page.getByRole("tab", { name: "Plages horaires" }).click();
    await expect(page).toHaveURL(/vue=horaire/);
    await page
      .getByRole("button", { name: "Ajouter un créneau", exact: true })
      .click();
    const date = format(
      startOfWeek(new Date(), { weekStartsOn: 1 }),
      "yyyy-MM-dd",
    );
    await page.getByLabel("Date", { exact: true }).fill(date);
    await page.getByLabel("Début", { exact: true }).fill("09:00");
    await page
      .getByLabel("Fin (24:00 = minuit en fin de journée)")
      .fill("10:00");
    await page
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const block = page.locator('[data-testid^="time-window-"]').first();
    await expect(block).toBeVisible();
    if (!mobile) {
      const mover = block.getByRole("button", { name: /Déplacer/ });
      await expect(mover).toBeEnabled();
      const moveSaved = page.waitForResponse(
        (r) =>
          r.url().includes("/api/time-windows/") &&
          r.request().method() === "PATCH",
      );
      const box = await mover.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        box.x + box.width / 2,
        box.y + box.height / 2 + 48,
        { steps: 10 },
      );
      await page.mouse.up();
      await moveSaved;
      await expect(
        page.getByRole("button", { name: /Déplacer.*10:00/ }),
      ).toBeVisible();
      const resize = block.getByRole("button", { name: /Ajuster la fin/ });
      await expect(resize).toBeEnabled();
      const resizeSaved = page.waitForResponse(
        (r) =>
          r.url().includes("/api/time-windows/") &&
          r.request().method() === "PATCH",
      );
      const edge = await resize.boundingBox();
      await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        edge.x + edge.width / 2,
        edge.y + edge.height / 2 + 24,
        { steps: 8 },
      );
      await page.mouse.up();
      await resizeSaved;
      await expect(resize).toBeEnabled();
      await expect(block).toContainText("10:00–11:30");
      await page.reload();
      await openTab(page, "Disponibilités", mobile);
      await page.getByRole("tab", { name: "Plages horaires" }).click();
      await expect(
        page.locator('[data-testid^="time-window-"]').first(),
      ).toContainText("10:00–11:30");
    } else {
      await page.getByRole("button", { name: /Modifier le créneau/ }).first().click();
      await page.getByLabel("Début", { exact: true }).fill("11:00");
      await page
        .getByLabel("Fin (24:00 = minuit en fin de journée)")
        .fill("12:30");
      await page
        .getByRole("button", { name: "Enregistrer", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(block).toContainText("11:00–12:30");
    }
    await page.screenshot({
      path: mobile
        ? "/tmp/studio-planning-mobile.png"
        : "/tmp/studio-planning-desktop.png",
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Supprimer le créneau", exact: true })
      .first()
      .click();
    await confirmDeferredDelete(page, "Plage supprimée.", "/api/time-windows/");
    await page.getByRole("tab", { name: "Équipe", exact: true }).click();
    const soir = page.getByRole("button", { name: /^Soir,/ }).first();
    await soir.click();
    await expect(soir).toContainText("Dispo");
    const planningOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    );
    assert.equal(planningOverflow, false, "Les disponibilités débordent");
    await page.getByRole("tab", { name: "Plages horaires" }).click();
    await expect(page.getByTestId("time-calendar")).toBeVisible();
    while (
      await page
        .getByRole("button", { name: "Supprimer le créneau", exact: true })
        .count()
    ) {
      await page
        .getByRole("button", { name: "Supprimer le créneau", exact: true })
        .first()
        .click();
      await confirmDeferredDelete(page, "Plage supprimée.", "/api/time-windows/");
    }
    await openTab(page, /^Émissions/, mobile);
    await expect(
      page.getByRole("heading", { name: /Émission QA/ }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Ajouter une tâche", exact: true })
      .click();
    await page.getByLabel("Intitulé").fill("Préparer le micro QA");
    await page
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByText("Préparer le micro QA", { exact: true }),
    ).toBeVisible();
    if (mobile) {
      await page
        .getByRole("button", { name: "Actions pour Préparer le micro QA" })
        .click();
      await page
        .getByRole("menuitem", { name: "Supprimer Préparer le micro QA" })
        .click();
    } else {
      await page
        .getByRole("button", { name: "Supprimer Préparer le micro QA" })
        .click();
    }
    await confirmDeferredDelete(page, "Tâche supprimée.", "/api/tasks/");
    await openTab(page, /^Équipe/, mobile);
    await expect(page.getByRole("tab", { name: "Membres" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Demandes d’accès" }),
    ).toHaveCount(0);
    await page.getByRole("tab", { name: /^Accès/ }).click();
    await expect(page).toHaveURL(/section=acces/);
    await expect(
      page.getByRole("heading", { name: "Demandes d’accès" }),
    ).toBeVisible();
    await expect(
      page.getByText(identities.waiting.name, { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText(identities.waiting.discordId)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Historique des connexions" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Refuser" })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: /Refuser l’accès/ }),
    ).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Annuler", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await openTab(page, /^Rappels/, mobile);
    await page
      .getByRole("button", { name: "Générer le message", exact: true })
      .click();
    await expect(page.getByLabel("Aperçu modifiable")).toHaveValue(
      /\[Rappels Chronos By LMT Media/,
    );
    await page.getByLabel("Aperçu modifiable").fill("Texte modifié à la main");
    const generate = page.getByRole("button", {
      name: "Générer le message",
      exact: true,
    });
    await generate.evaluate((node) =>
      node.scrollIntoView({ block: "center", inline: "nearest" }),
    );
    // Un toast d’une étape précédente peut recouvrir le bouton sur mobile.
    await generate.click({ force: true });
    await expect(
      page.getByRole("heading", { name: "Remplacer le brouillon ?" }),
    ).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Annuler", exact: true })
      .click();
    await expect(page.getByLabel("Aperçu modifiable")).toHaveValue(
      "Texte modifié à la main",
    );
    await openTab(page, /^Publications/, mobile);
    const createPublication = page.getByRole("button", {
      name: "Nouvelle publication",
      exact: true,
    });
    await createPublication.evaluate((node) =>
      node.scrollIntoView({ block: "center", inline: "nearest" }),
    );
    await createPublication.click({ force: true });
    await page.getByLabel("Titre interne").fill("Brouillon non enregistré");
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("heading", { name: "Abandonner les modifications ?" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Continuer la saisie", exact: true })
      .click();
    await expect(page.getByLabel("Titre interne")).toHaveValue(
      "Brouillon non enregistré",
    );
    const cancel = page
      .getByRole("dialog")
      .getByRole("button", { name: "Annuler", exact: true });
    await cancel.evaluate((node) =>
      node.scrollIntoView({ block: "center", inline: "nearest" }),
    );
    await cancel.click({ force: true });
    await page.getByRole("button", { name: "Abandonner", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    assert.equal(overflow, false, "La page déborde horizontalement");
    assert.deepEqual(errors, []);
    console.log(
      (mobile ? "Mobile" : "Ordinateur") +
        " : accès authentifié, planning horaire, modification persistante, formulaires shadcn, demandes d’accès et rappels OK ; aucune erreur console.",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
