import { parseStationName } from '../util/station-name';

/**
 * Renders a station name inside an SVG `<text>` element, turning `^{...}`
 * markup (see `util/station-name`) into raised, smaller `<tspan>`s.
 *
 * Proportions follow the Guangzhou Metro Line 12 signage for
 * `Jianshe 6^{th} Road`: the superscript is 65% of the name font size with
 * its baseline raised by 0.28em, so its top roughly aligns with the top of
 * the preceding digit. The following text restores the baseline.
 *
 * Names without markup render as plain text, exactly as before, and the
 * superscript stays real text in the same `<text>` element so existing
 * `getBBox()` layout and text anchoring keep working.
 */
export default function SuperscriptText(props: { text?: string }) {
    const { text = '' } = props;
    const segments = parseStationName(text);
    if (!segments.some(segment => segment.superscript)) {
        return <>{text}</>;
    }
    return (
        <>
            {segments.map((segment, i) =>
                segment.superscript ? (
                    // dy is relative to the tspan's own (65%) font size:
                    // -0.43em here raises the baseline by 0.28em of the name.
                    <tspan key={i} fontSize="65%" dy="-0.43em">
                        {segment.text}
                    </tspan>
                ) : (
                    <tspan key={i} dy={segments[i - 1]?.superscript ? '0.28em' : undefined}>
                        {segment.text}
                    </tspan>
                )
            )}
        </>
    );
}
