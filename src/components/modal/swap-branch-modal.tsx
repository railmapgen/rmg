import { Button, Group, Modal, Paper, Stack, Text, ThemeIcon } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useRootDispatch, useRootSelector } from '../../redux';
import { swapBranch } from '../../redux/param/swap-branch';
import modalClasses from './common-modal.module.css';
import { stationPreviewLines } from './preview-node';
import classes from './swap-branch-modal.module.css';

interface SwapBranchModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const BRANCH_COLOUR = 'var(--mantine-primary-color-filled)';
const MAIN_COLOUR = 'var(--mantine-color-orange-6)';
const GREY = 'var(--mantine-color-gray-4)';

interface SwapNodeProps {
    lines: string[];
    colour: string;
    labelPosition: 'above' | 'below';
    small?: boolean;
}

function SwapNode(props: SwapNodeProps) {
    const { lines, colour, labelPosition, small } = props;
    const dot = (
        <div className={classes['dot-row']}>
            <ThemeIcon
                size={small ? 14 : 20}
                radius="xl"
                variant="filled"
                style={{ backgroundColor: colour }}
                aria-hidden
            />
        </div>
    );
    const labels = (
        <Stack gap={0} align="center" className={classes.labels}>
            {lines.map((line, index) => (
                <Text key={index} size="xs" lh={1.3} ta="center" truncate className={classes.label}>
                    {line}
                </Text>
            ))}
        </Stack>
    );
    return (
        <Stack gap={4} align="center" className={classes.node}>
            {labelPosition === 'above' ? (
                <>
                    {labels}
                    {dot}
                </>
            ) : (
                <>
                    {dot}
                    {labels}
                </>
            )}
        </Stack>
    );
}

