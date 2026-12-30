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
    const mainTrackClass = isUpper ? classes['track-lower-row'] : classes['track-upper-row'];

    return (
        <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
            <div className={classes.diagram}>
                {/* Main line track, with dashed out-of-scope continuations. */}
                <div className={`${classes.track} ${mainTrackClass}`} />
                {middle.kind === 'collapsed' && (
                    <div className={`${classes.track} ${classes['track-middle-dashed']} ${mainTrackClass}`} />
                )}
                {dashedBefore && (
                    <div className={`${classes.track} ${classes['track-dashed-left']} ${mainTrackClass}`} />
                )}
                {dashedAfter && (
                    <div className={`${classes.track} ${classes['track-dashed-right']} ${mainTrackClass}`} />
                )}

                {/* Branch path with rounded right-angle turns at connected ends. */}
                <div
                    className={[
                        classes.path,
                        isUpper ? classes['path-upper'] : classes['path-lower'],
                        branchStartIsTerminus ? classes['path-no-left'] : '',
                        branchEndIsTerminus ? classes['path-no-right'] : '',
                        badge ? classes['path-existing'] : '',
                    ].join(' ')}
                />
                {/* Existing branch: grey, only the impacted connector highlighted. */}
                {badge && (
                    <>
                        <div
                            className={`${classes['branch-track-grey']} ${isUpper ? classes['track-upper-row'] : classes['track-lower-row']}`}
                        />
                        <div
                            className={`${classes['connector-grey']} ${badge.side === 'left' ? classes['connector-right'] : classes['connector-left']}`}
                        />
                        <div
                            className={`${classes['connector-impacted']} ${badge.kind === 'connect' ? classes['connector-connect'] : classes['connector-disconnect']} ${badge.side === 'left' ? classes['connector-left'] : classes['connector-right']}`}
                        />
                        <span
                            className={`${classes.badge} ${badge.kind === 'connect' ? classes['badge-connect'] : classes['badge-disconnect']} ${badge.side === 'left' ? classes['badge-left'] : classes['badge-right']}`}
                            aria-label={badge.kind}
                            role="img"
                        >
                            {badge.kind === 'connect' ? <MdLink size={18} /> : <MdClose size={18} />}
                        </span>
                    </>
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
                    <div className={classes.cell} style={{ gridColumn: 1, gridRow: secondRow }}>
                        <PreviewNodeView
                            lines={branchStartLines ?? [t('AddStationModal.lineStart')]}
                            kind={branchStartLines ? 'existing' : 'terminus'}
                            labelPosition={branchLabelPosition}
                        />
                    </div>
                )}
                <div className={classes.cell} style={{ gridColumn: 2, gridRow: secondRow }}>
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
                    <div className={classes.cell} style={{ gridColumn: 3, gridRow: secondRow }}>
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
