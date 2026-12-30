"use client";

import dynamic from "next/dynamic";

const backendEnabled = process.env.NEXT_PUBLIC_BACKEND_ENABLED === "true";

function AppLoading() {
  return (
    <main className="demo-hydration" role="status" aria-live="polite">
      <span className="brand-mark">AN</span>
      <p>جارٍ تحميل المنصة…</p>
    </main>
  );
}

const BackendApp = dynamic(
  () => import("@/components/PlatformApp").then((module) => module.PlatformApp),
  { loading: AppLoading },
);

const LocalDemoApp = dynamic(
  () => import("@/components/DemoApp").then((module) => module.DemoApp),
  { loading: AppLoading },
);

export function ApplicationModeRouter() {
  return backendEnabled ? <BackendApp /> : <LocalDemoApp />;
}
