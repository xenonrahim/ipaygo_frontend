"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { Icon, Logo } from "@/components/ui/Icons";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

const SWATCHES = ["#6366f1", "#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export default function BrandSettingsPage() {
  const dispatch = useAppDispatch();
  const [name, setName] = useState("Default");
  const [color, setColor] = useState("#6366f1");
  const [currency, setCurrency] = useState("BDT");

  return (
    <>
      <PageHeader
        title="Brand Settings"
        description="How the hosted checkout and emails look to your customers."
        icon={<Icon.Palette width={20} height={20} />}
        action={
          <Button
            variant="primary"
            icon={<Icon.Check width={16} height={16} />}
            onClick={() => dispatch(pushToast({ tone: "success", title: "Brand settings saved" }))}
          >
            Save changes
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader title="Identity" subtitle="Brand name and logo" />
            <div className="space-y-4 p-5">
              <Field label="Brand name">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Logo">
                <div className="flex items-center gap-3 rounded-lg border border-dashed border-line bg-sunken/50 p-4">
                  <Logo className="h-11 w-11 rounded-xl" />
                  <div className="flex-1">
                    <p className="text-[13px] font-medium text-slate-700">Drop an SVG or PNG</p>
                    <p className="text-[12px] text-slate-400">Recommended 512×512, transparent</p>
                  </div>
                  <Button size="sm" icon={<Icon.Download width={14} height={14} />}>Upload</Button>
                </div>
              </Field>
              <Field label="Default currency">
                <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {["BDT", "USD", "EUR", "INR"].map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Accent color" subtitle="Used on buttons and highlights" />
            <div className="p-5">
              <div className="flex flex-wrap gap-2.5">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    aria-label={c}
                    className={cn(
                      "h-9 w-9 cursor-pointer rounded-lg transition-transform hover:scale-110",
                      color === c && "ring-2 ring-offset-2 ring-slate-900"
                    )}
                    style={{ backgroundColor: c }}
                  >
                    {color === c && <Icon.Check width={16} height={16} className="mx-auto text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Live checkout preview */}
        <div className="lg:col-span-2">
          <Card className="sticky top-20">
            <CardHeader title="Checkout preview" />
            <div className="p-5">
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: color }}>
                  <Logo className="h-6 w-6 rounded-md" />
                  <span className="text-[13px] font-semibold text-white">{name || "Brand"}</span>
                </div>
                <div className="space-y-3 bg-white p-4">
                  <div>
                    <p className="text-[11px] text-slate-400">Amount due</p>
                    <p className="text-[22px] font-bold text-slate-900">
                      {currency === "BDT" ? "৳" : currency === "USD" ? "$" : currency === "EUR" ? "€" : "₹"}
                      2,500.00
                    </p>
                  </div>
                  <div className="h-9 rounded-lg border border-line bg-sunken/50" />
                  <div className="h-9 rounded-lg border border-line bg-sunken/50" />
                  <button
                    className="h-10 w-full rounded-lg text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: color }}
                  >
                    Pay now
                  </button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
