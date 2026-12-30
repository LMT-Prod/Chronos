import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createConductorPdf } from "../src/lib/conductor-pdf";
import type { Episode } from "../src/lib/types";

const episode = {
  title: "Émission spéciale",
  number: 12,
  date: "2026-11-02",
  time: "18:30",
  description: "Présentation de l’émission",
  fcValidated: true,
  fcValidatedBy: "Émilie",
  sequences: [
    {
      id: "b",
      order: 1,
      title: "Débat",
      duration: 20,
      notes: "Une note longue à conserver.\n".repeat(150),
    },
    {
      id: "a",
      order: 0,
      title: "Introduction",
      duration: 0,
      notes: "Bienvenue",
    },
  ],
} as Episode;

test("exports a real paginated PDF with the logo and ordered sequences", async () => {
  const logo = `data:image/png;base64,${(await readFile("public/branding/lmt-logo.png")).toString("base64")}`;
  const pdf = await createConductorPdf(episode, logo);
  const output = pdf.output();
  assert.ok(output.startsWith("%PDF-"));
  assert.ok(pdf.getNumberOfPages() > 1);
  assert.ok(output.includes("/Subtype /Image"));
  assert.ok(output.includes("(Introduction)"));
  assert.ok(output.includes("(Débat)"));
  assert.ok(output.indexOf("(Introduction)") < output.indexOf("(Débat)"));
  assert.ok(output.includes("0 min"));
});

test("refuses export before validation", async () => {
  await assert.rejects(
    createConductorPdf({ ...episode, fcValidated: false }, ""),
    /validé/,
  );
});
