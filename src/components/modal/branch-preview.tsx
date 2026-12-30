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
    const leftTurn = (xEnd: number) =>
        `M 100 ${yMain} L 100 ${yBranch + corner} Q 100 ${yBranch} 112 ${yBranch} L ${xEnd} ${yBranch}`;
    const rightTurn = (xStart: number) =>
        `M ${xStart} ${yBranch} L 488 ${yBranch} Q 500 ${yBranch} 500 ${yBranch + corner} L 500 ${yMain}`;
    // Impacted segment runs node to node: to the explicit branch end station,
    // which sits at 1/3 (or 2/3) with a collapsed rest, or mid-branch alone.
    const explicitX = branchMiddle.kind === 'none' ? 300 : badge?.side === 'left' ? 200 : 400;
    const branchSegments: { d: string; stroke: string; dashed?: boolean }[] = badge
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
                        ? leftTurn(500)
                        : `${leftTurn(300)} ${rightTurn(300).replace(/^M 300/, 'L 300')}`,
                  stroke: teal,
              },
          ];
    const mainSegments: { d: string; dashed?: boolean }[] = [
        ...(dashedBefore ? [{ d: `M 0 ${yMain} L 100 ${yMain}`, dashed: true }] : []),
        { d: `M 100 ${yMain} L 500 ${yMain}` },
        ...(dashedAfter ? [{ d: `M 500 ${yMain} L 600 ${yMain}`, dashed: true }] : []),
    ];
    // Branch stations sit evenly along the branch line, never in the corner:
    // explicit end + collapsed rest at 1/3 and 2/3 of the branch segment.
    const hasBranchMiddle = branchMiddle.kind !== 'none';
    const branchShift = badge ? (hasBranchMiddle ? '50%' : '100%') : undefined;
    const shiftStyle = (direction: 1 | -1) =>
        badge ? { transform: `translateX(${direction > 0 ? '' : '-'}${branchShift})` } : undefined;

    return (
        <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
            <div className={classes.diagram}>
                <svg className={classes.lines} viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true">
                    {mainSegments.map((seg, i) => (
                        <path
                            key={`main-${i}`}
                            d={seg.d}
                            fill="none"
                            stroke={grey}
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
                    <PreviewNodeView lines={fromLines} kind="existing" labelPosition={mainLabelPosition} />
                </div>
                <div className={classes.cell} style={{ gridColumn: 2, gridRow: mainRow }}>
                    {middle.kind === 'single' && (
                        <PreviewNodeView lines={middle.lines} kind="context" labelPosition={mainLabelPosition} />
                    )}
                    {middle.kind === 'collapsed' && (
                        <PreviewNodeView
                            lines={[`×${middle.count}`]}
                            kind="context"
                            labelPosition={mainLabelPosition}
                        />
                    )}
                </div>
                <div className={classes.cell} style={{ gridColumn: 3, gridRow: mainRow }}>
                    <PreviewNodeView lines={toLines} kind="existing" labelPosition={mainLabelPosition} />
                </div>

                {(branchStartIsTerminus || branchStartLines) && (
                    <div
                        className={classes.cell}
                        style={{ gridColumn: 1, gridRow: secondRow, ...(branchStartLines ? shiftStyle(1) : {}) }}
                    >
                        <PreviewNodeView
                            lines={branchStartLines ?? [t('AddStationModal.lineStart')]}
                            kind={branchStartLines ? 'existing' : 'terminus'}
                            labelPosition={branchLabelPosition}
                        />
                    </div>
                )}
                <div
                    className={classes.cell}
                    style={{
                        gridColumn: 2,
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
                        />
                    )}
                    {branchMiddle.kind === 'collapsed' && (
                        <PreviewNodeView
                            lines={[`×${branchMiddle.count}`]}
                            kind="context"
                            labelPosition={branchLabelPosition}
                        />
                    )}
                </div>
                {(branchEndIsTerminus || branchEndLines) && (
                    <div
                        className={classes.cell}
                        style={{ gridColumn: 3, gridRow: secondRow, ...(branchEndLines ? shiftStyle(-1) : {}) }}
                    >
                        <PreviewNodeView
                            lines={branchEndLines ?? [t('AddStationModal.lineEnd')]}
                            kind={branchEndLines ? 'existing' : 'terminus'}
                            labelPosition={branchLabelPosition}
                        />
                    </div>
                )}
            </div>
        </Paper>
    );
}
