import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, XCircle } from "lucide-react";
import FormField, { fieldInputClass } from "./FormField";
import TurnstileWidget from "./TurnstileWidget";
import { isValidEmail, isValidPhone } from "../../lib/validate";
import { parseJsonSafe } from "../../lib/api";
import { applyPrefill, findSegment, segmentContactMessage } from "../../data/homeCopy";

const initialForm = { name: "", email: "", phone: "", message: "" };

/**
 * The inquiry form. "Your space" chips set the segment: the first chosen chip (or the one from
 * /contact?segment=...) pre-selects the chip and pre-fills the message, without overwriting what the
 * visitor has typed.
 * @param {{segments: Array<{key: string, title: string, tagline: string}>, initialSegment?: string}} props
 */
export default function ContactForm({ segments, initialSegment = "" }) {
  const startSegment = findSegment(initialSegment, segments);
  const [segmentKey, setSegmentKey] = useState(startSegment?.key || "");
  const lastPrefill = useRef(startSegment ? segmentContactMessage(startSegment) : "");
  const [form, setForm] = useState({ ...initialForm, message: lastPrefill.current });
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [status, setStatus] = useState("idle");
  const [serverError, setServerError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);

  const updateField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const chooseSegment = (key) => {
    const segment = findSegment(key, segments);
    setSegmentKey(segment?.key || "");
    const nextPrefill = segment ? segmentContactMessage(segment) : "";
    setForm((current) => ({ ...current, message: applyPrefill(current.message, lastPrefill.current, nextPrefill) }));
    lastPrefill.current = nextPrefill;
  };

  // Arriving at /contact?segment=... while the page is already open (same route) selects that chip too.
  const handledInitial = useRef(startSegment?.key || "");
  useEffect(() => {
    const wanted = findSegment(initialSegment, segments)?.key || "";
    if (wanted && wanted !== handledInitial.current) {
      handledInitial.current = wanted;
      chooseSegment(wanted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSegment]);

  const validate = () => {
    const nextErrors = /** @type {Record<string, string>} */ ({});
    if (!form.name.trim()) nextErrors.name = "Name is required.";
    if (!isValidEmail(form.email)) nextErrors.email = "Enter a valid email address.";
    if (form.phone.trim() && !isValidPhone(form.phone)) nextErrors.phone = "Enter a valid phone number.";
    if (!form.message.trim()) nextErrors.message = "Message is required.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError("");
    if (!validate()) return;

    setStatus("submitting");
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "contact",
          name: form.name,
          contact: form.email,
          phone: form.phone.trim(),
          message: form.message,
          company,
          turnstileToken,
        }),
      });
      const data = await parseJsonSafe(response);
      if (!response.ok) throw new Error(data.error || "Failed to send your message.");

      setStatus("success");
      setForm(initialForm);
      setSegmentKey("");
      lastPrefill.current = "";
      setTurnstileToken("");
      setTurnstileKey((key) => key + 1);
    } catch (error) {
      setStatus("error");
      setTurnstileToken("");
      setTurnstileKey((key) => key + 1);
      setServerError(error.message || "Failed to send your message. Please try again.");
    }
  };

  const card = "scroll-mt-28 rounded-[24px] border border-hair bg-form-card p-7 shadow-[0_24px_60px_rgba(43,31,24,0.07)] sm:p-9";

  if (status === "success") {
    return (
      <div id="inquiry-form" className={`${card} text-center`}>
        <CheckCircle2 className="mx-auto text-clay-strong" size={40} />
        <h2 className="mt-4 font-display text-3xl font-medium text-cocoa">Message sent</h2>
        <p className="mt-2 text-umber">Thank you for reaching out. The Luvin Home team will get back to you soon.</p>
      </div>
    );
  }

  return (
    <form id="inquiry-form" onSubmit={handleSubmit} className={`${card} relative`} noValidate>
      <h2 className="font-display text-[1.85rem] font-medium leading-tight text-cocoa">Send an inquiry</h2>
      <p className="mt-1 text-[0.95rem] text-umber">We&apos;ll reply by WhatsApp or email.</p>

      <input
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        className="absolute h-0 w-0 opacity-0"
        aria-hidden="true"
        value={company}
        onChange={(event) => setCompany(event.target.value)}
      />

      <fieldset className="mt-6">
        <legend className="text-[0.7rem] font-normal uppercase tracking-[0.2em] text-umber">Your space</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Your space">
          {segments.map((segment) => {
            const selected = segment.key === segmentKey;
            return (
              <button
                key={segment.key}
                type="button"
                aria-pressed={selected}
                onClick={() => chooseSegment(selected ? "" : segment.key)}
                className={`rounded-full border px-5 py-2 text-[0.72rem] font-medium uppercase tracking-[0.14em] transition-colors ${
                  selected ? "border-cocoa bg-cocoa text-cream" : "border-oat bg-transparent text-cocoa hover:border-clay-strong hover:text-clay-strong"
                }`}
              >
                {segment.title}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 space-y-5">
        <FormField label="Name" htmlFor="contact-name" error={errors.name}>
          <input id="contact-name" type="text" value={form.name} onChange={updateField("name")} className={fieldInputClass} placeholder="Full name" />
        </FormField>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Email" htmlFor="contact-email" error={errors.email}>
            <input id="contact-email" type="email" value={form.email} onChange={updateField("email")} className={fieldInputClass} placeholder="name@email.com" />
          </FormField>
          <FormField label="WhatsApp (optional)" htmlFor="contact-phone" error={errors.phone}>
            <input id="contact-phone" type="tel" value={form.phone} onChange={updateField("phone")} className={fieldInputClass} placeholder="08xxxxxxxxxx" />
          </FormField>
        </div>

        <FormField label="Message" htmlFor="contact-message" error={errors.message}>
          <textarea id="contact-message" rows={3} value={form.message} onChange={updateField("message")} className={`${fieldInputClass} resize-none`} placeholder="Tell us about your space..." />
        </FormField>
      </div>

      {status === "error" && (
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-red-700">
          <XCircle size={16} /> {serverError}
        </p>
      )}

      <div className="mt-5">
        <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />
      </div>

      <button type="submit" disabled={status === "submitting"} aria-busy={status === "submitting"} className="btn-primary mt-6 w-full py-4 disabled:cursor-not-allowed disabled:opacity-60">
        {status === "submitting" ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" size={16} aria-hidden="true" /> Sending...
          </>
        ) : (
          "Send inquiry"
        )}
      </button>
    </form>
  );
}
