import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "AI Vision Platform",
    description: "Real-time Object Recognition & Advice",
    viewport: "width=device-width, initial-scale=1, maximum-scale=1",
    manifest: "/manifest.json",
    themeColor: "#000000",
};

import ClientLayout from "../components/ClientLayout";

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className="dark">
            <body className={inter.className}>
                <ClientLayout>
                    {children}
                </ClientLayout>
            </body>
        </html>
    );
}
