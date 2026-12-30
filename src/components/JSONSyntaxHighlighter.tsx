import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ChevronDown, ChevronUp, X} from 'lucide-react';
import {SearchField} from './ui';

export interface JSONSyntaxHighlighterProps {
    id: string;
    json: unknown;
}

type TokenKind = 'key' | 'string' | 'number' | 'literal' | 'punctuation';

interface Token {
    text: string;
    kind: TokenKind;
    start: number;
    end: number;
}

interface LineMatch {
    start: number;
    end: number;
    index: number;
}

interface Piece {
    text: string;
    kind: TokenKind;
    matchIndex: number | null;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
    key: 'json-key',
    string: 'json-string',
    number: 'json-number',
    literal: 'json-literal',
    punctuation: 'json-punctuation',
};

const TOKEN_RE = /("(?:\\.|[^"\\])*")|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function tokenizeLine(line: string): Token[] {
    const tokens: Token[] = [];
    let lastIndex = 0;
    TOKEN_RE.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = TOKEN_RE.exec(line)) !== null) {
        if (match.index > lastIndex) {
            tokens.push({
                text: line.slice(lastIndex, match.index),
                kind: 'punctuation',
                start: lastIndex,
                end: match.index,
            });
        }

        const text = match[0];
        let kind: TokenKind;

        if (text.startsWith('"')) {
            const rest = line.slice(match.index + text.length);
            kind = /^\s*:/.test(rest) ? 'key' : 'string';
        } else if (text === 'true' || text === 'false' || text === 'null') {
            kind = 'literal';
        } else {
            kind = 'number';
        }

        tokens.push({
            text,
            kind,
            start: match.index,
            end: match.index + text.length,
        });
        lastIndex = match.index + text.length;
    }

    if (lastIndex < line.length) {
        tokens.push({
            text: line.slice(lastIndex),
            kind: 'punctuation',
            start: lastIndex,
            end: line.length,
        });
    }

    return tokens;
}

function findMatches(lines: string[], query: string): LineMatch[][] {
    if (!query) {
        return lines.map(() => []);
    }

    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'gi');
    let matchIndex = 0;

    return lines.map((line) => {
        const matches: LineMatch[] = [];
        pattern.lastIndex = 0;

        let match: RegExpExecArray | null;
        while ((match = pattern.exec(line)) !== null) {
            matches.push({
                start: match.index,
                end: match.index + match[0].length,
                index: matchIndex++,
            });
        }

        return matches;
    });
}

function splitTokenByMatches(token: Token, matches: LineMatch[]): Piece[] {
    if (matches.length === 0) {
        return [{text: token.text, kind: token.kind, matchIndex: null}];
    }

    const pieces: Piece[] = [];
    let cursor = token.start;

    for (const match of matches) {
        if (match.end <= token.start) {
            continue;
        }
        if (match.start >= token.end) {
            break;
        }

        const overlapStart = Math.max(match.start, token.start);
        const overlapEnd = Math.min(match.end, token.end);

        if (overlapStart > cursor) {
            pieces.push({
                text: token.text.slice(cursor - token.start, overlapStart - token.start),
                kind: token.kind,
                matchIndex: null,
            });
        }

        if (overlapEnd > overlapStart) {
            pieces.push({
                text: token.text.slice(overlapStart - token.start, overlapEnd - token.start),
                kind: token.kind,
                matchIndex: match.index,
            });
        }

        cursor = Math.max(cursor, overlapEnd);
    }

    if (cursor < token.end) {
        pieces.push({
            text: token.text.slice(cursor - token.start),
            kind: token.kind,
            matchIndex: null,
        });
    }

    return pieces;
}

function formatJson(value: unknown): string {
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) {
            return '';
        }
        try {
            return JSON.stringify(JSON.parse(trimmed), null, 2);
        } catch {
            return value;
        }
    }

    try {
        return JSON.stringify(value, null, 2) ?? '';
    } catch {
        return String(value);
    }
}

const toolbarButton =
    'inline-flex size-8 items-center justify-center rounded-md text-base-content/55 transition hover:bg-base-300/60 hover:text-base-content disabled:pointer-events-none disabled:opacity-35';

