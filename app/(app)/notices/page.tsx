"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useCreateNoticeMutation,
  useDeleteNoticeMutation,
  useGetNoticesQuery,
  useUpdateNoticeMutation,
  type Notice,
  type NoticeAudience,
  type NoticeTone,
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
  Skeleton,
  Switch,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/cn";

const AUDIENCE_LABEL: Record<NoticeAudience, string> = {
  all: "Everyone (All)",
  merchant: "Merchants only",
  partner: "Partners only",
  agent: "Agents only",
};

const TONE_BADGE: Record<NoticeTone, string> = {
  info: "bg-sky-50 text-sky-700 ring-sky-600/15",
  warning: "bg-amber-50 text-amber-800 ring-amber-600/15",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  danger: "bg-rose-50 text-rose-700 ring-rose-600/15",
};

export default function NoticesPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canManage = has("roles:manage", "balance:manage");

  const { data, isLoading } = useGetNoticesQuery({ all: true });
  const [createNotice, { isLoading: creating }] = useCreateNoticeMutation();
  const [updateNotice] = useUpdateNoticeMutation();
  const [deleteNotice] = useDeleteNoticeMutation();

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<NoticeTone>("info");
  const [audience, setAudience] = useState<NoticeAudience>("all");

  if (!user) return null;

  const notices = data?.notices ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    try {
      await createNotice({
        title: title.trim(),
        message: message.trim(),
        tone,
        audience,
        is_active: true,
      }).unwrap();
      setTitle("");
      setMessage("");
      dispatch(
        pushToast({
          tone: "success",
          title: "Notice published",
          body: `Visible to ${AUDIENCE_LABEL[audience]}`,
        })
      );
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to publish notice" }));
    }
  };

  const handleToggle = async (n: Notice) => {
    try {
      await updateNotice({ id: n.id, is_active: !n.is_active }).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: n.is_active ? "Notice paused" : "Notice activated",
          body: n.title,
        })
      );
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to update notice" }));
    }
  };

  const handleDelete = async (n: Notice) => {
    try {
      await deleteNotice(n.id).unwrap();
      dispatch(pushToast({ tone: "info", title: "Notice deleted", body: n.title }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to delete notice" }));
    }
  };

  return (
    <>
      <PageHeader
        title="Notices"
        description="Broadcast announcements to merchants, partners, agents, or everyone."
        icon={<Icon.Bell width={20} height={20} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {canManage && (
          <div className="lg:col-span-2">
            <Card>
              <CardHeader title="Publish a notice" subtitle="Target a specific role or all users" />
              <form onSubmit={handleCreate} className="space-y-4 p-5">
                <Field label="Title" required>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Scheduled bKash maintenance"
                    required
                  />
                </Field>
                <Field label="Message" required>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write the announcement details…"
                    required
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Audience">
                    <Select value={audience} onChange={(e) => setAudience(e.target.value as NoticeAudience)}>
                      <option value="all">Everyone (All)</option>
                      <option value="merchant">Merchants only</option>
                      <option value="partner">Partners only</option>
                      <option value="agent">Agents only</option>
                    </Select>
                  </Field>
                  <Field label="Style / Tone">
                    <Select value={tone} onChange={(e) => setTone(e.target.value as NoticeTone)}>
                      <option value="info">Info (Blue)</option>
                      <option value="warning">Warning (Amber)</option>
                      <option value="success">Success (Green)</option>
                      <option value="danger">Urgent (Red)</option>
                    </Select>
                  </Field>
                </div>
                <Button type="submit" variant="primary" loading={creating} className="w-full">
                  Publish notice
                </Button>
              </form>
            </Card>
          </div>
        )}

        <div className={canManage ? "lg:col-span-3" : "lg:col-span-5"}>
          <Card>
            <CardHeader
              title="All notices"
              subtitle={`${notices.length} total announcements`}
            />
            {isLoading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : notices.length === 0 ? (
              <p className="px-5 py-10 text-center text-[13px] text-slate-400">
                No notices published yet.
              </p>
            ) : (
              <div className="divide-y divide-line-soft">
                {notices.map((n) => (
                  <div key={n.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-semibold text-slate-900">{n.title}</span>
                        <Badge className={TONE_BADGE[n.tone]}>{n.tone}</Badge>
                        <Badge className="bg-slate-100 text-slate-700 ring-slate-500/15">
                          {AUDIENCE_LABEL[n.audience]}
                        </Badge>
                      </div>
                      <p className="text-[12.5px] leading-5 text-slate-600">{n.message}</p>
                      <p className="text-[11px] text-slate-400">Published {formatDate(n.created_at)}</p>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 items-center gap-3">
                        <Switch
                          checked={n.is_active}
                          onChange={() => void handleToggle(n)}
                          label={`Toggle ${n.title}`}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDelete(n)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
