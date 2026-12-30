import { Paper, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import classes from './new-branch-preview.module.css';
import { PreviewNodeView } from './preview-node';

export type NewBranchPreviewMode = 'branch-upper' | 'branch-lower';

export interface NewBranchPreviewData {
    mode: NewBranchPreviewMode;
    fromLines: string[];
    toLines: string[];
    /** Stations between the ends on the main line, collapsed when many. */
    middle: { kind: 'adjacent' } | { kind: 'single'; lines: string[] } | { kind: 'collapsed'; count: number };
    /** Main line continues beyond the from/to ends, out of preview scope. */
    dashedBefore: boolean;
    dashedAfter: boolean;
    /** Branch starts at the line start: its own terminus node in the preview. */
    branchStartIsNew: boolean;
    /** Branch ends at the line end: its own terminus node in the preview. */
    branchEndIsNew: boolean;
}

interface NewBranchPreviewProps {
    /** Preview data, or null until both ends are selected and valid. */
    data: NewBranchPreviewData | null;
}

/**
 * Preview of a new branch (or external line, which is the same but always
 * at the bottom) as a two-row diagram, reusing the add station preview
 * nodes. Between existing stations the branch bypasses the main line,
 * turning out of each selected end at a rounded right angle through the
 * single new station. When the branch starts at the line start or ends at
 * the line end, that end is the branch's own terminus node instead, joined
 * through the new station to the selected station at the other end.
 */
export default function NewBranchPreview(props: NewBranchPreviewProps) {
    const { data } = props;
    const { t } = useTranslation();

    if (!data) {
        return (
            <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
                <Text size="sm" c="dimmed" ta="center">
                    {t('NewBranchModal.previewPlaceholder')}
                </Text>
            </Paper>
        );
    }

    const { mode, fromLines, toLines, middle, dashedBefore, dashedAfter, branchStartIsNew, branchEndIsNew } = data;
    const isUpper = mode === 'branch-upper';
    const mainRow = isUpper ? 2 : 1;
    const secondRow = isUpper ? 1 : 2;
    const mainLabelPosition = isUpper ? 'below' : 'above';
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

                {/* Branch path with rounded right-angle turns at existing ends. */}
                <div
                    className={[
                        classes.path,
                        isUpper ? classes['path-upper'] : classes['path-lower'],
                        branchStartIsNew ? classes['path-no-left'] : '',
                        branchEndIsNew ? classes['path-no-right'] : '',
                    ].join(' ')}
                />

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

                {branchStartIsNew && (
                    <div className={classes.cell} style={{ gridColumn: 1, gridRow: secondRow }}>
                        <PreviewNodeView
                            lines={[t('AddStationModal.lineStart')]}
                            kind="terminus"
                            labelPosition={isUpper ? 'above' : 'below'}
                        />
                    </div>
                )}
                <div className={classes.cell} style={{ gridColumn: 2, gridRow: secondRow }}>
                    <PreviewNodeView
                        lines={[t('AddStationModal.newStation')]}
                        kind="new"
                        labelPosition={isUpper ? 'above' : 'below'}
                    />
                </div>
                {branchEndIsNew && (
                    <div className={classes.cell} style={{ gridColumn: 3, gridRow: secondRow }}>
                        <PreviewNodeView
                            lines={[t('AddStationModal.lineEnd')]}
                            kind="terminus"
                            labelPosition={isUpper ? 'above' : 'below'}
                        />
                    </div>
                )}
            </div>
        </Paper>
    );
}
