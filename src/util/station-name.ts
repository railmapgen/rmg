import type { Translation } from '@railmapgen/rmg-translate';

/**
 * Superscript markup in station names.
 *
 * Some signage raises part of a station name, e.g. Guangzhou Metro Line 12
 * shows 建设六马路 as `Jianshe 6` with a raised, smaller `th`, then `Road`.
 * Users write that as `Jianshe 6^{th} Road` in the existing name string, so
 * no param schema change is needed. The content of `^{...}` is free text (not
 * only ordinal suffixes like `st`/`nd`/`rd`/`th`) and a name may contain
 * several of them, in either language and in secondary names.
 *
 * The existing `\` line-break marker is separate: callers split lines first,
 * then parse each line, so a superscript never spans a line break.
 *
 * Malformed markup is kept literally instead of disappearing, so a typo is
 * visible and no text is lost: `^{}` (empty), `^{th` (unclosed) and a lone
 * `^` or `}` render as typed. There is no nesting; the first `}` closes a
 * superscript.
 */
export interface StationNameSegment {
    text: string;
    superscript: boolean;
}

export const parseStationName = (name: string): StationNameSegment[] => {
    const segments: StationNameSegment[] = [];
    const push = (text: string, superscript: boolean) => {
        if (!text) return;
        const last = segments.at(-1);
        if (last && last.superscript === superscript) {
            last.text += text;
        } else {
            segments.push({ text, superscript });
        }
    };

    let rest = name;
    while (rest) {
        const start = rest.indexOf('^{');
        if (start === -1) {
            push(rest, false);
            break;
        }
        const end = rest.indexOf('}', start + 2);
        if (end === -1 || end === start + 2) {
            // Unclosed or empty: keep the `^{` as literal text and continue
            // after it, so a later well-formed superscript still parses.
            push(rest.slice(0, start + 2), false);
            rest = rest.slice(start + 2);
            continue;
        }
        push(rest.slice(0, start), false);
        push(rest.slice(start + 2, end), true);
        rest = rest.slice(end + 1);
    }
    return segments;
};

/**
 * Station name as plain text, for UI controls, filenames and character
 * counts: superscript markup is removed (its text stays) and the `\`
 * line-break marker becomes a space, so `Guangzhou Baiyun\Railway Station`
 * reads and searches as `Guangzhou Baiyun Railway Station`. A visible marker
 * character would preserve the break position, but break position is layout,
 * not identity, and it would break natural search and copying.
 */
export const stripStationNameMarkup = (name?: string): string =>
    name
        ? parseStationName(name)
              .map(segment => segment.text)
              .join('')
              .replaceAll('\\', ' ')
              .replace(/\s+/g, ' ')
              .trim()
        : '';

/** `中文/English` plain-text label, for selectors and lists. */
export const stationNameLabel = (name?: Translation): string =>
    `${stripStationNameMarkup(name?.zh)}/${stripStationNameMarkup(name?.en)}`;
