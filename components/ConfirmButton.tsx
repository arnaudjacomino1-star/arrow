"use client";

/** Bouton de formulaire qui demande une confirmation avant d'envoyer. */
export function ConfirmButton({
  message,
  className = "btn-danger",
  children,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
