"use client";

import { useMemo, useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetSMTPSettingsQuery,
  useSaveSMTPSettingsMutation,
  useTestSMTPSettingsMutation,
  type SMTPConfig,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Switch,
} from "@/components/ui/primitives";

const DEFAULT_SMTP: SMTPConfig = {
  enabled: false,
  host: "",
  port: 587,
  username: "",
  password: "",
  from_name: "New Gateway",
  from_email: "",
  encryption: "tls",
};

export default function SMTPSettingsPage() {
  const dispatch = useAppDispatch();
  const { data: smtpData } = useGetSMTPSettingsQuery();
  const [saveSmtpMut, { isLoading: savingSmtp }] = useSaveSMTPSettingsMutation();
  const [testSmtpMut, { isLoading: testingSmtp }] = useTestSMTPSettingsMutation();

  const [smtpOverride, setSmtpOverride] = useState<SMTPConfig | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [testEmail, setTestEmail] = useState("");

  const smtp = useMemo(
    () => smtpOverride ?? smtpData?.smtp ?? DEFAULT_SMTP,
    [smtpOverride, smtpData]
  );

  const updateSmtp = (patch: Partial<SMTPConfig>) => {
    setSmtpOverride((prev) => ({ ...(prev ?? smtp), ...patch }));
  };

  const saveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveSmtpMut({
        ...smtp,
        port: Number(smtp.port) || 587,
      }).unwrap();
      setSmtpOverride(null);
      dispatch(
        pushToast({
          tone: "success",
          title: "SMTP settings saved",
          body: smtp.enabled
            ? `${smtp.host}:${smtp.port} (${smtp.encryption.toUpperCase()})`
            : "SMTP delivery disabled",
        })
      );
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "Failed to save SMTP settings";
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: msg }));
    }
  };

  const sendTestSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    try {
      await testSmtpMut({ to_email: testEmail.trim() }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Test email sent",
          body: `Delivered to ${testEmail.trim()}`,
        })
      );
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "SMTP test failed";
      dispatch(pushToast({ tone: "danger", title: "SMTP test failed", body: msg }));
    }
  };

  return (
    <>
      <PageHeader
        title="SMTP Configuration"
        description="Configure outbound email delivery for Forgot Password reset codes and Account Creation emails."
        icon={<Icon.Mail width={20} height={20} />}
      />

      <div className="max-w-3xl space-y-5">
        <Card>
          <CardHeader
            title="SMTP Server"
            subtitle="Used for Forgot Password reset codes and Account Creation welcome emails"
            action={
              <div className="flex items-center gap-2.5">
                <Badge
                  className={
                    smtp.enabled
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                      : "bg-slate-100 text-slate-600 ring-slate-600/15"
                  }
                >
                  {smtp.enabled ? "Enabled" : "Disabled"}
                </Badge>
                <Switch
                  checked={smtp.enabled}
                  onChange={() => updateSmtp({ enabled: !smtp.enabled })}
                  label="Enable SMTP email delivery"
                />
              </div>
            }
          />
          <form onSubmit={saveSmtp} className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="SMTP Host" required={smtp.enabled}>
                <Input
                  value={smtp.host}
                  onChange={(e) => updateSmtp({ host: e.target.value })}
                  placeholder="smtp.gmail.com"
                  className="font-mono"
                />
              </Field>
              <Field label="Port" required={smtp.enabled}>
                <Input
                  type="number"
                  min={1}
                  max={65535}
                  value={smtp.port}
                  onChange={(e) => updateSmtp({ port: Number(e.target.value) || 587 })}
                  placeholder="587"
                  className="font-mono"
                />
              </Field>
              <Field label="Encryption">
                <Select
                  value={smtp.encryption}
                  onChange={(e) =>
                    updateSmtp({ encryption: e.target.value as SMTPConfig["encryption"] })
                  }
                >
                  <option value="tls">TLS / STARTTLS (587)</option>
                  <option value="ssl">SSL / Implicit TLS (465)</option>
                  <option value="none">None (25)</option>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="SMTP Username">
                <Input
                  value={smtp.username}
                  onChange={(e) => updateSmtp({ username: e.target.value })}
                  placeholder="apikey or user@domain.com"
                  className="font-mono"
                />
              </Field>
              <Field label="SMTP Password">
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={smtp.password ?? ""}
                    onChange={(e) => updateSmtp({ password: e.target.value })}
                    placeholder="App password / SMTP secret"
                    className="pr-14 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-sunken hover:text-slate-800"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </Field>
              <Field label="From Name">
                <Input
                  value={smtp.from_name}
                  onChange={(e) => updateSmtp({ from_name: e.target.value })}
                  placeholder="New Gateway"
                />
              </Field>
              <Field label="From Email" required={smtp.enabled}>
                <Input
                  type="email"
                  value={smtp.from_email}
                  onChange={(e) => updateSmtp({ from_email: e.target.value })}
                  placeholder="noreply@yourdomain.com"
                />
              </Field>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={savingSmtp}>
                Save SMTP settings
              </Button>
            </div>
          </form>

          <form
            onSubmit={sendTestSmtp}
            className="flex flex-wrap items-end gap-2 border-t border-line-soft bg-sunken/30 px-4 py-3"
          >
            <div className="min-w-[220px] flex-1">
              <Field label="Test SMTP delivery" hint="save settings first">
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="recipient@example.com"
                />
              </Field>
            </div>
            <Button type="submit" variant="secondary" loading={testingSmtp}>
              Send test email
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
