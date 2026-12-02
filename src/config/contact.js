// Replace this value here if Luvin Home's official WhatsApp number changes.
export const WHATSAPP_NUMBER = "6282298887298";

const DEFAULT_WHATSAPP_MESSAGE =
  "Hello Luvin Home, I would like to know more about your collection.";

export function createWhatsAppLink(message = DEFAULT_WHATSAPP_MESSAGE, number = WHATSAPP_NUMBER) {
  const safeNumber = /^\d{8,18}$/.test(String(number)) ? String(number) : WHATSAPP_NUMBER;
  return `https://wa.me/${safeNumber}?text=${encodeURIComponent(message)}`;
}

export const INSTAGRAM_LINK = "https://www.instagram.com/luvinhome.id";

/** "6282298887298" -> "+62 822-9888-7298" (Indonesian mobile numbers); anything else -> "+<digits>". */
export function formatWhatsAppDisplay(number = WHATSAPP_NUMBER) {
  const digits = String(number ?? "").replace(/\D/g, "");
  const national = digits.startsWith("62") ? digits.slice(2) : "";
  if (national.length >= 10 && national.length <= 12) {
    return `+62 ${national.slice(0, 3)}-${national.slice(3, 7)}-${national.slice(7)}`;
  }
  return digits ? `+${digits}` : "";
}

/** "08.00 - 17.00" -> "08.00 – 17.00". */
export function formatHours(hours) {
  return String(hours ?? "").replace(/\s*-\s*/g, " – ").trim();
}

/** "Indonesia" -> "Across Indonesia"; any other value is shown as written. */
export function formatDeliveryArea(area) {
  const value = String(area ?? "").trim();
  return /^indonesia$/i.test(value) ? "Across Indonesia" : value;
}