export default function JSONSyntaxHighlighter({json}: JSONSyntaxHighlighterProps) {
    const [query, setQuery] = useState('');
    const [activeMatch, setActiveMatch] = useState(-1);
    const scrollRef = useRef<HTMLDivElement>(null);

    const text = useMemo(() => formatJson(json), [json]);
    const lines = useMemo(() => text.split('\n'), [text]);
    const tokensByLine = useMemo(() => lines.map(tokenizeLine), [lines]);
    const matchesByLine = useMemo(() => findMatches(lines, query), [lines, query]);
    const totalMatches = useMemo(
        () => matchesByLine.reduce((total, matches) => total + matches.length, 0),
        [matchesByLine],
    );

    const piecesByLine = useMemo(
        () =>
            tokensByLine.map((tokens, lineIndex) => {
                const matches = matchesByLine[lineIndex] ?? [];
                return tokens.flatMap((token) => splitTokenByMatches(token, matches));
            }),
        [tokensByLine, matchesByLine],
    );

    // Reset search when the inspected content changes.
    useEffect(() => {
        setQuery('');
    }, [text]);

    // Start from the first match whenever the query or results change.
    useEffect(() => {
        setActiveMatch(totalMatches > 0 ? 0 : -1);
    }, [matchesByLine, totalMatches]);

    useEffect(() => {
        if (activeMatch < 0 || !scrollRef.current) {
            return;
        }

        const container = scrollRef.current;
        const active = container.querySelector<HTMLElement>('[data-active-match="true"]');
        if (!active) {
            return;
        }

        const activeRect = active.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        if (
            activeRect.top < containerRect.top + 16 ||
            activeRect.bottom > containerRect.bottom - 16
        ) {
            container.scrollTop +=
                activeRect.top -
                containerRect.top -
                (container.clientHeight - activeRect.height) / 2;
        }

        if (activeRect.left < containerRect.left || activeRect.right > containerRect.right) {
            container.scrollLeft +=
                activeRect.left -
                containerRect.left -
                (container.clientWidth - activeRect.width) / 2;
        }
    }, [activeMatch, matchesByLine]);

    const goToMatch = useCallback(
        (step: number) => {
            if (totalMatches === 0) {
                return;
            }
            setActiveMatch((current) => {
                const base = current < 0 ? 0 : current;
                return (base + step + totalMatches) % totalMatches;
            });
        },
        [totalMatches],
    );

    const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            goToMatch(event.shiftKey ? -1 : 1);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            setQuery('');
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-base-300 bg-base-200">
            <div className="flex items-center gap-2 border-b border-base-300/70 px-3 py-2">
                <div className="min-w-0 flex-1" onKeyDown={handleSearchKeyDown}>
                    <SearchField
                        value={query}
                        onChange={setQuery}
                        placeholder="Search JSON"
                        ariaLabel="Search JSON"
                    />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    {query && (
                        <span
                            className="mr-1 min-w-[76px] text-right text-[13px] tabular-nums text-base-content/50"
                            aria-live="polite"
                        >
                            {totalMatches > 0
                                ? `${Math.max(activeMatch, 0) + 1} / ${totalMatches}`
                                : 'No matches'}
                        </span>
                    )}
                    <button
                        type="button"
                        className={toolbarButton}
                        aria-label="Previous match"
                        title="Previous match (Shift+Enter)"
                        disabled={totalMatches === 0}
                        onClick={() => goToMatch(-1)}
                    >
                        <ChevronUp className="size-4" />
                    </button>
                    <button
                        type="button"
                        className={toolbarButton}
                        aria-label="Next match"
                        title="Next match (Enter)"
                        disabled={totalMatches === 0}
                        onClick={() => goToMatch(1)}
                    >
                        <ChevronDown className="size-4" />
                    </button>
                    {query && (
                        <button
                            type="button"
                            className={toolbarButton}
                            aria-label="Clear search"
                            title="Clear search (Esc)"
                            onClick={() => setQuery('')}
                        >
                            <X className="size-4" />
                        </button>
                    )}
                </div>
            </div>
            <div
                ref={scrollRef}
                className="json-code min-h-0 flex-1 overflow-auto p-4 font-mono text-[13px] leading-[1.65] text-base-content"
            >
                <pre className="m-0 whitespace-pre font-mono">
                    <code className="font-mono">
                        {piecesByLine.map((pieces, lineIndex) => (
                            <React.Fragment key={lineIndex}>
                                {pieces.map((piece, pieceIndex) => {
                                    const isActive = piece.matchIndex === activeMatch && piece.matchIndex !== null;
                                    const className = `${TOKEN_CLASS[piece.kind]} ${
                                        piece.matchIndex !== null ? (isActive ? 'json-match json-match-active' : 'json-match') : ''
                                    }`.trim();

                                    if (piece.matchIndex !== null) {
                                        return (
                                            <mark
                                                key={pieceIndex}
                                                className={className}
                                                data-active-match={isActive ? 'true' : undefined}
                                            >
                                                {piece.text}
                                            </mark>
                                        );
                                    }

                                    return (
                                        <span key={pieceIndex} className={className}>
                                            {piece.text}
                                        </span>
                                    );
                                })}
                                {lineIndex < piecesByLine.length - 1 ? '\n' : null}
                            </React.Fragment>
                        ))}
                    </code>
                </pre>
            </div>
        </div>
    );
}
