"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CHAIN_ID,
  CHAIN_NAME,
  formatMicro,
  hex,
  short,
  signIn,
  signOut,
  siweMessage,
  useAppState,
} from "@/lib/store";
import { Dialog } from "./ui";

const SESSION_MS = 8 * 60 * 60 * 1000;

export function SignInDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Sign in with Ethereum">
      <SignInBody
        onCancel={onClose}
        onSigned={() => {
          onClose();
          onDone?.();
        }}
      />
    </Dialog>
  );
}

function SignInBody({ onCancel, onSigned }: { onCancel: () => void; onSigned: () => void }) {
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
      <p className="muted small">
        Your wallet asks you to sign this message. Signing proves you own the address. It does not
        move funds or give DawnBid permission to spend.
      </p>
      <pre className="ap-siwe mono" tabIndex={0} aria-label="Message to sign">
        {msg.text}
      </pre>
      <dl className="ap-kv small">
        <div>
          <dt>Network</dt>
          <dd>
            {CHAIN_NAME} <span className="mono muted">({CHAIN_ID})</span>
          </dd>
        </div>
        <div>
          <dt>Session ends</dt>
          <dd>{new Date(msg.expiresAt).toLocaleString("en-US")}</dd>
        </div>
      </dl>
      <p className="ap-demo-note small">Prototype: no wallet extension is used. The signature is simulated.</p>
      <div className="ap-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" onClick={sign} disabled={busy}>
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
        <button type="button" className="btn btn-primary" onClick={() => setSigning(true)}>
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
        className="ap-wallet-btn"
        aria-expanded={menu}
        aria-controls="wallet-menu"
        onClick={() => setMenu((m) => !m)}
      >
        <span className="ap-avatar" aria-hidden="true" />
        <span className="ap-wallet-text">
          <span className="mono">{short(s.session.address)}</span>
          <span className="ap-wallet-bal num">{formatMicro(s.usdg)} USDG</span>
        </span>
      </button>
      {menu && (
        <div id="wallet-menu" className="ap-menu">
          <div className="ap-menu-head">
            <span className="label">Signed in</span>
            <span className="mono small">{short(s.session.address, 10, 6)}</span>
          </div>
          <Link href="/app/wallet" className="ap-menu-item" onClick={() => setMenu(false)}>
            Wallet and history
          </Link>
          <button
            type="button"
            className="ap-menu-item"
            onClick={() => {
              setMenu(false);
              signOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
