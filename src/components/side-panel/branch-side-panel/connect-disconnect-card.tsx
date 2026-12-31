import { Button, Card, Group, Modal, Notification, Select, Stack, Switch, Text } from '@mantine/core';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdLink, MdLinkOff, MdOutlineClose } from 'react-icons/md';
import { BranchStyle, Direction, Events, RmgStyle } from '../../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { updateStationBranchType } from '../../../redux/param/action';
import {
    connect2MainLine,
    disconnectFromMainLine,
    getBranchType,
    getPossibleDirection,
    getPossibleStations,
} from '../../../redux/param/connect-disconnect-branch';
import { stationNameLabel } from '../../../util/station-name';
import GzmtrStationCode from '../../common/gzmtr-station-code';
import BranchPreview, { type BranchPreviewData } from '../../modal/branch-preview';
import modalClasses from '../../modal/common-modal.module.css';
import { stationPreviewLines } from '../../modal/preview-node';
import classes from './connect-disconnect-card.module.css';

interface ConnectDisconnectCardProps {
    direction: Direction;
}

export default function ConnectDisconnectCard(props: ConnectDisconnectCardProps) {
    const { direction } = props;
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const { branches } = useRootSelector(state => state.helper);
    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const { style, stn_list, theme, line_num: lineNumber } = useRootSelector(state => state.param);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selection, setSelection] = useState('');
    const [error, setError] = useState<string>();

    const trimedBranch = branches[selectedBranch].filter(id => !['linestart', 'lineend'].includes(id));
    const branchEndId = direction === Direction.left ? trimedBranch[0] : trimedBranch.slice(-1)[0];
    const branchEndInfo = stn_list[branchEndId];

    const possibleStations = dispatch(getPossibleStations(selectedBranch));
    const branchType = dispatch(getBranchType(selectedBranch));
    const possibleDirection = dispatch(getPossibleDirection(selectedBranch));

    const isConnectable = branchType === 1 && !branches[0].includes(branchEndId);
    const isDisconnectable = possibleDirection.includes(direction);

    const options = [
        { value: '', label: t('Please select...'), disabled: true },
        ...possibleStations.map(value => ({
            value,
            label: stationNameLabel(stn_list[value]?.localisedName),
        })),
    ];

    const branch = branches[selectedBranch] ?? [];
    const mainLine = branches[0] ?? [];
    const branchInner = branch.slice(1, -1);
    const isUpper = branch.length > 1 && stn_list[branch[0]]?.children.indexOf(branch[1]) === 0;
    const mainMiddle = (fromId: string, toId: string): BranchPreviewData['middle'] => {
        const between = mainLine.slice(mainLine.indexOf(fromId) + 1, mainLine.indexOf(toId));
        return between.length === 0
            ? { kind: 'adjacent' }
            : between.length === 1
              ? { kind: 'single', lines: stationPreviewLines(t, stn_list, between[0]) }
              : { kind: 'collapsed', count: between.length };
    };
    // The branch end station on the impacted side is shown explicitly; the
    // remaining branch stations collapse into the middle.
    const branchMiddleOf = (rest: string[]): BranchPreviewData['branchMiddle'] =>
        rest.length === 0
            ? { kind: 'none' }
            : rest.length === 1
              ? { kind: 'single', lines: stationPreviewLines(t, stn_list, rest[0]) }
              : { kind: 'collapsed', count: rest.length };
    const previewBase = {
        mode: isUpper ? ('branch-upper' as const) : ('branch-lower' as const),
    };
    let previewData: BranchPreviewData | null = null;
    if (isConnectable && possibleStations.includes(selection)) {
        const isOpenLeft = branch[0] === 'linestart';
        const fromId = isOpenLeft ? selection : branch[0];
        const toId = isOpenLeft ? branch[branch.length - 1] : selection;
        previewData = {
            ...previewBase,
            fromLines: stationPreviewLines(t, stn_list, fromId),
            toLines: stationPreviewLines(t, stn_list, toId),
            middle: mainMiddle(fromId, toId),
            dashedBefore: mainLine.indexOf(fromId) > 0,
            dashedAfter: mainLine.indexOf(toId) < mainLine.length - 1,
            branchStartIsTerminus: false,
            branchEndIsTerminus: false,
            branchMiddle: branchMiddleOf(isOpenLeft ? branchInner.slice(1) : branchInner.slice(0, -1)),
            ...(isOpenLeft
                ? { branchStartLines: stationPreviewLines(t, stn_list, branchInner[0]) }
                : { branchEndLines: stationPreviewLines(t, stn_list, branchInner[branchInner.length - 1]) }),
            badge: { side: isOpenLeft ? 'left' : 'right', kind: 'connect' },
        };
    } else if (!isConnectable && isDisconnectable) {
        const fromId = branch[0];
        const toId = branch[branch.length - 1];
        previewData = {
            ...previewBase,
            fromLines: stationPreviewLines(t, stn_list, fromId),
            toLines: stationPreviewLines(t, stn_list, toId),
            middle: mainMiddle(fromId, toId),
            dashedBefore: mainLine.indexOf(fromId) > 0,
            dashedAfter: mainLine.indexOf(toId) < mainLine.length - 1,
            branchStartIsTerminus: false,
            branchEndIsTerminus: false,
            branchMiddle: branchMiddleOf(
                direction === Direction.left ? branchInner.slice(1) : branchInner.slice(0, -1)
            ),
            ...(direction === Direction.left
                ? { branchStartLines: stationPreviewLines(t, stn_list, branchInner[0]) }
                : { branchEndLines: stationPreviewLines(t, stn_list, branchInner[branchInner.length - 1]) }),
            badge: { side: direction === Direction.left ? 'left' : 'right', kind: 'disconnect' },
        };
    }

    // Through/non-through style of this branch end: branch.right at the
    // diverge station for the left end, branch.left at the converge station
    // for the right end.
    const endStationId = direction === Direction.left ? branch[0] : branch[branch.length - 1];
    const endDirection = direction === Direction.left ? Direction.right : Direction.left;
    const branchInfo =
        endStationId && !['linestart', 'lineend'].includes(endStationId)
            ? stn_list[endStationId]?.branch?.[endDirection]
            : undefined;

    const handleConnect = () => {
        const result = dispatch(connect2MainLine(selection, selectedBranch));
        if (result) {
            setIsModalOpen(false);
        } else {
            setError(t('Unable to connect to main line.'));
        }
        rmgRuntime.event(Events.CONNECT_BRANCH, { style, success: result });
    };

    const handleDisconnect = () => {
        const result = dispatch(disconnectFromMainLine(direction, selectedBranch));
        if (result) {
            setIsModalOpen(false);
        } else {
            setError(t('Unable to disconnect from main line.'));
        }
        rmgRuntime.event(Events.DISCONNECT_BRANCH, { style, success: result });
    };

    return (
        <Card className={classes.card} withBorder>
            <Group gap="xs" wrap="nowrap">
                <Text fw={600} truncate>
                    {stationNameLabel(branchEndInfo.localisedName)}
                </Text>
                {style === RmgStyle.GZMTR && branchEndInfo.num && (
                    <div style={{ marginLeft: 'auto', flex: 'none' }}>
                        <GzmtrStationCode
                            lineNumber={lineNumber}
                            stationNumber={branchEndInfo.num}
                            lineColour={theme[2]}
                        />
                    </div>
                )}
            </Group>

            {branchInfo && (
                <Switch
                    size="xs"
                    mt="xs"
                    label={t('Through')}
                    checked={branchInfo[0] === BranchStyle.through}
                    onChange={({ currentTarget: { checked } }) =>
                        dispatch(
                            updateStationBranchType(
                                endStationId,
                                endDirection,
                                checked ? BranchStyle.through : BranchStyle.nonThrough
                            )
                        )
                    }
                />
            )}

            {isConnectable ? (
                <Button
                    variant="default"
                    fullWidth
                    mt="xs"
                    leftSection={<MdLink />}
                    onClick={() => {
                        setSelection('');
                        setError(undefined);
                        setIsModalOpen(true);
                    }}
                >
                    {t('Connect to main line')}
                </Button>
            ) : (
                <Button
                    variant="default"
                    fullWidth
                    mt="xs"
                    leftSection={<MdLinkOff />}
                    onClick={() => {
                        setError(undefined);
                        setIsModalOpen(true);
                    }}
                    disabled={!isDisconnectable}
                >
                    {t('Disconnect from main line')}
                </Button>
            )}

            <Modal
                opened={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={t(isConnectable ? 'Connect to main line' : 'Disconnect from main line')}
            >
                <Stack>
                    {error && (
                        <Notification icon={<MdOutlineClose />} color="red" onClose={() => setError(undefined)}>
                            {error}
                        </Notification>
                    )}

                    {isConnectable && (
                        <Select
                            label={t('Target station')}
                            value={selection}
                            data={options}
                            onChange={value => value && setSelection(value)}
                        />
                    )}

                    <BranchPreview data={previewData} placeholder={t('ConnectDisconnectCard.previewPlaceholder')} />

                    <Group className={modalClasses.footer}>
                        <Button variant="default" onClick={() => setIsModalOpen(false)}>
                            {t('Cancel')}
                        </Button>
                        {isConnectable ? (
                            <Button onClick={handleConnect} disabled={!selection}>
                                {t('Confirm')}
                            </Button>
                        ) : (
                            <Button color="red" onClick={handleDisconnect}>
                                {t('Disconnect from main line')}
                            </Button>
                        )}
                    </Group>
                </Stack>
            </Modal>
        </Card>
    );
}
