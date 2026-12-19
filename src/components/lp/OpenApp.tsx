"use client";

// "Open the app" and "Start a batch" on the landing: a signed-in visitor goes
// straight in; anyone else signs the demo SIWE message first, right here, then
// lands on the page they asked for. Only the Market opens without a session, so
// "Browse without signing in" in the same dialog goes there.
import "@/app/app/app.css";
import "./open-app.css";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useState, type MouseEvent, type ReactNode } from "react";
import { useAppState } from "@/lib/store";
import { SignInDialog } from "@/components/app/Wallet";

const APP = "/app";

/** One dialog per page: call `start()` from any button, render `dialog` once, outside menus that unmount. */
export function useOpenApp() {
  const s = useAppState();
  const router = useRouter();
  // Where to go once signed in; null while the dialog is shut.
  const [target, setTarget] = useState<string | null>(null);
  const signedIn = !!s.session && s.session.expiresAt > Date.now();

  const start = useCallback(
    (href: string = APP) => {
      if (signedIn) router.push(href);
      else setTarget(href);
    },
    [signedIn, router],
  );

  /** onClick for a Link into a signed-in page. New-tab clicks and signed-in visitors follow the link as usual. */
  const gate = useCallback(
    (e: MouseEvent<HTMLAnchorElement>) => {
      if (!s.hydrated || signedIn || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setTarget(e.currentTarget.getAttribute("href") ?? APP);
    },
    [s.hydrated, signedIn],
  );

  const dialog = (
    <SignInDialog
      open={target !== null}
      onClose={() => setTarget(null)}
      onDone={() => router.push(target ?? APP)}
      browseHref={APP}
    />
  );

  return { start, gate, dialog };
}

/** A self-contained "Open the app" button, for places outside the nav (the footer). */
export function OpenApp({ className, children = "Open the app" }: { className?: string; children?: ReactNode }) {
  const { start, dialog } = useOpenApp();
  return (
    <>
      <button type="button" className={className} onClick={() => start()}>
        {children}
      </button>
      {dialog}
    </>
  );
}

/** A link into a signed-in page (New batch): signed out, it asks for the demo sign-in first, then goes on. */
export function StartLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const { gate, dialog } = useOpenApp();
  return (
    <>
      <Link href={href} className={className} onClick={gate}>
        {children}
      </Link>
      {dialog}
    </>
  );
}