export default function SwapBranchModal(props: SwapBranchModalProps) {
    const { isOpen, onClose } = props;
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const branches = useRootSelector(state => state.helper.branches);
    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const stn_list = useRootSelector(state => state.param.stn_list);

    const branch = branches[selectedBranch] ?? [];
    const mainLine = branches[0] ?? [];
    const fromId = branch[0];
    const toId = branch[branch.length - 1];
    const branchInner = branch.slice(1, -1);
    const mainInner = mainLine.slice(mainLine.indexOf(fromId) + 1, mainLine.indexOf(toId));
    const isUpper = branch.length > 1 && stn_list[fromId]?.children.indexOf(branch[1]) === 0;

    // Inner stations shown explicitly at both ends, the rest collapsed.
    const innerNodes = (ids: string[]): { column: number; lines: string[]; small?: boolean }[] => {
        if (ids.length === 0) return [];
        if (ids.length === 1) return [{ column: 3, lines: stationPreviewLines(t, stn_list, ids[0]) }];
        const nodes: { column: number; lines: string[]; small?: boolean }[] = [
            { column: 2, lines: stationPreviewLines(t, stn_list, ids[0]) },
            { column: 4, lines: stationPreviewLines(t, stn_list, ids[ids.length - 1]) },
        ];
        if (ids.length > 2) nodes.splice(1, 0, { column: 3, lines: [`×${ids.length - 2}`], small: true });
        return nodes;
    };

    const diagram = (mainIds: string[], mainColour: string, branchIds: string[], branchColour: string) => {
        const mainRow = isUpper ? 2 : 1;
        const branchRow = isUpper ? 1 : 2;
        const yMain = isUpper ? 51 : 13;
        const yBranch = isUpper ? 13 : 51;
        const corner = isUpper ? 12 : -12;
        const dashedBefore = mainLine.indexOf(fromId) > 0;
        const dashedAfter = mainLine.indexOf(toId) < mainLine.length - 1;
        const branchPath =
            fromId === 'linestart'
                ? `M 100 ${yBranch} L 888 ${yBranch} Q 900 ${yBranch} 900 ${yBranch + corner} L 900 ${yMain}`
                : toId === 'lineend'
                  ? `M 100 ${yMain} L 100 ${yBranch + corner} Q 100 ${yBranch} 112 ${yBranch} L 900 ${yBranch}`
                  : `M 100 ${yMain} L 100 ${yBranch + corner} Q 100 ${yBranch} 112 ${yBranch} L 888 ${yBranch} Q 900 ${yBranch} 900 ${yBranch + corner} L 900 ${yMain}`;

        return (
            <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
                <div className={classes.diagram}>
                    <svg className={classes.lines} viewBox="0 0 1000 64" preserveAspectRatio="none" aria-hidden="true">
                        {dashedBefore && (
                            <path
                                d={`M 0 ${yMain} L 100 ${yMain}`}
                                fill="none"
                                stroke={GREY}
                                strokeWidth={2}
                                strokeDasharray="4 4"
                                vectorEffect="non-scaling-stroke"
                            />
                        )}
                        <path
                            d={`M 100 ${yMain} L 900 ${yMain}`}
                            fill="none"
                            stroke={mainColour}
                            strokeWidth={2}
                            vectorEffect="non-scaling-stroke"
                        />
                        {dashedAfter && (
                            <path
                                d={`M 900 ${yMain} L 1000 ${yMain}`}
                                fill="none"
                                stroke={GREY}
                                strokeWidth={2}
                                strokeDasharray="4 4"
                                vectorEffect="non-scaling-stroke"
                            />
                        )}
                        <path
                            d={branchPath}
                            fill="none"
                            stroke={branchColour}
                            strokeWidth={2}
                            vectorEffect="non-scaling-stroke"
                        />
                    </svg>

                    <div className={classes.cell} style={{ gridColumn: 1, gridRow: mainRow }}>
                        <SwapNode
                            lines={stationPreviewLines(t, stn_list, fromId)}
                            colour={GREY}
                            labelPosition={isUpper ? 'below' : 'above'}
                        />
                    </div>
                    {innerNodes(mainIds).map((node, i) => (
                        <div
                            key={`main-${i}`}
                            className={classes.cell}
                            style={{ gridColumn: node.column, gridRow: mainRow }}
                        >
                            <SwapNode
                                lines={node.lines}
                                colour={mainColour}
                                labelPosition={isUpper ? 'below' : 'above'}
                                small={node.small}
                            />
                        </div>
                    ))}
                    <div className={classes.cell} style={{ gridColumn: 5, gridRow: mainRow }}>
                        <SwapNode
                            lines={stationPreviewLines(t, stn_list, toId)}
                            colour={GREY}
                            labelPosition={isUpper ? 'below' : 'above'}
                        />
                    </div>

                    {fromId === 'linestart' && (
                        <div className={classes.cell} style={{ gridColumn: 1, gridRow: branchRow }}>
                            <SwapNode
                                lines={[t('AddStationModal.lineStart')]}
                                colour={branchColour}
                                labelPosition={isUpper ? 'above' : 'below'}
                                small
                            />
                        </div>
                    )}
                    {innerNodes(branchIds).map((node, i) => (
                        <div
                            key={`branch-${i}`}
                            className={classes.cell}
                            style={{ gridColumn: node.column, gridRow: branchRow }}
                        >
                            <SwapNode
                                lines={node.lines}
                                colour={branchColour}
                                labelPosition={isUpper ? 'above' : 'below'}
                                small={node.small}
                            />
                        </div>
                    ))}
                    {toId === 'lineend' && (
                        <div className={classes.cell} style={{ gridColumn: 5, gridRow: branchRow }}>
                            <SwapNode
                                lines={[t('AddStationModal.lineEnd')]}
                                colour={branchColour}
                                labelPosition={isUpper ? 'above' : 'below'}
                                small
                            />
                        </div>
                    )}
                </div>
            </Paper>
        );
    };

    const handleConfirm = () => {
        dispatch(swapBranch(selectedBranch));
        onClose();
    };

    return (
        <Modal opened={isOpen} onClose={onClose} title={t('BranchSidePanel.action.swap')}>
            <Stack>
                <div>
                    <Text size="sm" fw={600} mb={4}>
                        {t('BranchSidePanel.action.before')}
                    </Text>
                    {diagram(mainInner, MAIN_COLOUR, branchInner, BRANCH_COLOUR)}
                </div>
                <div>
                    <Text size="sm" fw={600} mb={4}>
                        {t('BranchSidePanel.action.after')}
                    </Text>
                    {diagram(branchInner, BRANCH_COLOUR, mainInner, MAIN_COLOUR)}
                </div>

                <Group className={modalClasses.footer}>
                    <Button variant="default" onClick={onClose}>
                        {t('Cancel')}
                    </Button>
                    <Button onClick={handleConfirm}>{t('Confirm')}</Button>
                </Group>
            </Stack>
        </Modal>
    );
}
