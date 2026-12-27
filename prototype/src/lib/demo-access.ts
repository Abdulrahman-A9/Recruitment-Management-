import type { DemoRole } from "@/types/demo";

export const OWNER_ONLY_DEMO_PATHS = ["/demo/owner", "/demo/staff", "/demo/branding"] as const;

export function isOwnerOnlyDemoPath(pathname: string): boolean {
  return OWNER_ONLY_DEMO_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function canAccessDemoRoute(role: DemoRole, pathname: string): boolean {
  if (role === "visitor" || role === "customer") return false;
  return role === "owner" || !isOwnerOnlyDemoPath(pathname);
}

export function demoLandingPath(role: DemoRole): string {
  const paths: Partial<Record<DemoRole, string>> = {
    customer: "/account",
    customer_service: "/demo/support",
    operations: "/demo/operations",
    finance: "/demo/finance",
    administrator: "/demo/operations",
    manager: "/demo/manager",
    owner: "/demo/owner",
  };
  return paths[role] ?? "/login";
}
