import { type FormEvent, type ReactNode, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogBody, DialogFooter } from "@/components/ui/Dialog";
import { ErrorMessage } from "@/components/ui/feedback";
import { PasswordField, SelectField, TextField } from "@/components/ui/fields";
import { useAuth, useUser } from "@/context/auth";
import { useToast } from "@/context/toast";
import { useAction } from "@/hooks/useAction";
import { toApiError } from "@/lib/api";
import { deviceTimezone, formatDate } from "@/lib/format";
import type { Theme } from "@/lib/types";
import { authService } from "@/services/auth";

export default function SettingsPage() {
  const user = useUser();
  const { logOut, setUser } = useAuth();
  const showToast = useToast();
  const [deleting, setDeleting] = useState(false);

  // The theme changes at once; saving it only matters for other devices.
  const saveTheme = (theme: Theme) =>
    authService
      .updateProfile({ theme })
      .then(setUser)
      .catch((error: unknown) => showToast(toApiError(error).message, "error"));

  return (
    <>
      <PageHeader title="Settings" />
      <div className="divide-y divide-line rounded-xl border border-line bg-surface">
        <Section title="Profile" text={`Member since ${formatDate(user.created_at)}`}>
          <ProfileForm />
        </Section>
        <Section title="Theme" text="System follows your device. Your choice applies wherever you log in.">
          <ThemeSwitch onSelect={saveTheme} />
        </Section>
        <Section title="Password" text="Changing it logs you out on every other device.">
          <PasswordForm />
        </Section>
        <Section title="Log out" text="Log out on this device.">
          <Button variant="secondary" onClick={logOut}>
            Log out
          </Button>
        </Section>
        <Section title="Delete account" text="Permanently deletes your account, tasks and notes.">
          <Button variant="danger" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </Section>
      </div>
      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
    </>
  );
}

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 p-5 md:grid-cols-[1fr_2fr] md:gap-10 md:p-7">
      <div>
        <h2 className="text-lg">{title}</h2>
        <p className="mt-1 text-sm text-pretty text-muted">{text}</p>
      </div>
      <div className="max-w-md">{children}</div>
    </section>
  );
}

function ProfileForm() {
  const user = useUser();
  const { setUser } = useAuth();
  const showToast = useToast();
  const { running, error, run } = useAction();
  const [name, setName] = useState(user.name);
  const [timezone, setTimezone] = useState(user.timezone);
  const device = deviceTimezone();
  // The browser's list may use a different spelling, such as Asia/Calcutta or Asia/Kolkata.
  const [zones] = useState(() =>
    [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", device, user.timezone])].sort(),
  );
  const changed = name.trim() !== user.name || timezone !== user.timezone;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    const saved = await run(async () =>
      setUser(await authService.updateProfile({ name: name.trim(), timezone })),
    );
    if (saved) showToast("Profile saved");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <TextField
        label="Name"
        autoComplete="name"
        maxLength={100}
        value={name}
        error={name.trim() === "" ? "Enter your name." : error?.fields.name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextField label="Email" value={user.email} disabled hint="Your email can't be changed." />
      <SelectField
        label="Time zone"
        value={timezone}
        error={error?.fields.timezone}
        hint={
          timezone === device
            ? "Decides when a day starts in your statistics."
            : `This device is set to ${device}.`
        }
        onChange={(event) => setTimezone(event.target.value)}
      >
        {zones.map((zone) => (
          <option key={zone} value={zone}>
            {zone.replaceAll("_", " ")}
          </option>
        ))}
      </SelectField>
      {error && <ErrorMessage message={error.message} />}
      <Button type="submit" loading={running} disabled={!changed || name.trim() === ""}>
        Save profile
      </Button>
    </form>
  );
}

function PasswordForm() {
  const { startSession } = useAuth();
  const showToast = useToast();
  const { running, error, run } = useAction();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const tooShort = next.length > 0 && next.length < 8;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!current || next.length < 8) return;
    const changed = await run(async () =>
      // The old token stops working, so carry on with the new one from the reply.
      startSession(
        await authService.changePassword({ current_password: current, new_password: next }),
      ),
    );
    if (!changed) return;
    setCurrent("");
    setNext("");
    showToast("Password changed");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        maxLength={128}
        value={current}
        error={error?.code === "wrong_password" ? error.message : undefined}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        maxLength={128}
        value={next}
        error={tooShort ? "Use at least 8 characters." : error?.fields.new_password}
        hint="At least 8 characters."
        onChange={(event) => setNext(event.target.value)}
      />
      {error && error.code !== "wrong_password" && <ErrorMessage message={error.message} />}
      <Button type="submit" loading={running} disabled={!current || next.length < 8}>
        Change password
      </Button>
    </form>
  );
}

function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const { logOut } = useAuth();
  const showToast = useToast();
  const { running, error, run } = useAction();
  const [password, setPassword] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => authService.deleteAccount(password))) {
      logOut();
      showToast("Account deleted");
    }
  };

  return (
    <Dialog title="Delete your account?" onClose={onClose} size="sm">
      <form onSubmit={submit} noValidate>
        <DialogBody>
          <p className="mb-5">
            This deletes your account, tasks, notes and AI history. It can't be undone.
          </p>
          <PasswordField
            label="Enter your password to confirm"
            autoComplete="current-password"
            maxLength={128}
            value={password}
            error={error?.message}
            onChange={(event) => setPassword(event.target.value)}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose} disabled={running}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={running} disabled={!password}>
            Delete account
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
