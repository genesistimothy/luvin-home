// Underline-style fields: no box, a hairline that turns gold when focused (the focus stays clearly visible).
export const fieldInputClass =
  "w-full rounded-none border-0 border-b border-oat bg-transparent px-0 py-2.5 text-base font-light text-cocoa placeholder:text-umber/55 transition-colors focus:border-clay-strong focus:outline-none focus-visible:outline-none focus:shadow-[0_1px_0_0_#7A5B34]";

/**
 * @param {{label: string, htmlFor?: string, error?: string, hint?: string, children: any}} props
 */
export default function FormField({ label, htmlFor, error, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-[0.7rem] font-normal uppercase tracking-[0.2em] text-umber">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-red-700">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-umber/80">{hint}</p>
      )}
    </div>
  );
}
