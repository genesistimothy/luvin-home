/**
 * WhatsApp message for "Ask on WhatsApp". The website shows no prices, so this is how a visitor
 * asks for one. The product's own message (set in /admin) wins over the default sentence. A chosen colour is appended on the detail page.
 * @param {{name?: string, whatsAppMessage?: string}} product
 * @param {string} [colour]
 */
export function askMessage(product, colour = "") {
  const name = String(product?.name ?? "").trim() || "product";
  const own = String(product?.whatsAppMessage ?? "").trim();
  const base = own ? own : `Hello Luvin Home, I would like to ask about the ${name}.`;
  const chosen = String(colour ?? "").trim();
  return chosen ? `${base} I'm interested in the ${chosen} colour.` : base;
}
