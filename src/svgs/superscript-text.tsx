import { RmgStyle } from '../constants/constants';
import { useRootSelector } from '../redux';
import { parseStationName } from '../util/station-name';

/**
 * Superscript baseline raise (em of the name font size) by style and
 * script. GZMTR/MTR names sit on `dominant-baseline: central` (zh) /
 * `middle` (en), where a smaller tspan lands higher in Chromium, so the
 * raise is reduced; SHMetro/Shanghai Suburban names are alphabetic and
 * take the full raise. See AGENTS.md, "Dominant baseline and text
 * positioning", for the measurements behind these numbers.
 */
const RAISE: Record<RmgStyle, { zh: number; en: number }> = {
    [RmgStyle.GZMTR]: { zh: 0.16, en: 0.19 },
    [RmgStyle.MTR]: { zh: 0.16, en: 0.19 },
    [RmgStyle.SHMetro]: { zh: 0.28, en: 0.28 },
    [RmgStyle.SHSuburbanRailway]: { zh: 0.28, en: 0.28 },
};

// WebKit does not recompute the central/middle shift for a smaller tspan
// (and ignores an alphabetic pin), so it needs this much extra raise on
// GZMTR/MTR to match the alphabetic styles. Verified in Safari iOS (#860).
const WEBKIT_EXTRA_RAISE = 0.08;

let recomputesBaselineShift: boolean | undefined;

/** Whether this engine recomputes the baseline shift for a smaller tspan. */
const engineRecomputesBaselineShift = (): boolean => {
    if (recomputesBaselineShift !== undefined) return recomputesBaselineShift;
    const isWebKit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|jsdom/.test(navigator.userAgent);
    if (isWebKit) {
        recomputesBaselineShift = false;
        return recomputesBaselineShift;
    }
    recomputesBaselineShift = true;
    try {
        // Probe: 65% tspan under `middle` at dy=-0.29em; its `h` bottom
        // sits ~0.35em above the digit bottom if the shift is recomputed,
        // ~0.20em if not.
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '200');
        svg.setAttribute('height', '200');
        svg.style.position = 'fixed';
        svg.style.left = '-1000px';
        svg.style.top = '0';
        svg.style.pointerEvents = 'none';
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('font-size', '100');
        text.setAttribute('dominant-baseline', 'middle');
        text.setAttribute('y', '100');
        text.textContent = '6';
        const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        tspan.setAttribute('font-size', '65%');
        tspan.setAttribute('dy', '-0.29em');
        tspan.textContent = 'th';
        text.appendChild(tspan);
        svg.appendChild(text);
        document.body.appendChild(svg);
        const digit = text.getExtentOfChar(0);
        const h = text.getExtentOfChar(2);
        recomputesBaselineShift = (digit.y + digit.height - (h.y + h.height)) / 100 > 0.28;
        svg.remove();
    } catch {
        // Keep the default (tests, SSR).
    }
    return recomputesBaselineShift;
};

/**
 * Renders a station name inside an SVG `<text>`, turning `^{...}` markup
 * (see `util/station-name`) into 65%-size raised `<tspan>`s, following
 * the Guangzhou Line 12 signage proportions for `Jianshe 6^{th} Road`.
 * Names without markup render as plain text, exactly as before.
 */
export default function SuperscriptText(props: { text?: string }) {
    const { text = '' } = props;
    const style = useRootSelector(state => state.param.style);
    const segments = parseStationName(text);
    if (!segments.some(segment => segment.superscript)) {
        return <>{text}</>;
    }
    // Han characters mark Chinese text, matching the zh/en name classes.
    const isChinese = /\p{Script=Han}/u.test(text);
    let raise = RAISE[style][isChinese ? 'zh' : 'en'];
    if ((style === RmgStyle.GZMTR || style === RmgStyle.MTR) && !engineRecomputesBaselineShift()) {
        raise += WEBKIT_EXTRA_RAISE;
    }
    return (
        <>
            {segments.map((segment, i) =>
                segment.superscript ? (
                    // dy is relative to the tspan's own (65%) font size.
                    <tspan key={i} fontSize="65%" dy={`${(-raise / 0.65).toFixed(2)}em`}>
                        {segment.text}
                    </tspan>
                ) : (
                    <tspan key={i} dy={segments[i - 1]?.superscript ? `${raise.toFixed(2)}em` : undefined}>
                        {segment.text}
                    </tspan>
                )
            )}
        </>
    );
}
