"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Switch,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export default function SystemSettingsPage() {
  const dispatch = useAppDispatch();
  const [key, setKey] = useState("");
  const [maintenance, setMaintenance] = useState(false);
  const [testMode, setTestMode] = useState(true);

  const validate = () => {
    dispatch(
      pushToast({
        tone: key.trim() ? "info" : "warning",
        title: key.trim() ? "Validation requested" : "Enter a license key",
        body: key.trim() ? "Checking your license key…" : undefined,
      })
    );
  };

  return (
    <>
      <PageHeader
        title="System Settings"
        description="License, environment and platform-wide switches."
        icon={<Icon.Settings width={20} height={20} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* License */}
        <Card className="lg:col-span-3">
          <CardHeader
            title="License"
            subtitle="Activate the platform to unlock all features"
            action={
              <Button variant="primary" icon={<Icon.Key width={15} height={15} />} onClick={validate}>
                Validate License
              </Button>
            }
          />
          <div className="p-5">
            <div className="rounded-xl border border-line bg-sunken/40 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                  <Icon.Shield width={18} height={18} />
                </span>
                <div>
                  <p className="text-[11.5px] font-medium uppercase tracking-wide text-slate-400">Status</p>
                  <p className="text-[15px] font-semibold text-amber-600">Unknown</p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col items-center justify-center py-8 text-center">
              <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-400">
                <Icon.Key width={30} height={30} />
              </span>
              <p className="text-[17px] font-semibold text-slate-900">No license found</p>
              <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-slate-500">
                Validate your license to activate this software and access all features.
              </p>
              <div className="mt-5 w-full max-w-sm space-y-2.5 text-left">
                <Field label="License key">
                  <Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" className="font-mono" />
                </Field>
                <ul className="space-y-1.5 pt-1 text-[12.5px] text-slate-500">
                  <li className="flex items-center gap-2"><Icon.Check width={14} height={14} className="text-emerald-500" /> Enter your license key above</li>
                  <li className="flex items-center gap-2"><Icon.Check width={14} height={14} className="text-emerald-500" /> Contact support if you need assistance</li>
                </ul>
              </div>
            </div>
          </div>
        </Card>

        {/* Platform switches */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Environment" />
            <div className="divide-y divide-line-soft">
              {[
                { label: "Maintenance mode", help: "Take the checkout offline", on: maintenance, set: setMaintenance },
                { label: "Sandbox / test mode", help: "Route all payments to sandbox", on: testMode, set: setTestMode },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-[13.5px] font-medium text-slate-900">{row.label}</p>
                    <p className="text-[12px] text-slate-500">{row.help}</p>
                  </div>
                  <Switch checked={row.on} onChange={() => row.set((v) => !v)} label={row.label} />
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Platform" />
            <dl className="divide-y divide-line-soft text-[13px]">
              {[
                ["Version", "v5.11.0"],
                ["Backend", "Go · Gin"],
                ["Database", "PostgreSQL"],
                ["Frontend", "Next.js 16"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-5 py-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className={cn("font-medium text-slate-900", k !== "Version" && "font-mono text-[12px]")}>{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
