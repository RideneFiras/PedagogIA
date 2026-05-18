import { Monitor } from "lucide-react";

/**
 * Mobile gate for the admin panel — Phase 2.C.
 *
 * Owner decision: the admin panel is desktop-only. Below the `lg` breakpoint
 * (1024 px) we render a centered explainer instead of the actual content,
 * because the users table + detail view assume a much wider canvas than the
 * 390 px target the rest of the app is calibrated for.
 *
 * Implementation: a `lg:hidden` block (mobile message) and a `hidden lg:block`
 * wrapper around children (desktop content). Both layers render server-side
 * — no client JS needed for the gate itself.
 */
export function AdminMobileGate({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Mobile message — only visible below lg. */}
      <div className="lg:hidden min-h-[calc(100vh-9rem)] flex items-center justify-center px-4 py-12">
        <div className="card max-w-md w-full text-center px-6 py-10">
          <div className="mx-auto mb-5 w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <Monitor className="w-7 h-7 text-primary" strokeWidth={1.8} />
          </div>
          <h1 className="text-h2 mb-3">Administration</h1>
          <p className="text-body text-text">
            Cette section est optimisée pour grand écran. Ouvre Pedagog&apos;IA
            depuis un ordinateur.
          </p>
        </div>
      </div>

      {/* Desktop content — only visible from lg up. */}
      <div className="hidden lg:block">{children}</div>
    </>
  );
}
