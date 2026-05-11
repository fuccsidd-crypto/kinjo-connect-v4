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

          /* Shell — full-height positioning context; pages control their own width */
          .app-shell { min-height: 100vh; position: relative; }

          /* Marketplace layout — mobile-first, widens on tablet/desktop */
          .mkp-layout { max-width: 480px; margin: 0 auto; }
          @media (min-width: 768px) { .mkp-layout { max-width: 760px; } }
          @media (min-width: 1024px) { .mkp-layout { max-width: 1100px; } }

          /* Marketplace provider grid — single column on mobile, 2-up on desktop */
          .mkp-grid { display: flex; flex-direction: column; gap: 12px; }
          @media (min-width: 900px) {
            .mkp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
          }
        `}</style>
      </head>
      <body>
        <div className="app-shell">
          {children}
        </div>
      </body>
    </html>
  );
}
