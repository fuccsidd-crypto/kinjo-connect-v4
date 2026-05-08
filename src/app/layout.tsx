import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "近所コネクト",
  description:
    "信頼できるご近所のプロを見つけよう — 近隣住民の実名推薦と多言語対応で、安心のサービスを。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600;700;800&display=swap"
        />
        <style>{`
          * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
          html, body { margin: 0; padding: 0; }
          body {
            font-family: 'SF Pro Display', 'Noto Sans JP', -apple-system, BlinkMacSystemFont, sans-serif;
            background: #F5F6F8;
            color: #1A202C;
          }
          ::-webkit-scrollbar { display: none; }
          input::placeholder, textarea::placeholder { color: #A0AEC0; }
          @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        `}</style>
      </head>
      <body>
        <div style={{ maxWidth: 480, margin: "0 auto", minHeight: "100vh", position: "relative" }}>
          {children}
        </div>
      </body>
    </html>
  );
}
