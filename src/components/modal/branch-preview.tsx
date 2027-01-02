import { Paper, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { MdClose, MdLink } from 'react-icons/md';
import classes from './branch-preview.module.css';
import { PreviewNodeView } from './preview-node';

export type BranchPreviewMode = 'branch-upper' | 'branch-lower';

export interface BranchPreviewData {
    mode: BranchPreviewMode;
    fromLines: string[];
    toLines: string[];
    /** Stations between the ends on the main line, collapsed when many. */
    middle: { kind: 'adjacent' } | { kind: 'single'; lines: string[] } | { kind: 'collapsed'; count: number };
    /** Main line continues beyond the from/to ends, out of preview scope. */
    dashedBefore: boolean;
    dashedAfter: boolean;
    /** Branch has its own terminus at the line start/end instead of connecting. */
    branchStartIsTerminus: boolean;
    branchEndIsTerminus: boolean;
    /** Middle of the branch row: a new station, existing station(s), or none. */
    branchMiddle:
        | { kind: 'new' }
        | { kind: 'single'; lines: string[] }
        | { kind: 'collapsed'; count: number }
        | { kind: 'none' };
    /** Existing branch end station shown explicitly in the branch row. */
    branchStartLines?: string[];
    branchEndLines?: string[];
    /**
     * Marker on the connector that is being connected/disconnected. When set,
     * the branch is existing (grey) and only the impacted connector segment
     * is highlighted: teal for connect, red for disconnect.
     */
    badge?: { side: 'left' | 'right'; kind: 'connect' | 'disconnect' };
    /** Section colours; colour follows the station group in swap preview. */
    mainColour?: string;
    branchColour?: string;
    /**
     * Detailed inner stations (swap preview): first/last inner station of
     * each row shown explicitly in a 5-column diagram, middle collapsed.
     */
    mainStartLines?: string[];
    mainEndLines?: string[];
    detailed?: boolean;
    /**
     * Junction delete preview: the middle main node is the branching station
     * being deleted (red cross), and the branch neighbour in branchMiddle
     * connects vertically into it. The branch continues dashed in
     * branchDirection (left for a converge station, right for diverge).
     */
    junction?: { branchDirection: 'left' | 'right' };
}

interface BranchPreviewProps {
    /** Preview data, or null to show the placeholder. */
    data: BranchPreviewData | null;
    placeholder: string;
}

/**
 * Two-row branch diagram shared by the new branch modal and the
 * connect/disconnect cards. Between existing stations the branch bypasses
 * the main line, turning out of each end at a rounded right angle. When the
 * branch starts at the line start or ends at the line end, that end is the
 * branch's own terminus node instead. Connect/disconnect markers sit on the
 * changed connector: a link icon for connect, a cross for disconnect.
 */
export default function BranchPreview(props: BranchPreviewProps) {
    const { data, placeholder } = props;
    const { t } = useTranslation();

    if (!data) {
        return (
            <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
                <Text size="sm" c="dimmed" ta="center">
                    {placeholder}
                </Text>
            </Paper>
        );
    }

    const {
        mode,
        fromLines,
        toLines,
        middle,
        dashedBefore,
        dashedAfter,
        branchStartIsTerminus,
        branchEndIsTerminus,
        branchMiddle,
        branchStartLines,
        branchEndLines,
        badge,
        mainColour,
        branchColour,
        mainStartLines,
        mainEndLines,
        detailed,
        junction,
    } = data;
    const isUpper = mode === 'branch-upper';
    const mainRow = isUpper ? 2 : 1;
    const secondRow = isUpper ? 1 : 2;
    const mainLabelPosition = isUpper ? 'below' : 'above';
    const branchLabelPosition = isUpper ? 'above' : 'below';
    // Single SVG for both lines: main line + edited branch line, nothing else.
    // viewBox units: x 0-600 (node columns at 100/300/500). The SVG spans
    // only the two dot rows (see CSS), so y centres are 13 and 51 exactly,
    // independent of label height.
    const yMain = isUpper ? 51 : 13;
    const yBranch = isUpper ? 13 : 51;
    const corner = isUpper ? 12 : -12;
    const grey = 'var(--mantine-color-gray-4)';
    const teal = 'var(--mantine-primary-color-filled)';
    const impacted = badge?.kind === 'disconnect' ? 'var(--mantine-color-red-6)' : teal;
    const xRight = detailed ? 900 : 500;
    const leftTurn = (xEnd: number) =>
        `M 100 ${yMain} L 100 ${yBranch + corner} Q 100 ${yBranch} 112 ${yBranch} L ${xEnd} ${yBranch}`;
    const rightTurn = (xStart: number) =>
        `M ${xStart} ${yBranch} L ${xRight - 12} ${yBranch} Q ${xRight} ${yBranch} ${xRight} ${yBranch + corner} L ${xRight} ${yMain}`;
    // Impacted segment runs node to node: to the explicit branch end station,
    // which sits at 1/3 (or 2/3) with a collapsed rest, or mid-branch alone.
    const explicitX = branchMiddle.kind === 'none' ? 300 : badge?.side === 'left' ? 200 : 400;
    const branchSegments: { d: string; stroke: string; dashed?: boolean }[] = junction
        ? [
              { d: `M 300 ${yMain} L 300 ${yBranch}`, stroke: 'var(--mantine-color-red-6)' },
              {
                  d:
                      junction.branchDirection === 'left'
                          ? `M 0 ${yBranch} L 300 ${yBranch}`
                          : `M 300 ${yBranch} L 600 ${yBranch}`,
                  stroke: grey,
                  dashed: true,
              },
              // Dashed reconnect: after deletion the branch joins the next
              // (converge) or previous (diverge) main-line station.
              {
                  d:
                      junction.branchDirection === 'left'
                          ? `M 300 ${yBranch} L 488 ${yBranch} Q 500 ${yBranch} 500 ${yBranch + corner} L 500 ${yMain}`
                          : `M 300 ${yBranch} L 112 ${yBranch} Q 100 ${yBranch} 100 ${yBranch + corner} L 100 ${yMain}`,
                  stroke: teal,
                  dashed: true,
              },
          ]
        : badge
          ? badge.side === 'left'
              ? [
                    { d: leftTurn(explicitX), stroke: impacted, dashed: badge.kind === 'disconnect' },
                    { d: rightTurn(explicitX), stroke: grey },
                ]
              : [
                    { d: leftTurn(explicitX), stroke: grey },
                    { d: rightTurn(explicitX), stroke: impacted, dashed: badge.kind === 'disconnect' },
                ]
          : [
                {
                    d: branchStartIsTerminus
                        ? rightTurn(100)
                        : branchEndIsTerminus
                          ? leftTurn(xRight)
                          : `${leftTurn(300)} ${rightTurn(300).replace(/^M 300/, 'L 300')}`,
                    stroke: branchColour ?? teal,
                },
            ];
    const mainSegments: { d: string; dashed?: boolean }[] = [
        ...(dashedBefore ? [{ d: `M 0 ${yMain} L 100 ${yMain}`, dashed: true }] : []),
        { d: `M 100 ${yMain} L ${xRight} ${yMain}` },
        ...(dashedAfter ? [{ d: `M ${xRight} ${yMain} L ${detailed ? 1000 : 600} ${yMain}`, dashed: true }] : []),
    ];
    // Branch stations sit evenly along the branch line, never in the corner:
    // explicit end + collapsed rest at 1/3 and 2/3 of the branch segment.
    const hasBranchMiddle = branchMiddle.kind !== 'none';
    const branchShift = badge ? (hasBranchMiddle ? '50%' : '100%') : undefined;
    const shiftStyle = (direction: 1 | -1) =>
        badge ? { transform: `translateX(${direction > 0 ? '' : '-'}${branchShift})` } : undefined;

    return (
        <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
            <div
                className={classes.diagram}
                style={detailed ? { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' } : undefined}
            >
                <svg
                    className={classes.lines}
                    viewBox={`0 0 ${detailed ? 1000 : 600} 64`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    {mainSegments.map((seg, i) => (
                        <path
                            key={`main-${i}`}
                            d={seg.d}
                            fill="none"
                            stroke={seg.dashed ? grey : (mainColour ?? grey)}
                            strokeWidth={2}
                            strokeDasharray={seg.dashed ? '4 4' : undefined}
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                    {branchSegments.map((seg, i) => (
                        <path
                            key={`branch-${i}`}
                            d={seg.d}
                            fill="none"
                            stroke={seg.stroke}
                            strokeWidth={2}
                            strokeDasharray={seg.dashed ? '4 4' : undefined}
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                </svg>
                {badge && (
                    <span
                        className={`${classes.badge} ${badge.kind === 'connect' ? classes['badge-connect'] : classes['badge-disconnect']} ${badge.side === 'left' ? classes['badge-left'] : classes['badge-right']}`}
                        aria-label={badge.kind}
                        role="img"
                    >
                        {badge.kind === 'connect' ? <MdLink size={18} /> : <MdClose size={18} />}
                    </span>
                )}

                <div className={classes.cell} style={{ gridColumn: 1, gridRow: mainRow }}>
                    <PreviewNodeView
                        lines={fromLines}
                        kind="existing"
                        labelPosition={mainLabelPosition}
                        colour={detailed && branchStartIsTerminus ? mainColour : undefined}
                    />
                </div>
                {detailed && mainStartLines && (
                    <div className={classes.cell} style={{ gridColumn: 2, gridRow: mainRow }}>
                        <PreviewNodeView
                            lines={mainStartLines}
                            kind="existing"
                            labelPosition={mainLabelPosition}
                            colour={mainColour}
                        />
                    </div>
                )}
                <div className={classes.cell} style={{ gridColumn: detailed ? 3 : 2, gridRow: mainRow }}>
                    {middle.kind === 'single' && (
                        <PreviewNodeView
                            lines={middle.lines}
                            kind={junction ? 'delete' : detailed ? 'existing' : 'context'}
                            labelPosition={mainLabelPosition}
                            colour={mainColour}
                        />
                    )}
                    {middle.kind === 'collapsed' && (
                        <PreviewNodeView
                            lines={[`×${middle.count}`]}
                            kind="context"
                            labelPosition={mainLabelPosition}
                            colour={mainColour}
                        />
                    )}
                </div>
                {detailed && mainEndLines && (
                    <div className={classes.cell} style={{ gridColumn: 4, gridRow: mainRow }}>
                        <PreviewNodeView
                            lines={mainEndLines}
                            kind="existing"
                            labelPosition={mainLabelPosition}
                            colour={mainColour}
                        />
                    </div>
                )}
                <div className={classes.cell} style={{ gridColumn: detailed ? 5 : 3, gridRow: mainRow }}>
                    <PreviewNodeView
                        lines={toLines}
                        kind="existing"
                        labelPosition={mainLabelPosition}
                        colour={detailed && branchEndIsTerminus ? mainColour : undefined}
                    />
                </div>

                {branchStartIsTerminus && (
                    <div className={classes.cell} style={{ gridColumn: 1, gridRow: secondRow }}>
                        <PreviewNodeView
                            lines={[t('AddStationModal.lineStart')]}
                            kind="terminus"
                            labelPosition={branchLabelPosition}
                            colour={branchColour}
                        />
                    </div>
                )}
                {branchStartLines && (
                    <div
                        className={classes.cell}
                        style={{
                            gridColumn: detailed ? 2 : 1,
                            gridRow: secondRow,
                            ...(!detailed ? shiftStyle(1) : {}),
                        }}
                    >
                        <PreviewNodeView
                            lines={branchStartLines}
                            kind="existing"
                            labelPosition={branchLabelPosition}
                            colour={branchColour}
                        />
                    </div>
                )}
                <div
                    className={classes.cell}
                    style={{
                        gridColumn: detailed ? 3 : 2,
                        gridRow: secondRow,
                        ...(badge && hasBranchMiddle ? shiftStyle(badge.side === 'left' ? 1 : -1) : {}),
                    }}
                >
                    {branchMiddle.kind === 'new' && (
                        <PreviewNodeView
                            lines={[t('AddStationModal.newStation')]}
                            kind="new"
                            labelPosition={branchLabelPosition}
                        />
                    )}
                    {branchMiddle.kind === 'single' && (
                        <PreviewNodeView
                            lines={branchMiddle.lines}
                            kind="existing"
                            labelPosition={branchLabelPosition}
                            colour={branchColour}
                        />
                    )}
                    {branchMiddle.kind === 'collapsed' && (
                        <PreviewNodeView
                            lines={[`×${branchMiddle.count}`]}
                            kind="context"
                            labelPosition={branchLabelPosition}
                            colour={branchColour}
                        />
                    )}
                </div>
                {branchEndLines && (
                    <div
                        className={classes.cell}
                        style={{
                            gridColumn: detailed ? 4 : 3,
                            gridRow: secondRow,
                            ...(!detailed ? shiftStyle(-1) : {}),
                        }}
                    >
                        <PreviewNodeView
                            lines={branchEndLines}
                            kind="existing"
                            labelPosition={branchLabelPosition}
                            colour={branchColour}
                        />
                    </div>
                )}
                {branchEndIsTerminus && (
                    <div className={classes.cell} style={{ gridColumn: detailed ? 5 : 3, gridRow: secondRow }}>
                        <PreviewNodeView
                            lines={[t('AddStationModal.lineEnd')]}
                            kind="terminus"
                            labelPosition={branchLabelPosition}
                            colour={branchColour}
                        />
                    </div>
                )}
            </div>
        </Paper>
    );
}
