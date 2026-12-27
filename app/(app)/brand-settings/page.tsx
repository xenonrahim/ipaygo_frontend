"use client";

import { useEffect, useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetBrandSettingsQuery,
  useSaveBrandSettingsMutation,
  type BrandSettings,
} from "@/store/apiSlice";
import { formatBytes, optimizeFileToDataUrl } from "@/lib/image";
import { telegramHref } from "@/lib/telegram";
import { Icon, Logo } from "@/components/ui/Icons";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
} from "@/components/ui/primitives";

const DEFAULT_BRAND: BrandSettings = {
  brand_name: "New Gateway",
  tagline: "Control Console",
  logo_url: "",
  default_currency: "BDT",
  accent_color: "#6366f1",
  support_email: "support@newgateway.com",
  support_phone: "+880 1700-000000",
  website_url: "https://newgateway.com",
  address: "Dhaka, Bangladesh",
  footer_text: "Powered by New Gateway",
  telegram_enabled: true,
  telegram_link: "",
};

export default function BrandSettingsPage() {
  const dispatch = useAppDispatch();
  const { has } = usePermissions();
  const canEdit = has("roles:manage", "balance:manage");

  const { data, isLoading } = useGetBrandSettingsQuery();
  const [saveBrand, { isLoading: saving }] = useSaveBrandSettingsMutation();

  const [draft, setDraft] = useState<Partial<BrandSettings> | null>(null);
  const form: BrandSettings = { ...DEFAULT_BRAND, ...data?.brand, ...draft };

  const telegramUrl = telegramHref(form.telegram_link);
  const telegramInvalid = Boolean(form.telegram_link?.trim()) && !telegramUrl;

  const setField = <K extends keyof BrandSettings>(key: K, val: BrandSettings[K]) => {
    setDraft((prev) => ({ ...(prev ?? {}), [key]: val }));
  };

  const handleLogoUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const res = await optimizeFileToDataUrl(file, { maxBytes: 250 * 1024 });
      setField("logo_url", res.dataUrl);
      if (res.wasOptimized) {
        dispatch(
          pushToast({
            tone: "info",
            title: "Logo optimized",
            body: `Compressed ${formatBytes(res.originalBytes)} → ${formatBytes(res.finalBytes)}`,
          })
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not process image.";
      dispatch(pushToast({ tone: "danger", title: "Invalid logo", body: msg }));
    }
  };

  const handleSave = async () => {
    if (telegramInvalid) {
      dispatch(
        pushToast({
          tone: "danger",
          title: "Invalid Telegram contact",
          body: "Enter a @username, t.me link, or phone number with country code.",
        })
      );
      return;
    }
    try {
      await saveBrand(form).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Brand settings saved",
          body: "Updated branding is now live across the console and checkout.",
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  if (isLoading) {
    return (
      <>
        <PageHeader
          title="Brand Settings"
          description="How the console, hosted checkout, and customer touchpoints look."
          icon={<Icon.Palette width={20} height={20} />}
        />
        <Card className="p-5">
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Brand Settings"
        description="How the console, hosted checkout, and customer touchpoints look."
        icon={<Icon.Palette width={20} height={20} />}
        action={
          canEdit ? (
            <Button
              variant="primary"
              loading={saving}
              icon={<Icon.Check width={16} height={16} />}
              onClick={handleSave}
            >
              Save changes
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Identity" subtitle="Brand name, console subtitle, and logo" />
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Brand name">
                <Input
                  value={form.brand_name}
                  disabled={!canEdit}
                  onChange={(e) => setField("brand_name", e.target.value)}
                  placeholder="New Gateway"
                />
              </Field>
              <Field label="Tagline / Subtitle">
                <Input
                  value={form.tagline}
                  disabled={!canEdit}
                  onChange={(e) => setField("tagline", e.target.value)}
                  placeholder="Control Console"
                />
              </Field>
            </div>

            <Field label="Logo">
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-line bg-sunken/50 p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
                  {form.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.logo_url} alt={form.brand_name} className="h-full w-full object-contain p-1" />
                  ) : (
                    <Logo className="h-11 w-11 rounded-xl" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-[13px] font-medium text-slate-700">Drop an SVG or PNG</p>
                  <p className="text-[12px] text-slate-400">Recommended 512×512, transparent</p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2">
                    {form.logo_url && (
                      <Button size="sm" variant="ghost" onClick={() => setField("logo_url", "")}>
                        Remove
                      </Button>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50">
                      <Icon.Download width={14} height={14} />
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleLogoUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>
            </Field>

            <Field label="Default currency">
              <Select
                value={form.default_currency}
                disabled={!canEdit}
                onChange={(e) => setField("default_currency", e.target.value)}
              >
                {["BDT", "USD", "EUR", "INR"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Contact & Support" subtitle="Shown on hosted checkout, login, and customer receipts" />
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Support email">
                <Input
                  type="email"
                  value={form.support_email}
                  disabled={!canEdit}
                  onChange={(e) => setField("support_email", e.target.value)}
                  placeholder="support@example.com"
                />
              </Field>
              <Field label="Support phone / Telegram">
                <Input
                  value={form.support_phone}
                  disabled={!canEdit}
                  onChange={(e) => setField("support_phone", e.target.value)}
                  placeholder="+880 1700-000000"
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Website URL">
                <Input
                  type="url"
                  value={form.website_url}
                  disabled={!canEdit}
                  onChange={(e) => setField("website_url", e.target.value)}
                  placeholder="https://example.com"
                />
              </Field>
              <Field label="Business address">
                <Input
                  value={form.address}
                  disabled={!canEdit}
                  onChange={(e) => setField("address", e.target.value)}
                  placeholder="Dhaka, Bangladesh"
                />
              </Field>
            </div>
            <Field label="Footer text">
              <Input
                value={form.footer_text}
                disabled={!canEdit}
                onChange={(e) => setField("footer_text", e.target.value)}
                placeholder="Powered by New Gateway"
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Telegram Chat" subtitle="Floating chat icon on the public home page" />
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[13px] font-medium text-slate-700">Show chat icon</p>
                <p className="text-[12px] text-slate-400">Hidden until a Telegram contact is added</p>
              </div>
              <Switch
                label="Show Telegram chat icon"
                checked={form.telegram_enabled !== false}
                disabled={!canEdit}
                onChange={() => setField("telegram_enabled", form.telegram_enabled === false)}
              />
            </div>
            <Field
              label="Telegram username or link"
              error={
                telegramInvalid
                  ? "Enter a @username, t.me link, or phone number with country code."
                  : undefined
              }
            >
              <Input
                value={form.telegram_link ?? ""}
                disabled={!canEdit}
                onChange={(e) => setField("telegram_link", e.target.value)}
                placeholder="@yoursupport or https://t.me/yoursupport"
              />
            </Field>
            {telegramUrl && (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-600 hover:text-brand-700"
              >
                <Icon.Telegram width={14} height={14} />
                Test link: {telegramUrl}
              </a>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
