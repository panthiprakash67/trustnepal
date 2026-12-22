import { Suspense, type ReactNode } from "react";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6">Loading Admin Dashboard...</p>}>
      {children}
    </Suspense>
  );
}
