import React from 'react';
import { Link } from 'react-router-dom';
import type { GuidanceLink } from '@/lib/guidanceAgentApi';

interface GuidanceMessageContentProps {
  content: string;
  links?: GuidanceLink[];
  onNavigate?: () => void;
}

/** Render guide reply text with bullets, bold, and inline [label](/path) links. */
export function GuidanceMessageContent({
  content,
  links = [],
  onNavigate,
}: GuidanceMessageContentProps) {
  const renderInline = (text: string, keyPrefix: string) => {
    const parts: React.ReactNode[] = [];
    const regex = /(\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\))/g;
    let last = 0;
    let match: RegExpExecArray | null;
    let i = 0;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > last) {
        parts.push(text.slice(last, match.index));
      }
      if (match[2]) {
        parts.push(
          <strong key={`${keyPrefix}-b-${i}`} className="font-semibold">
            {match[2]}
          </strong>
        );
      } else if (match[3] && match[4]) {
        const path = match[4];
        const isHash = path.includes('#');
        if (isHash) {
          parts.push(
            <a
              key={`${keyPrefix}-a-${i}`}
              href={path}
              className="text-primary font-semibold underline underline-offset-2 hover:opacity-80"
              onClick={onNavigate}
            >
              {match[3]}
            </a>
          );
        } else {
          parts.push(
            <Link
              key={`${keyPrefix}-l-${i}`}
              to={path}
              className="text-primary font-semibold underline underline-offset-2 hover:opacity-80"
              onClick={onNavigate}
            >
              {match[3]}
            </Link>
          );
        }
      }
      last = match.index + match[0].length;
      i++;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  };

  const lines = content.split('\n');

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-foreground">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith('•')) {
          return (
            <p key={idx} className="flex gap-2 items-start">
              <span className="text-primary shrink-0 font-bold">•</span>
              <span>{renderInline(trimmed.slice(1).trim(), `ln-${idx}`)}</span>
            </p>
          );
        }
        return (
          <p key={idx}>{renderInline(trimmed, `ln-${idx}`)}</p>
        );
      })}

      {links.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-2">
          {links.map((link) => (
              <Link
                key={link.path + link.label}
                to={link.path}
                onClick={onNavigate}
                className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition"
              >
                {link.label} →
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}
