// LanguageBadges — small chips showing what languages a provider speaks.
// Looks up labels from the shared LANG_OPTIONS so the marketplace and the
// translation menu use one source of truth.

import { LANG_OPTIONS } from "@/lib/data";

export function LanguageBadges({ languages }: { languages: string[] }) {
  if (languages.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {languages.map((code) => {
        const known = LANG_OPTIONS.find((l) => l.code === code);
        return (
          <span
            key={code}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              background: "#F2F4F6",
              color: "#4A5568",
              fontSize: 11,
              fontWeight: 600,
              padding: "3px 9px",
              borderRadius: 999,
            }}
          >
            {known ? (
              <>
                <span>{known.flag}</span>
                <span>{known.label}</span>
              </>
            ) : (
              <span>{code}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}
