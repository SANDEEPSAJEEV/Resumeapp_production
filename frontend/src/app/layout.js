import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "ResumeAI — AI-Powered ATS Resume Builder",
  description: "Build 100% ATS-compatible resumes with AI. Get your resume scored, optimized, and certified ATS-ready. Powered by GPT-4o and Claude.",
  keywords: "ATS resume builder, AI resume, resume optimizer, ATS score, resume scoring",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script src="https://checkout.razorpay.com/v1/checkout.js" async></script>
      </head>
      <body>
        <Navbar />
        <main>{children}</main>
      </body>
    </html>
  );
}
