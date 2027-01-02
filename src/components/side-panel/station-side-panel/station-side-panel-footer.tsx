import { Button, Divider, Group, Stack, Tooltip } from '@mantine/core';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineContrast, MdOutlineDeleteOutline, MdOutlineMyLocation, MdSwapHoriz } from 'react-icons/md';
import { RmgStyle } from '../../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { setCurrentStation, setLoopMidpointStation } from '../../../redux/param/param-slice';
import { getStationRemovalBlockReason } from '../../../redux/param/remove-station-action';
import MoveStationModal from '../../modal/move-station-modal';
import RemoveConfirmModal from '../../modal/remove-confirm-modal';
import classes from '../side-panel.module.css';

/**
 * Tooltip explaining why a button is disabled. Mantine's touch event only
 * shows while the finger is down, so touch is handled manually: tap shows
 * the tooltip for a few seconds.
 */
function DisabledReasonTooltip({
    label,
    disabled,
    children,
}: {
    label: string;
    disabled: boolean;
    children: ReactNode;
}) {
    const [opened, setOpened] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const touchUntil = useRef(0);
    const show = () => {
        clearTimeout(timer.current);
        setOpened(true);
    };
    const hide = () => {
        // Touch also synthesises mouse events; don't let them cancel the tap.
        if (Date.now() < touchUntil.current) return;
        clearTimeout(timer.current);
        setOpened(false);
    };
    const showBriefly = () => {
        touchUntil.current = Date.now() + 2500;
        show();
        timer.current = setTimeout(() => setOpened(false), 2500);
    };

    return (
        <Tooltip
            label={label}
            disabled={disabled}
            opened={!disabled && opened}
            events={{ hover: false, focus: false, touch: false }}
        >
            {/* biome-ignore lint/a11y/noStaticElementInteractions: wrapper only reveals the disabled reason; the button inside keeps its semantics */}
            <span onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onTouchStart={showBriefly}>
                {children}
            </span>
        </Tooltip>
    );
}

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
                <DisabledReasonTooltip label={t('StationSidePanel.footer.moveDisabled')} disabled={isMovable}>
                    <Button
                        variant="default"
                        leftSection={<MdSwapHoriz />}
                        onClick={() => setIsMoveModalOpen(true)}
                        disabled={!isMovable}
                        fullWidth
                        style={!isMovable ? { pointerEvents: 'none' } : undefined}
                    >
                        {t('StationSidePanel.footer.move')}
                    </Button>
                </DisabledReasonTooltip>
                <DisabledReasonTooltip
                    label={removalBlockReason ? t(`StationSidePanel.footer.removeDisabled.${removalBlockReason}`) : ''}
                    disabled={!removalBlockReason}
                >
                    <Button
                        variant="default"
                        leftSection={<MdOutlineDeleteOutline />}
                        onClick={() => setIsRemoveModalOpen(true)}
                        disabled={!isValidStation || !selectedStationInfo || !!removalBlockReason}
                        fullWidth
                        style={removalBlockReason ? { pointerEvents: 'none' } : undefined}
                    >
                        {t('StationSidePanel.footer.remove')}
                    </Button>
                </DisabledReasonTooltip>
            </Group>

            <MoveStationModal isOpen={isMoveModalOpen} onClose={() => setIsMoveModalOpen(false)} />
            <RemoveConfirmModal isOpen={isRemoveModalOpen} onClose={() => setIsRemoveModalOpen(false)} />
        </Stack>
    );
}
