import { useEffect } from "react";
import { ExampleTask } from "@/components/ExampleTask";
import { Logo } from "@/components/Logo";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { ButtonLink } from "@/components/ui/Button";
import { useAuth } from "@/context/auth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { authService } from "@/services/auth";

const STEPS = [
  {
    title: "Write the task down",
    text: "A title is enough. Add a deadline, effort or importance if you know them.",
  },
  {
    title: "Ask for a suggestion",
    text: "Get a category, a priority and a next step, each with the reason behind it.",
  },
  {
    title: "Accept it or change it",
    text: "No category or priority changes until you accept it. You always have the last word.",
  },
];

const FEATURES = [
  {
    title: "Reasons, not just labels",
    text: "Each priority names the facts behind it. If the deadline or effort is missing, it tells you instead of guessing.",
  },
  {
    title: "An assistant that knows your list",
    text: "Ask what to do today or what is overdue. Answers come from your own tasks and nobody else's.",
  },
  {
    title: "Long notes made short",
    text: "Turn meeting notes into a summary, an objective and a list of action items.",
  },
  {
    title: "A clear view of your week",
    text: "See what you added and finished over the last seven days, and what is overdue now.",
  },
];

export function LandingPage() {
  usePageTitle();
  const { state } = useAuth();
  const loggedIn = state.status === "logged_in";
  useEffect(() => {
    void authService.wakeServer();
  }, []);

  return (
    <div className="min-h-dvh bg-linear-to-b from-brand-soft via-canvas via-45% to-canvas">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <ThemeSwitch />
          </div>
          {loggedIn ? (
            <ButtonLink to="/app" size="sm">
              Open dashboard
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Log in
              </ButtonLink>
              <ButtonLink to="/register" size="sm">
                Sign up
              </ButtonLink>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
          <h1 className="max-w-3xl text-4xl leading-[1.05] sm:text-6xl">
            Write it down messy. Know what to do next.
          </h1>
          <div className="mt-6 mb-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
            <p className="max-w-xl text-lg text-pretty text-muted">
              TaskMind keeps your tasks and notes in one place, then uses AI to sort them, explain
              what matters and suggest a first step.
            </p>
            <ButtonLink to={loggedIn ? "/app" : "/register"}>
              {loggedIn ? "Open dashboard" : "Create a free account"}
            </ButtonLink>
          </div>
          <ExampleTask />
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-3xl">How it works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {STEPS.map(({ title, text }, index) => (
                <li key={title} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand font-display font-bold text-on-brand"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-lg">{title}</h3>
                    <p className="mt-1 text-pretty text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="text-3xl">What you get</h2>
          <dl className="divide-y divide-line border-y border-line">
            {FEATURES.map(({ title, text }) => (
              <div key={title} className="grid gap-1 py-5 sm:grid-cols-[2fr_3fr] sm:gap-8">
                <dt className="font-display text-lg font-semibold">{title}</dt>
                <dd className="text-pretty text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted sm:px-6">
          <p>TaskMind AI sends task and note text to Google Gemini only when you use an AI feature.</p>
          <div className="sm:hidden">
            <ThemeSwitch />
          </div>
        </div>
      </footer>
    </div>
  );
}
