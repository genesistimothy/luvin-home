import test from "node:test";
import assert from "node:assert/strict";
import { uniqueImages } from "../src/lib/cmsImage.js";
import { imageIndexForVariant, variantForImage } from "../src/lib/erpVariants.js";

const product = {
  erp: {
    variants: [
      { sku: "A-GRY", colour: "Stone Grey", available: true },
      { sku: "A-OLV", colour: "Olive Moss", available: true },
    ],
  },
};

test("a photo marked with a colour belongs to that variant (case-insensitive, exact label)", () => {
  assert.equal(variantForImage(product, { url: "x", colour: "olive moss" })?.sku, "A-OLV");
  assert.equal(variantForImage(product, { url: "x", colour: " Stone Grey " })?.sku, "A-GRY");
});

test("nothing is guessed: no mark, a different label or alt text alone gives no colour", () => {
  assert.equal(variantForImage(product, { url: "x" }), null);
  assert.equal(variantForImage(product, { url: "x", colour: "Olive" }), null);
  assert.equal(variantForImage(product, { url: "olive.webp", altText: "Olive Moss Sofa" }), null);
  assert.equal(variantForImage({ erp: { variants: [] } }, { colour: "Stone Grey" }), null);
});

test("a colour chip finds the first photo marked with it, or none", () => {
  const images = [{ url: "a" }, { url: "b", colour: "Olive Moss" }, { url: "c", colour: "olive moss" }];
  assert.equal(imageIndexForVariant(product, images, product.erp.variants[1]), 1);
  assert.equal(imageIndexForVariant(product, images, product.erp.variants[0]), -1);
  assert.equal(imageIndexForVariant(product, images, { colour: "" }), -1);
});

test("the same photo at two widths is shown once (compared by stored file)", () => {
  const images = [
    { url: "main-900.webp", sourceUrl: "main.webp" },
    { url: "main-1400.webp", sourceUrl: "main.webp" },
    { url: "other-1400.webp", sourceUrl: "other.webp" },
  ];
  assert.deepEqual(uniqueImages(images).map((image) => image.url), ["main-900.webp", "other-1400.webp"]);
  assert.equal(uniqueImages([{ url: "a" }, { url: "a" }, { url: "b" }]).length, 2);
});
