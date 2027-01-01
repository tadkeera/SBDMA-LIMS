"use client";

import type { ReactNode } from "react";
import { signOut } from "@/lib/actions";
import { wipeLocal } from "@/lib/offline/idb";

// Sign-out form (GAP-6C2-08, station 6D-FIX). Clears this browser's IndexedDB (drafts and cache) before the
// server action runs. The clear is best-effort and does not block the sign-out.
export function SignOutForm({ children }: { children: ReactNode }) {
  return (
    <form action={signOut} onSubmit={() => { void wipeLocal().catch(() => undefined); }}>
      {children}
    </form>
  );
}
