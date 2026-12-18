"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "./Icons";

// Pilot sign-up. This prototype has no server, so entries are kept in this
// browser only (localStorage) and the page says so.
const ROLES = [
  { id: "buyer", label: "I run batches", hint: "Developers and teams with JSONL batches" },
  { id: "agent", label: "I build agents", hint: "Agents that book compute through MCP" },
  { id: "provider", label: "I have GPUs", hint: "Operators with idle capacity" },
] as const;

type Role = (typeof ROLES)[number]["id"];
type Saved = { email: string; role: Role; gpu?: string; at: string };

const KEY = "dawnbid-pilot-signup";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function Waitlist() {
  const [role, setRole] = useState<Role>("buyer");
  const [email, setEmail] = useState("");
  const [gpu, setGpu] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [saved, setSaved] = useState<Saved | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        setSaved(JSON.parse(raw));
        setState("done");
      }
    } catch {}
    // The provider section links to #apply, which preselects the provider role.
    function fromHash() {
      if (window.location.hash === "#apply") setRole("provider");
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  function onKey(e: React.KeyboardEvent, i: number) {
    let n = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % ROLES.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + ROLES.length) % ROLES.length;
    else return;
    e.preventDefault();
    setRole(ROLES[n].id);
    refs.current[n]?.focus();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value) {
      setError("Enter your email so we can reach you when the pilot opens.");
      emailRef.current?.focus();
      return;
    }
    if (!EMAIL.test(value)) {
      setError("That email looks incomplete. Check the part after the @.");
      emailRef.current?.focus();
      return;
    }
    setError(null);
    setState("sending");
    window.setTimeout(() => {
      const entry: Saved = {
        email: value,
        role,
        gpu: role === "provider" && gpu.trim() ? gpu.trim() : undefined,
        at: new Date().toISOString(),
      };
      try {
        localStorage.setItem(KEY, JSON.stringify(entry));
      } catch {}
      setSaved(entry);
      setState("done");
    }, 700);
  }

  function reset() {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    setSaved(null);
    setEmail("");
    setGpu("");
    setState("idle");
    window.setTimeout(() => emailRef.current?.focus(), 0);
  }

  if (state === "done" && saved) {
    const r = ROLES.find((x) => x.id === saved.role)!;
    return (
      <div className="join-card card join-done" role="status">
        <span className="join-check" aria-hidden="true">
          <CheckIcon size={18} />
        </span>
        <div>
          <p className="join-done-title">You are on the pilot list</p>
          <p className="muted">
            {saved.email} · {r.label.toLowerCase()}
            {saved.gpu ? ` · ${saved.gpu}` : ""}
          </p>
          <p className="help">Prototype: this sign-up is saved in this browser only.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={reset}>
          Use another email
        </button>
      </div>
    );
  }

  return (
    <form className="join-card card" onSubmit={submit} noValidate>
      <fieldset className="join-roles">
        <legend className="field-label">I want to</legend>
        <div role="radiogroup" aria-label="Your role" className="role-grid">
          {ROLES.map((r, i) => (
            <button
              key={r.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={role === r.id}
              tabIndex={role === r.id ? 0 : -1}
              className="role"
              onClick={() => setRole(r.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="role-label">{r.label}</span>
              <span className="role-hint">{r.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="join-fields">
        <div className="field">
          <label htmlFor="join-email">Work email</label>
          <input
            ref={emailRef}
            id="join-email"
            className="input"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="email@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "join-error" : undefined}
          />
          {error && (
            <p id="join-error" className="field-error">
              {error}
            </p>
          )}
        </div>
        {role === "provider" && (
          <div className="field">
            <label htmlFor="join-gpu">GPUs you can offer (optional)</label>
            <input
              id="join-gpu"
              className="input"
              placeholder="For example 4 x H100"
              value={gpu}
              onChange={(e) => setGpu(e.target.value)}
            />
          </div>
        )}
      </div>

      <div className="join-foot">
        <button type="submit" className="btn btn-primary btn-lg" disabled={state === "sending"}>
          {state === "sending" ? "Joining…" : role === "provider" ? "Apply as a provider" : "Join the pilot"}
        </button>
        <p className="help">Prototype: saved in this browser only. Nothing is sent.</p>
      </div>
    </form>
  );
}
