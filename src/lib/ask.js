import { mentionsRetiredProductName } from "../data/retiredCopy.js";

/**
 * WhatsApp message for "Ask on WhatsApp". The website shows no prices, so this is how a visitor
 * asks for one. The product's own message (set in /admin) wins over the default sentence, unless it still
 * names the product by a retired name (Sierra Woven, Aurelia, Arden): then the default sentence with the
 * current name is used. A chosen colour is appended on the detail page.
 * @param {{name?: string, whatsAppMessage?: string}} product
 * @param {string} [colour]
 */
export function askMessage(product, colour = "") {
  const name = String(product?.name ?? "").trim() || "product";
  const own = String(product?.whatsAppMessage ?? "").trim();
  const base = own && !mentionsRetiredProductName(own) ? own : `Hello Luvin Home, I would like to ask about the ${name}.`;
  const chosen = String(colour ?? "").trim();
  return chosen ? `${base} I'm interested in the ${chosen} colour.` : base;
}
