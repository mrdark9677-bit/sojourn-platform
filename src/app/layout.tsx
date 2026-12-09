import type { Metadata } from "next";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/inter/300.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "./globals.css";
import { SojournProvider } from "@/components/SojournProvider";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "SOJOURN — One Membership. Many Stays. One Familiar Experience.",
  description:
    "An AI-powered luxury hospitality membership ecosystem uniting exceptional sanctuaries through personal recognition, continuity, and intelligent concierge service.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-[#080808] text-[#F2F0E9] antialiased">
        <SojournProvider>
          <AppShell>{children}</AppShell>
        </SojournProvider>
      </body>
    </html>
  );
}
