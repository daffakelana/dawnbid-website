"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CHAIN_NAME,
  DEMO_ADDRESS,
  formatMicro,
  hex,
  short,
  signIn,
  signOut,
  siweMessage,
  useAppState,
} from "@/lib/store";
import { Dialog, Icon } from "./ui";

const SESSION_MS = 8 * 60 * 60 * 1000;

export function SignInDialog({
  open,
  onClose,
  onDone,
  browseHref,
}: {
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
  /** Adds "Browse without signing in", for entry points outside the app (the landing). */
  browseHref?: string;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Sign in">
      <SignInBody
        browseHref={browseHref}
        onCancel={onClose}
        onSigned={() => {
          onClose();
          onDone?.();
        }}
      />
    </Dialog>
  );
}

function SignInBody({ onCancel, onSigned, browseHref }: { onCancel: () => void; onSigned: () => void; browseHref?: string }) {
  // A fresh nonce each time the dialog opens; it is used once.
  const [msg] = useState(() => {
    const nonce = hex(8);
    const issuedAt = Date.now();
    const expiresAt = issuedAt + SESSION_MS;
    return { nonce, issuedAt, expiresAt, text: siweMessage(nonce, issuedAt, expiresAt) };
  });
  const [busy, setBusy] = useState(false);

  function sign() {
    setBusy(true);
    setTimeout(() => {
      signIn(msg.nonce, msg.issuedAt, msg.expiresAt);
      setBusy(false);
      onSigned();
    }, 900);
  }

  return (
    <div className="ap-stack">
      <div className="ap-signin-who">
        <p>
          <span className="ap-id">{short(DEMO_ADDRESS)}</span> on {CHAIN_NAME}
        </p>
        <p className="ap-note">Lasts {SESSION_MS / 3_600_000} h. Demo only, moves no funds.</p>
      </div>
      <details className="ap-siwe-more">
        <summary>Show message</summary>
        <pre className="ap-siwe" tabIndex={0} aria-label="Message to sign">
          {msg.text}
        </pre>
      </details>
      <div className="ap-actions is-end">
        {browseHref ? (
          <Link href={browseHref} className="ap-link ap-signin-browse" onClick={onCancel}>
            Browse without signing in
          </Link>
        ) : (
          <button type="button" className="lp-btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
        <button type="button" className="lp-btn lp-btn-primary" onClick={sign} disabled={busy}>
          {busy ? "Waiting for signature" : "Sign message"}
        </button>
      </div>
    </div>
  );
}

export function WalletButton() {
  const s = useAppState();
  const [signing, setSigning] = useState(false);
  const [menu, setMenu] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menu) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenu(false);
        btnRef.current?.focus();
      }
    }
    function onDown(e: PointerEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setMenu(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menu]);

  if (!s.hydrated) return <span className="ap-wallet-skel" aria-hidden="true" />;

  if (!s.session) {
    return (
      <>
        <button type="button" className="lp-btn lp-btn-sm lp-btn-primary ap-signin" onClick={() => setSigning(true)}>
          Sign in
        </button>
        <SignInDialog open={signing} onClose={() => setSigning(false)} />
      </>
    );
  }

  return (
    <div
      className="ap-wallet"
      ref={wrapRef}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setMenu(false);
      }}
    >
      <button
        ref={btnRef}
        type="button"
        className="lp-btn lp-btn-sm ap-wallet-btn"
        aria-expanded={menu}
        aria-controls="wallet-menu"
        onClick={() => setMenu((m) => !m)}
      >
        <Icon name="wallet" size={14} />
        <span className="ap-id">{short(s.session.address)}</span>
        <span className="ap-wallet-bal num">{formatMicro(s.usdg)} USDG</span>
      </button>
      {menu && (
        <div id="wallet-menu" className="ap-menu">
          <div className="ap-menu-head">
            <span className="ap-label">{CHAIN_NAME}</span>
            <span className="ap-id">{short(s.session.address, 10, 6)}</span>
          </div>
          <Link href="/app/wallet" className="ap-menu-item" onClick={() => setMenu(false)}>
            <Icon name="wallet" size={14} />
            Wallet
          </Link>
          <button
            type="button"
            className="ap-menu-item"
            onClick={() => {
              setMenu(false);
              signOut();
            }}
          >
            <Icon name="arrowUpRight" size={14} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
