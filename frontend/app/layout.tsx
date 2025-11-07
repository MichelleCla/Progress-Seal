import "./globals.css";
import "./polyfills";

export const metadata = {
  title: "ProgressSeal - Encrypted Progress Tracking",
  description: "Secure progress tracking with fully homomorphic encryption on the blockchain",
};

// Root layout component for the application

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>{children}</body>
    </html>
  );
}


