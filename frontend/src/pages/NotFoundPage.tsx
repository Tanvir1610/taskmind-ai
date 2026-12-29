import { ButtonLink } from "@/components/ui/Button";
import { usePageTitle } from "@/hooks/usePageTitle";

export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
      <h1 className="text-3xl">This page doesn't exist</h1>
      <p className="text-muted">The link may be wrong or out of date.</p>
      <ButtonLink to="/">Go to the home page</ButtonLink>
    </main>
  );
}
