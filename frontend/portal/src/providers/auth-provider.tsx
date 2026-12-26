/**
 * Session state for the whole app.
 *
 * The session itself lives in an HttpOnly cookie the browser cannot read, so
 * "who am I" is answered by asking the server (`GET /auth/me`) rather than by
 * decoding a token. That is slower by one request on first paint and correct in
 * every other respect: the client cannot mint, extend or misread a session, and
 * a revoked session stops working immediately instead of when a JWT expires.
 *
 * `nav` comes from the server too. The frontend does not hold a second copy of
 * the permission matrix - a copy is a thing that drifts, and a drifted copy
 * shows people buttons that 403 on click.
 */
"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";

import { apiGet, apiPost, setUnauthenticatedHandler } from "@/lib/api";
import { config } from "@/lib/config";
import { ApiError } from "@/lib/errors";
import { isPublicPath } from "@/lib/security/public-routes";
import type { Me, Role } from "@/types";

interface AuthContextValue {
  me: Me | null;
  isLoading: boolean;
  /** True once we know the answer either way - the signal to stop showing a
   *  skeleton and render either the app or the sign-in screen. */
  isResolved: boolean;
  /** Password accepted, MFA outstanding. */
  needsMfa: boolean;
  /** Why it is not known whether anybody is signed in: the server failed, or
   *  did not answer. Not the same as nobody, so not a reason to sign in again. */
  failure: ApiError | null;
  role: Role | null;
  can: (section: string) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export const ME_QUERY_KEY = ["auth", "me"] as const;

/** Routes that render without a session. Everything else redirects. */
// The one list of public routes, shared with the proxy. A private copy here once
// omitted `/sign-up`, and every visitor to the registration page was redirected
// to sign in by the 401 their own "who am I" request produced.
const isPublic = isPublicPath;

/**
 * What the session is, asked directly - for the auth pages.
 *
 * `AuthProvider` does not ask "who am I" on a public path, because on a
 * sign-in form there is usually nobody to identify and the 401 would sit in
 * the console on every visit. But the auth pages themselves need the answer
 * for the other visitors: the person who is already signed in and bookmarked
 * `/sign-in`, or the one halfway through the second factor who opened the
 * password form again. This asks, under the same key, so the provider's copy
 * and this one can never disagree, and names the three states that matter:
 *
 * - `none`: no session; the form is the right thing to show.
 * - `partial`: the password was accepted and the code is outstanding.
 * - `full`: signed in, with the account.
 */
export type SessionState =
  | { status: "loading" }
  | { status: "none" }
  | { status: "partial" }
  | { status: "full"; me: Me };

export function useSessionState(): SessionState {
  const query = useQuery<Me, ApiError>({
    queryKey: ME_QUERY_KEY,
    queryFn: () => apiGet<Me>("/auth/me"),
    retry: false,
    staleTime: 0,
  });
  if (query.isLoading) return { status: "loading" };
  if (query.data) return { status: "full", me: query.data };
  if (query.error instanceof ApiError && query.error.needsMfa) return { status: "partial" };
  return { status: "none" };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const query = useQuery<Me, ApiError>({
    queryKey: ME_QUERY_KEY,
    queryFn: () => apiGet<Me>("/auth/me"),
    // On a public page there is nobody to identify, and asking produces a 401 in
    // the console on every consent-link visit.
    enabled: !isPublic(pathname),
    retry: false,
    staleTime: 60_000,
  });

  // Distinguish "not signed in" from "signed in, MFA outstanding". They look the
  // same in HTTP (both 401) and need completely different screens.
  //
  // Derived during render rather than mirrored into state by an effect: the
  // query already holds the answer, and a copy of it is a second source of truth
  // that is briefly wrong on every transition.
  const needsMfa = query.error instanceof ApiError && query.error.needsMfa;
  const failure =
    query.error instanceof ApiError && query.error.isTransient ? query.error : null;

  // One redirect for the whole app, wired into the HTTP client so a 401 from any
  // request lands here rather than in thirty catch blocks.
  React.useEffect(() => {
    setUnauthenticatedHandler(() => {
      // Everything cached was fetched for the session that just ended. On a
      // shared device the next person signs in in this same tab, and must not
      // be shown the last person's consents while their own load (platform
      // review, 2026-12-17).
      queryClient.clear();
      queryClient.setQueryData(ME_QUERY_KEY, null);
      if (!isPublic(window.location.pathname)) {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        router.replace(`/sign-in?next=${next}`);
      }
    });
    return () => setUnauthenticatedHandler(null);
  }, [router, queryClient]);

  const refresh = React.useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
  }, [queryClient]);

  const signOut = React.useCallback(async () => {
    try {
      await apiPost("/auth/logout");
    } catch {
      // A failed logout must still clear the client. The cookie may already be
      // dead, and leaving the UI signed in would be worse than a silent failure.
    }
    queryClient.clear();
    router.replace("/sign-in");
  }, [queryClient, router]);

  const me = query.data ?? null;

  const can = React.useCallback(
    (section: string) => Boolean(me?.nav.includes(section)),
    [me],
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      me,
      isLoading: query.isLoading,
      isResolved: !query.isLoading && (query.isFetched || isPublic(pathname)),
      needsMfa,
      failure,
      role: me?.role ?? null,
      can,
      refresh,
      signOut,
    }),
    [
      me,
      query.isLoading,
      query.isFetched,
      pathname,
      needsMfa,
      failure,
      can,
      refresh,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Gate for authenticated pages.
 *
 * Renders nothing until the session is resolved, so a protected page never
 * flashes its contents before the redirect - a flash of a project list is a
 * disclosure, however brief.
 */
export function RequireAuth({
  children,
  roles,
  fallback,
  failed,
}: {
  children: React.ReactNode;
  roles?: Role[];
  fallback?: React.ReactNode;
  /** In place of everything, while who is signed in cannot be asked. */
  failed: (error: ApiError) => React.ReactNode;
}) {
  const { me, isResolved, needsMfa, failure, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (!isResolved) return;
    // A partial staff session - password accepted, second factor outstanding -
    // can only be completed on the staff console. This portal has no verify
    // step, because nobody who belongs here has a password.
    if (needsMfa) {
      // An absolute URL on another origin, so `router` is the wrong tool.
      const verify = new URL("/sign-in/verify", config.staffPortalUrl);
      window.location.replace(verify.toString());
      return;
    }
    if (!me && !failure) {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    }
  }, [isResolved, me, needsMfa, failure, router, pathname]);

  if (isResolved && !me && failure) return <>{failed(failure)}</>;

  if (!isResolved || !me) return <>{fallback ?? null}</>;

  // The session cookie is shared with the staff console when both run on the
  // same host, so a DPO who signed in there and opened this portal arrives
  // signed in. Nothing here is for her; say where she belongs.
  if (me.role !== "data_subject") {
    return (
      <div className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-lg font-semibold">This portal is for data principals</h1>
        <p className="mt-2 text-sm text-text-muted">
          You are signed in as {me.full_name}, a staff account. Your console is a separate
          site.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={config.staffPortalUrl}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
          >
            Go to the staff console
          </a>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (roles && !roles.includes(me.role)) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="text-lg font-semibold">Not available to your role</h1>
        <p className="mt-2 text-sm text-text-muted">
          You are signed in as {me.full_name}. This area is restricted, and the attempt has
          been recorded in the audit trail.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* A member of staff is also a data principal, and this is her signed in
          as one. The session acts as a data principal and nothing more - which
          is what makes a code to a staff mailbox the right strength here - so
          say so, and say where the console is. */}
      {me.account_role !== "data_subject" && (
        <div role="status" className="staff-note px-4 py-1.5 text-center text-xs">
          {me.account_role === "breach_holder"
            ? "You are signed in as a data principal. Only your own consents, requests and rights are here; your breach ticket is on the console, a separate site."
            : "You are signed in with your staff account, as a data principal. Only your own consents, requests and rights are here; your console is a separate site."}
        </div>
      )}
      {children}
    </>
  );
}
