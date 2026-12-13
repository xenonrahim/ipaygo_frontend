"use client";

import type { ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button, Field, Input } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  noteField,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "warning";
  loading?: boolean;
  noteField?: {
    label: string;
    placeholder?: string;
    value: string;
    onChange: (v: string) => void;
    required?: boolean;
  };
}) {
  const iconTone =
    tone === "danger"
      ? "bg-rose-50 text-rose-600 ring-rose-200/70"
      : tone === "warning"
      ? "bg-amber-50 text-amber-600 ring-amber-200/70"
      : "bg-emerald-50 text-emerald-600 ring-emerald-200/70";

  const canSubmit = !noteField?.required || Boolean(noteField.value.trim());

  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      maxWidth="max-w-md"
      title={
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset",
              iconTone
            )}
          >
            {tone === "danger" || tone === "warning" ? (
              <Icon.Alert width={16} height={16} />
            ) : (
              <Icon.Check width={16} height={16} />
            )}
          </span>
          <span>{title}</span>
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={loading}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === "danger" ? "danger" : "primary"}
            loading={loading}
            disabled={!canSubmit}
            onClick={() => void onConfirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-[13.5px] leading-relaxed text-slate-600">
          {description}
        </p>
        {noteField && (
          <Field
            label={noteField.label}
            hint={noteField.required ? undefined : "optional"}
            required={noteField.required}
          >
            <Input
              value={noteField.value}
              onChange={(e) => noteField.onChange(e.target.value)}
              placeholder={noteField.placeholder}
            />
          </Field>
        )}
      </div>
    </Modal>
  );
}
