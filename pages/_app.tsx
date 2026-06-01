import "@/styles/globals.css";
import type { AppProps } from "next/app";
import Head from "next/head";
import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { UIProvider } from "@/components/ui-context/UIProvider";
import { BRAND } from "@/lib/mock";

type AppPropsWithSession = AppProps<{ session?: Session | null }>;

export default function App({ Component, pageProps }: AppPropsWithSession) {
  return (
    <SessionProvider session={pageProps.session}>
      <ThemeProvider>
        <Head>
          <title>{BRAND.longName}</title>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link
            href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
            rel="stylesheet"
          />
        </Head>
        <UIProvider>
          <Component {...pageProps} />
        </UIProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
