import { Button, Group, Modal, Notification, Stack, Text } from '@mantine/core';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineClose } from 'react-icons/md';
import { Events } from '../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../redux';
import { setSelectedStation } from '../../redux/app/app-slice';
import { removeInvalidColineOnRemoveStation } from '../../redux/param/coline-action';
import { setCurrentStation } from '../../redux/param/param-slice';
import {
    checkStationCouldBeRemoved,
    getCurrentStationReplacement,
    getRemovalJunctionPreview,
    removeStation,
} from '../../redux/param/remove-station-action';
import AddStationPreview, { type PreviewNode } from './add-station-preview';
import BranchPreview, { type BranchPreviewData } from './branch-preview';
import classes from './common-modal.module.css';
import { stationPreviewLines } from './preview-node';

interface RemoveConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function RemoveConfirmModal(props: RemoveConfirmModalProps) {
    const { isOpen, onClose } = props;
    const { t } = useTranslation();

    const dispatch = useRootDispatch();
    const selectedStation = useRootSelector(state => state.app.selectedStation);
    const stationList = useRootSelector(state => state.param.stn_list);
    const branches = useRootSelector(state => state.helper.branches);
    const currentStationId = useRootSelector(state => state.param.current_stn_idx);

    const [error, setError] = useState(false);

    useEffect(() => {
        if (!isOpen) {
            setError(false);
        }
    }, [isOpen]);

    const handleConfirm = () => {
        const result = dispatch(checkStationCouldBeRemoved(selectedStation));
        if (result) {
            onClose();

            // reset selected station
            dispatch(setSelectedStation('linestart'));

            if (selectedStation === currentStationId) {
                const replacement = getCurrentStationReplacement(branches, selectedStation);
                if (replacement) dispatch(setCurrentStation(replacement));
            }
            dispatch(removeInvalidColineOnRemoveStation(selectedStation));
            dispatch(removeStation(selectedStation));
        } else {
            setError(true);
        }

        rmgRuntime.event(Events.REMOVE_STATION, { success: result });
    };

    // Show the station in context: neighbours in its branch (main line
    // preferred when the station is on both), dashed where the line
    // continues beyond the shown neighbours.
    const branch =
        branches.find(b => b[0] === 'linestart' && b.slice(1, -1).includes(selectedStation)) ??
        branches.find(b => b.slice(1, -1).includes(selectedStation));
    const index = branch?.indexOf(selectedStation) ?? -1;
    const previewNodes: PreviewNode[] | null =
        branch && index > 0
            ? [
                  ...(index > 1
                      ? [
                            {
                                key: branch[index - 2],
                                lines: stationPreviewLines(t, stationList, branch[index - 2]),
                                kind: 'context' as const,
                                dashedBefore:
                                    index > 2 || (index === 2 && (stationList[branch[0]]?.parents.length ?? 0) > 0),
                            },
                        ]
                      : []),
                  {
                      key: branch[index - 1],
                      lines: stationPreviewLines(t, stationList, branch[index - 1]),
                      kind: 'existing' as const,
                      dashedBefore: index === 2 || (index === 1 && (stationList[branch[0]]?.parents.length ?? 0) > 0),
                  },
                  {
                      key: selectedStation,
                      lines: stationPreviewLines(t, stationList, selectedStation),
                      kind: 'delete' as const,
                  },
                  {
                      key: branch[index + 1],
                      lines: stationPreviewLines(t, stationList, branch[index + 1]),
                      kind: 'existing' as const,
                      dashedAfter:
                          index === branch.length - 3 ||
                          (index === branch.length - 2 &&
                              (stationList[branch.at(-1) as string]?.children.length ?? 0) > 0),
                  },
                  ...(index < branch.length - 3
                      ? [
                            {
                                key: branch[index + 2],
                                lines: stationPreviewLines(t, stationList, branch[index + 2]),
                                kind: 'context' as const,
                                dashedAfter:
                                    index < branch.length - 4 ||
                                    (index === branch.length - 3 &&
                                        (stationList[branch.at(-1) as string]?.children.length ?? 0) > 0),
                            },
                        ]
                      : []),
              ]
            : null;

    // Branching station: show the junction, branch neighbour joining the
    // red-cross node from the branch row. Derivation is shared with the
    // removal action so the preview cannot disagree with detachStation.
    const junction = getRemovalJunctionPreview(stationList, branches, selectedStation);
    const junctionData: BranchPreviewData | null = junction
        ? {
              mode: junction.isUpper ? 'branch-upper' : 'branch-lower',
              fromLines: stationPreviewLines(t, stationList, junction.mainPrevId),
              toLines: stationPreviewLines(t, stationList, junction.mainNextId),
              middle: { kind: 'single', lines: stationPreviewLines(t, stationList, selectedStation) },
              dashedBefore: junction.dashedBefore,
              dashedAfter: junction.dashedAfter,
              branchStartIsTerminus: false,
              branchEndIsTerminus: false,
              branchMiddle: {
                  kind: 'single',
                  lines: stationPreviewLines(t, stationList, junction.branchNeighbourId),
              },
              junction: { branchDirection: junction.branchDirection },
          }
        : null;

    return (
        <Modal opened={isOpen} onClose={onClose} title={t('Remove station')}>
            {error && (
                <Notification icon={<MdOutlineClose />} color="red" withCloseButton={false} mb="xs">
                    {t('Unable to remove this station.')}
                </Notification>
            )}

            <Stack>
                <Text>{t('Are you sure to remove station? You cannot undo this action.')}</Text>
                {junctionData ? (
                    <BranchPreview data={junctionData} placeholder="" />
                ) : (
                    <AddStationPreview nodes={previewNodes} newCount={0} />
                )}
                <Group className={classes.footer}>
                    <Button variant="default" onClick={onClose}>
                        {t('Cancel')}
                    </Button>
                    <Button color="red" onClick={handleConfirm}>
                        {t('StationSidePanel.footer.remove')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}
