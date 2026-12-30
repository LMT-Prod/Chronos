import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "sonner";
import "./globals.css";

const metadataBase = new URL(
  /^https?:\/\//.test(process.env.APP_URL || "")
    ? process.env.APP_URL!
    : "http://localhost:3000",
);

export const metadata: Metadata = {
  metadataBase,
  title: "Chronos By LMT Media",
  description:
    "L’espace de préparation de votre équipe podcast : émissions, disponibilités, tâches et rappels.",
  icons: {
    icon: [
      {
        url: "/branding/lmt-logo.png",
        type: "image/png",
        sizes: "1150x499",
      },
    ],
    apple: [
      {
        url: "/branding/lmt-logo.png",
        type: "image/png",
        sizes: "1150x499",
      },
    ],
  },
  openGraph: {
    title: "Chronos By LMT Media",
    description:
      "L’espace de préparation de votre équipe podcast : émissions, disponibilités, tâches et rappels.",
    images: [
      {
        url: "/branding/lmt-logo.png",
        width: 1150,
        height: 499,
        alt: "Logo LMT Media",
        type: "image/png",
      },
    ],
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={GeistSans.variable}>
      <body>
        {children}
        <Toaster
          theme="dark"
          richColors
          closeButton
          position="bottom-right"
          mobileOffset={{ bottom: "5.5rem", right: "1rem", left: "1rem" }}
          toastOptions={{ closeButtonAriaLabel: "Fermer la notification" }}
        />
      </body>
    </html>
  );
}
