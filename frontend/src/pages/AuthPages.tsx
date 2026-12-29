import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useLocation } from "react-router";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { ErrorMessage, SlowServerHint } from "@/components/ui/feedback";
import { PasswordField, TextField } from "@/components/ui/fields";
import { useAuth } from "@/context/auth";
import { useAction } from "@/hooks/useAction";
import { usePageTitle } from "@/hooks/usePageTitle";
import { deviceTimezone } from "@/lib/format";
import { authService } from "@/services/auth";

type Errors = Partial<Record<"name" | "email" | "password", string>>;

const checkEmail = (email: string) =>
  /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Enter an email address like name@example.com.";

function hasErrors(errors: Errors) {
  return Object.values(errors).some(Boolean);
}

function AuthLayout({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  usePageTitle(title);
  return (
    <main className="flex min-h-dvh flex-col items-center bg-linear-to-b from-brand-soft to-canvas to-50% px-4 py-10 sm:justify-center">
      <Link to="/" className="mb-8 rounded-lg" aria-label="TaskMind AI home">
        <Logo />
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h1 className="mb-6 text-2xl">{title}</h1>
        {children}
      </div>
      <p className="mt-6 text-muted">{footer}</p>
    </main>
  );
}

const linkClass = "rounded font-semibold text-brand underline underline-offset-4";

export function LoginPage() {
  const { state, startSession } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const { running, error, run } = useAction();
  const notice = state.status === "logged_out" ? state.notice : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {
      email: checkEmail(email),
      password: password ? undefined : "Enter your password.",
    };
    setErrors(found);
    if (hasErrors(found)) return;
    // Being logged in makes RequireGuest move on to the app.
    void run(async () => startSession(await authService.login({ email: email.trim(), password })));
  };

  return (
    <AuthLayout
      title="Log in"
      footer={
        <>
          New here?{" "}
          <Link to="/register" state={location.state} className={linkClass}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {notice && !error && (
          <p role="status" className="rounded-lg bg-attention-soft px-4 py-3 text-sm text-attention">
            {notice}
          </p>
        )}
        {error && <ErrorMessage message={error.message} />}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email ?? error?.fields.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          error={errors.password ?? error?.fields.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" loading={running} className="w-full">
          {running ? "Logging in" : "Log in"}
        </Button>
        {running && <SlowServerHint className="text-center" />}
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { startSession } = useAuth();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const { running, error, run } = useAction();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {
      name: name.trim() ? undefined : "Enter your name.",
      email: checkEmail(email),
      password: password.length >= 8 ? undefined : "Use at least 8 characters.",
    };
    setErrors(found);
    if (hasErrors(found)) return;
    void run(async () =>
      startSession(
        await authService.register({
          name: name.trim(),
          email: email.trim(),
          password,
          timezone: deviceTimezone(),
        }),
      ),
    );
  };

  return (
    <AuthLayout
      title="Create your account"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" state={location.state} className={linkClass}>
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {error && <ErrorMessage message={error.message} />}
        <TextField
          label="Name"
          autoComplete="name"
          maxLength={100}
          value={name}
          error={errors.name ?? error?.fields.name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email ?? error?.fields.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          maxLength={128}
          hint="At least 8 characters."
          value={password}
          error={errors.password ?? error?.fields.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" loading={running} className="w-full">
          {running ? "Creating account" : "Create account"}
        </Button>
        {running && <SlowServerHint className="text-center" />}
      </form>
    </AuthLayout>
  );
}
