import React from 'react';

interface QuestionTextDisplayProps {
  text: string;
  className?: string;
}

interface MatchPairRow {
  leftKey: string;
  leftText: string;
  rightText: string;
}

function parseMatchQuestion(rawText: string): {
  headerLines: string[];
  pairs: MatchPairRow[];
  footerLines: string[];
} | null {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 3) return null;

  const pairRegex = /^(\(?[அஆஇஈஉஊa-eA-E0-9]+\)?[.)]?)\s+(.+?)\s+[-–—]\s+(.+)$/;
  const headerLines: string[] = [];
  const pairs: MatchPairRow[] = [];
  const footerLines: string[] = [];

  let inPairs = false;
  for (const line of lines) {
    const m = line.match(pairRegex);
    if (m) {
      inPairs = true;
      pairs.push({
        leftKey: m[1],
        leftText: m[2].trim(),
        rightText: m[3].trim(),
      });
    } else if (!inPairs) {
      headerLines.push(line);
    } else {
      footerLines.push(line);
    }
  }

  if (pairs.length < 3) return null;
  return { headerLines, pairs, footerLines };
}

export const QuestionTextDisplay: React.FC<QuestionTextDisplayProps> = ({ text, className = '' }) => {
  const parsed = parseMatchQuestion(text || '');

  if (parsed) {
    return (
      <div className={`space-y-3 ${className}`}>
        {parsed.headerLines.length > 0 && (
          <div className="leading-relaxed break-words">
            {parsed.headerLines.join(' ')}
          </div>
        )}

        <div className="rounded-xl border border-sand-border bg-ivory/80 overflow-hidden">
          <table className="w-full text-left border-collapse text-sm sm:text-base font-medium">
            <thead>
              <tr className="bg-sand-selected/70 border-b border-sand-border text-xs uppercase tracking-wider text-espresso-secondary">
                <th className="py-2 px-3 sm:px-4 w-1/2">பட்டியல் I</th>
                <th className="py-2 px-3 sm:px-4 w-1/2 border-l border-sand-border">பட்டியல் II</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-border">
              {parsed.pairs.map((row, idx) => (
                <tr key={idx} className="hover:bg-cream/60 transition-colors">
                  <td className="py-2.5 px-3 sm:px-4 align-top break-words text-espresso">
                    <span className="font-bold mr-1.5">{row.leftKey}</span>
                    <span>{row.leftText}</span>
                  </td>
                  <td className="py-2.5 px-3 sm:px-4 align-top border-l border-sand-border break-words text-espresso">
                    {row.rightText}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {parsed.footerLines.length > 0 && (
          <div className="text-sm sm:text-base leading-relaxed break-words whitespace-pre-line">
            {parsed.footerLines.join('\n')}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`whitespace-pre-line leading-relaxed break-words ${className}`}>
      {text}
    </div>
  );
};
