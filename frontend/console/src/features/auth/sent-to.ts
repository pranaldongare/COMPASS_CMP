/**
 * Where the sign-in code went, masked, for the code step to say.
 *
 * The server does not send the address back, and needs not: a sign-in by email
 * is matched on the registered address, and that is where the code goes. So
 * the sign-in page leaves what was typed here - masked before it is stored,
 * for this tab only - and the code step reads it. After a sign-in by username
 * there is nothing to say, and the page says "your registered email".
 */
import * as React from "react";

const KEY = "cmp.console.code-sent-to";

/** "kavitha.raman@cmp.local" as "********aman@cmp.local": enough to know one's
 *  own address by, and the stars do not count its letters. */
export function maskEmail(value: string): string | null {
  const match = /^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(value.trim());
  if (!match) return null;
  const [, name, domain] = match;
  return `********${name.slice(-Math.min(4, Math.ceil(name.length / 3)))}@${domain}`;
}

export function rememberSentTo(login: string): void {
  try {
    const masked = maskEmail(login);
    if (masked) sessionStorage.setItem(KEY, masked);
    else sessionStorage.removeItem(KEY);
  } catch {
    // No storage: the code step falls back to its general words.
  }
}

export function forgetSentTo(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}

const never = () => () => {};
const read = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** Null while the page is being drawn by the server, and when not known. */
export function useSentTo(): string | null {
  return React.useSyncExternalStore(never, read, () => null);
}
