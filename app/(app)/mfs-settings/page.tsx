"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetMFSProvidersQuery,
  useUpsertMFSProviderMutation,
  type MFSProviderSetting,
} from "@/store/apiSlice";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Drawer } from "@/components/ui/Drawer";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Skeleton,
  Switch,
} from "@/components/ui/primitives";

export default function MfsSettingsPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canEdit = has("roles:manage", "balance:manage");

  const { data, isLoading } = useGetMFSProvidersQuery();
  const [upsertProvider] = useUpsertMFSProviderMutation();

  const [drafts, setDrafts] = useState<Record<string, MFSProviderSetting>>({});
  const [savingCode, setSavingCode] = useState<string | null>(null);

  // Add new operator drawer
  const [addOpen, setAddOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newLogo, setNewLogo] = useState("");
  const [adding, setAdding] = useState(false);

  if (!user) return null;

  const providers = data?.providers ?? [];
  const getDraft = (p: MFSProviderSetting): MFSProviderSetting => drafts[p.code] ?? p;

  const setField = <K extends keyof MFSProviderSetting>(
    p: MFSProviderSetting,
    key: K,
    val: MFSProviderSetting[K]
  ) => {
    const cur = getDraft(p);
    setDrafts((prev) => ({
      ...prev,
      [p.code]: { ...cur, [key]: val },
    }));
  };

  const handleFileUpload = (p: MFSProviderSetting, file?: File | null) => {
    if (!file) return;
    if (file.size > 500 * 1024) {
      dispatch(
        pushToast({
          tone: "danger",
          title: "Logo too large",
          body: "Please choose an image smaller than 500 KB.",
        })
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setField(p, "logo_url", reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveProvider = async (p: MFSProviderSetting) => {
    const row = getDraft(p);
    setSavingCode(p.code);
    try {
      await upsertProvider({
        code: row.code,
        name: row.name,
        logo_url: row.logo_url,
        is_active: row.is_active,
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "MFS setting saved",
          body: `${row.name} logo and status updated.`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Save failed",
          body: e?.data?.error ?? "Rejected.",
        })
      );
    } finally {
      setSavingCode(null);
    }
  };

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!code || !newName.trim()) return;
    setAdding(true);
    try {
      await upsertProvider({
        code,
        name: newName.trim(),
        logo_url: newLogo.trim(),
        is_active: true,
      }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Operator added", body: newName.trim() }));
      setNewCode("");
      setNewName("");
      setNewLogo("");
      setAddOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <PageHeader
        title="MFS Settings"
        description="Manage MFS operators (bKash, Nagad, Rocket), upload operator logos, and toggle availability."
        icon={<Icon.Card width={20} height={20} />}
        action={
          canEdit ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setAddOpen(true)}>
              Add operator
            </Button>
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-40 w-full" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {providers.map((p) => {
            const row = getDraft(p);
            const style =
              MFS_PROVIDER_STYLE[p.code as keyof typeof MFS_PROVIDER_STYLE] ?? {
                label: row.name,
                cls: "bg-slate-100 text-slate-700 ring-slate-600/15",
                dot: "bg-slate-500",
              };

            return (
              <Card key={p.code} className="flex flex-col">
                <CardHeader
                  title={
                    <div className="flex items-center gap-2">
                      <span>{row.name}</span>
                      <Badge className={style.cls} dot={style.dot}>
                        {p.code}
                      </Badge>
                    </div>
                  }
                  action={
                    <Switch
                      checked={row.is_active}
                      disabled={!canEdit}
                      label={`Toggle ${row.name}`}
                      onChange={() => setField(p, "is_active", !row.is_active)}
                    />
                  }
                />

                <div className="flex-1 space-y-4 p-5">
                  {/* Logo Preview & Upload */}
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-sunken/50">
                      {row.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={row.logo_url}
                          alt={row.name}
                          className="h-full w-full object-contain p-1.5"
                        />
                      ) : (
                        <span className="text-[13px] font-bold uppercase text-slate-400">
                          {p.code}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {canEdit && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-50">
                          <Icon.Plus width={14} height={14} />
                          Upload logo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileUpload(p, e.target.files?.[0])}
                          />
                        </label>
                      )}
                      {row.logo_url && canEdit && (
                        <button
                          type="button"
                          onClick={() => setField(p, "logo_url", "")}
                          className="ml-2 cursor-pointer text-[12px] font-medium text-rose-600 hover:text-rose-700"
                        >
                          Remove
                        </button>
                      )}
                      <p className="text-[11px] text-slate-400">
                        PNG, SVG or JPG up to 500 KB
                      </p>
                    </div>
                  </div>

                  <Field label="Display name">
                    <Input
                      value={row.name}
                      disabled={!canEdit}
                      onChange={(e) => setField(p, "name", e.target.value)}
                    />
                  </Field>

                  <Field label="Logo URL" hint="or upload above">
                    <Input
                      value={row.logo_url}
                      disabled={!canEdit}
                      onChange={(e) => setField(p, "logo_url", e.target.value)}
                      placeholder="https://…/logo.png"
                      className="font-mono text-[12px]"
                    />
                  </Field>
                </div>

                {canEdit && (
                  <div className="border-t border-line-soft px-5 py-3.5">
                    <Button
                      variant="primary"
                      loading={savingCode === p.code}
                      onClick={() => saveProvider(p)}
                      className="w-full"
                    >
                      Save {row.name}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Drawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add MFS operator"
        subtitle="Add a new mobile financial service operator with a logo."
      >
        <form onSubmit={handleAddOperator} className="space-y-4">
          <Field label="Operator code" hint="lowercase, e.g. upay">
            <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="upay" />
          </Field>
          <Field label="Display name">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Upay" />
          </Field>
          <Field label="Logo URL" hint="optional">
            <Input value={newLogo} onChange={(e) => setNewLogo(e.target.value)} placeholder="https://…/logo.png" />
          </Field>
          <Button type="submit" variant="primary" loading={adding} className="w-full">
            Save operator
          </Button>
        </form>
      </Drawer>
    </>
  );
}
