// Small red message under a storefront form field
export default function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] text-error mt-1">{message}</p>;
}

// Adds a red border to an input that has an error
export const errCls = (message?: string) => (message ? " !border-error" : "");
