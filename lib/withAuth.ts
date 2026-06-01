import type { GetServerSideProps, GetServerSidePropsContext, GetServerSidePropsResult } from "next";
import type { Session } from "next-auth";
import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";

type AuthedContext = GetServerSidePropsContext & { session: Session };

type AuthedGetServerSideProps<P> = (
  ctx: AuthedContext,
) => Promise<GetServerSidePropsResult<P>> | GetServerSidePropsResult<P>;

export interface WithAuthOptions {
  /** If set, the wrapper redirects when `session.user.role` is not in this list. */
  roles?: Role[];
  /** Where to send unauthenticated users. Defaults to /login with a callbackUrl. */
  loginPath?: string;
  /** Where to send users that fail the role check. Defaults to /dashboard. */
  forbiddenPath?: string;
}

/**
 * Wrap a page's getServerSideProps so it only runs for authenticated users
 * (optionally restricted by role). The wrapped getter receives `ctx.session`,
 * and every gated page automatically gets `props.session` so `SessionProvider`
 * in _app.tsx can hydrate without a client-side fetch.
 *
 * @example
 *   export const getServerSideProps = withAuth({ roles: ["admin", "super_admin"] }, async (ctx) => {
 *     return { props: { user: ctx.session.user } };
 *   });
 */
export function withAuth<P extends Record<string, unknown> = Record<string, unknown>>(
  optionsOrGetter?: WithAuthOptions | AuthedGetServerSideProps<P>,
  maybeGetter?: AuthedGetServerSideProps<P>,
): GetServerSideProps<P> {
  const options: WithAuthOptions =
    typeof optionsOrGetter === "function" || !optionsOrGetter ? {} : optionsOrGetter;
  const getter: AuthedGetServerSideProps<P> | undefined =
    typeof optionsOrGetter === "function" ? optionsOrGetter : maybeGetter;

  return async (ctx) => {
    const session = await auth(ctx);

    if (!session?.user) {
      const loginPath = options.loginPath ?? "/login";
      const callbackUrl = encodeURIComponent(ctx.resolvedUrl);
      return {
        redirect: {
          destination: `${loginPath}?callbackUrl=${callbackUrl}`,
          permanent: false,
        },
      };
    }

    if (options.roles && !options.roles.includes(session.user.role)) {
      return {
        redirect: {
          destination: options.forbiddenPath ?? "/dashboard",
          permanent: false,
        },
      };
    }

    if (!getter) {
      return { props: { session } as unknown as P };
    }

    const result = await getter({ ...ctx, session });
    if ("props" in result) {
      const props = await result.props;
      return { ...result, props: { ...(props as object), session } as unknown as P };
    }
    return result;
  };
}
