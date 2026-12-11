"use client";

import { Suspense } from "react";
import { DirectoryClient } from "./DirectoryClient";
import { Card, Skeleton } from "@/components/ui/primitives";

export default function DirectoryPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-5">
          <Skeleton className="h-8 w-48" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      }
    >
      <DirectoryClient />
    </Suspense>
  );
}
