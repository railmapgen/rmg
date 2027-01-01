import { Button, Divider, Group, Stack, Tooltip } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineContrast, MdOutlineDeleteOutline, MdOutlineMyLocation, MdSwapHoriz } from 'react-icons/md';
import { RmgStyle } from '../../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { setCurrentStation, setLoopMidpointStation } from '../../../redux/param/param-slice';
import { getStationRemovalBlockReason } from '../../../redux/param/remove-station-action';
import MoveStationModal from '../../modal/move-station-modal';
import RemoveConfirmModal from '../../modal/remove-confirm-modal';
import classes from '../side-panel.module.css';

export default function StationSidePanelFooter() {
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const { selectedStation } = useRootSelector(state => state.app);
    const {
        loop,
        loop_info: loopInfo,
        style,
        current_stn_idx: currentStationId,
        stn_list: stationList,
    } = useRootSelector(state => state.param);

    const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
    const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);

    const isValidStation = !['linestart', 'lineend'].includes(selectedStation);
    const selectedStationInfo = stationList[selectedStation];
    const isMovable =
        isValidStation && selectedStationInfo?.parents.length === 1 && selectedStationInfo?.children.length === 1;
    const removalBlockReason =
        isValidStation && selectedStationInfo
            ? getStationRemovalBlockReason(stationList, currentStationId, selectedStation)
            : undefined;

    return (
        <Stack component="footer" className={classes['tab-footer']} gap="xs">
            <Divider />
            <Group gap="xs" grow>
                <Button
                    variant={selectedStation === currentStationId ? 'filled' : 'default'}
                    leftSection={<MdOutlineMyLocation />}
                    onClick={() => dispatch(setCurrentStation(selectedStation))}
                    disabled={!isValidStation || !Object.keys(stationList).includes(selectedStation)}
                >
                    {t('Current')}
                </Button>
                {style === RmgStyle.GZMTR && loop && (
                    <Button
                        variant={selectedStation === loopInfo?.midpoint_station ? 'filled' : 'default'}
                        leftSection={<MdOutlineContrast />}
                        onClick={() => dispatch(setLoopMidpointStation(selectedStation))}
                        disabled={!isValidStation || !Object.keys(stationList).includes(selectedStation)}
                    >
                        {t('Midpoint')}
                    </Button>
                )}
                <Tooltip label={t('StationSidePanel.footer.moveDisabled')} disabled={isMovable}>
                    <span>
                        <Button
                            variant="default"
                            leftSection={<MdSwapHoriz />}
                            onClick={() => setIsMoveModalOpen(true)}
                            disabled={!isMovable}
                            fullWidth
                        >
                            {t('StationSidePanel.footer.move')}
                        </Button>
                    </span>
                </Tooltip>
                <Tooltip
                    label={removalBlockReason ? t(`StationSidePanel.footer.removeDisabled.${removalBlockReason}`) : ''}
                    disabled={!removalBlockReason}
                >
                    <span>
                        <Button
                            variant="default"
                            leftSection={<MdOutlineDeleteOutline />}
                            onClick={() => setIsRemoveModalOpen(true)}
                            disabled={!isValidStation || !selectedStationInfo || !!removalBlockReason}
                            fullWidth
                        >
                            {t('StationSidePanel.footer.remove')}
                        </Button>
                    </span>
                </Tooltip>
            </Group>

            <MoveStationModal isOpen={isMoveModalOpen} onClose={() => setIsMoveModalOpen(false)} />
            <RemoveConfirmModal isOpen={isRemoveModalOpen} onClose={() => setIsRemoveModalOpen(false)} />
        </Stack>
    );
}
