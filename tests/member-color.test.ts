import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MEMBER_PALETTE,
  contrastOnDark,
  memberTint,
  paletteSwatch,
} from "../src/lib/member-color";

test("La palette tient sur 8 à 12 teintes lisibles sur le fond sombre", () => {
  assert.ok(MEMBER_PALETTE.length >= 8);
  assert.ok(MEMBER_PALETTE.length <= 12);
  const hexes = MEMBER_PALETTE.map((swatch) => swatch.hex);
  assert.equal(new Set(hexes).size, hexes.length);
  for (const swatch of MEMBER_PALETTE) {
    assert.match(swatch.hex, /^#[\da-f]{6}$/);
    assert.ok(swatch.label.length > 1);
    const ratio = contrastOnDark(swatch.hex);
    assert.ok(
      ratio >= 4.5,
      swatch.label + " " + swatch.hex + " : " + ratio.toFixed(2),
    );
  }
});

test("La teinte accepte une couleur hors palette et refuse une valeur invalide", () => {
  assert.equal(paletteSwatch("#f43f5e")?.label, "Rose");
  assert.equal(paletteSwatch("#123456"), undefined);
  assert.deepEqual(memberTint("#f43f5e"), {
    background: "rgba(244, 63, 94, 0.145)",
    color: "#f43f5e",
  });
  assert.deepEqual(memberTint("#AABBCC"), {
    background: "rgba(170, 187, 204, 0.145)",
    color: "#aabbcc",
  });
  assert.deepEqual(memberTint("#f43f5e25"), {
    background: "transparent",
    color: "inherit",
  });
  assert.deepEqual(memberTint("rouge"), {
    background: "transparent",
    color: "inherit",
  });
});
