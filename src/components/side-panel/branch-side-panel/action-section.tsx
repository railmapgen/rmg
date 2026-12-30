import { Button, Group, SegmentedControl, Title } from '@mantine/core';
import { RMSection, RMSectionBody, RMSectionHeader } from '@railmapgen/mantine-components';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCached, MdFilter1, MdRotateLeft, MdRotateRight, MdSwapHoriz } from 'react-icons/md';
import { Direction, Events, RmgStyle } from '../../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { flipStationBranchPosition, reverseStations, rotateStations } from '../../../redux/param/action';
import { isColineBranch } from '../../../redux/param/coline-action';
import AutoNumModal from '../../modal/auto-num-modal';
import SwapBranchModal from '../../modal/swap-branch-modal';
import classes from '../side-panel.module.css';
import ConnectDisconnectCard from './connect-disconnect-card';

export default function ActionSection() {
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const { style, loop, stn_list } = useRootSelector(state => state.param);
    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const branches = useRootSelector(state => state.helper.branches);
    const [isAutoNumModalOpen, setIsAutoNumModalOpen] = useState(false);
    const [isSwapModalOpen, setIsSwapModalOpen] = useState(false);

    const handleReverseStations = () => {
        dispatch(reverseStations(style === RmgStyle.SHMetro));
        rmgRuntime.event(Events.REVERSE_STATIONS, { style });
    };

    const branch = branches[selectedBranch] ?? [];
    const isBranchUpper = branch.length > 1 && stn_list[branch[0]]?.children.indexOf(branch[1]) === 0;

    const isColine =
        selectedBranch !== 0 && style === RmgStyle.SHMetro && isColineBranch(branches[selectedBranch], stn_list);

    return (
        <RMSection>
            <RMSectionHeader>
                <Title order={3} size="h4">
                    {t('BranchSidePanel.action.title')}
                </Title>
            </RMSectionHeader>

            <RMSectionBody className={classes['section-body']}>
                {selectedBranch !== 0 && style !== RmgStyle.SHMetro && (
                    <>
                        <Title order={4} size="h5">
                            {t('Branch left end')}
                        </Title>
                        <ConnectDisconnectCard direction={Direction.left} />
                        <Title order={4} size="h5">
                            {t('Branch right end')}
                        </Title>
                        <ConnectDisconnectCard direction={Direction.right} />
                    </>
                )}

                {selectedBranch !== 0 && style !== RmgStyle.SHMetro && (
                    <>
                        <Title order={4} size="h5">
                            {t('BranchSidePanel.action.position')}
                        </Title>
                        <SegmentedControl
                            size="xs"
                            fullWidth
                            value={isBranchUpper ? 'upper' : 'lower'}
                            data={[
                                { value: 'upper', label: t('BranchSidePanel.action.upper') },
                                { value: 'lower', label: t('BranchSidePanel.action.lower') },
                            ]}
                            onChange={() => dispatch(flipStationBranchPosition(branch[0], Direction.right))}
                        />
                    </>
                )}

                {selectedBranch !== 0 && !isColine && (
                    <Button
                        size="sm"
                        variant="default"
                        leftSection={<MdSwapHoriz />}
                        onClick={() => setIsSwapModalOpen(true)}
                    >
                        {t('BranchSidePanel.action.swap')}
                    </Button>
                )}

                {style === RmgStyle.GZMTR && (
                    <Button
                        size="sm"
                        variant="default"
                        leftSection={<MdFilter1 />}
                        onClick={() => setIsAutoNumModalOpen(true)}
                    >
                        {t('BranchSidePanel.action.autoNum')}
                    </Button>
                )}

                <Button size="sm" variant="default" leftSection={<MdCached />} onClick={handleReverseStations}>
                    {style === RmgStyle.SHMetro
                        ? t('BranchSidePanel.action.flip')
                        : t('BranchSidePanel.action.reverse')}
                </Button>

                {loop && style === RmgStyle.GZMTR && (
                    <Group gap="xs">
                        <Button
                            size="sm"
                            variant="default"
                            leftSection={<MdRotateLeft />}
                            onClick={() => dispatch(rotateStations(false))}
                        >
                            {t('Rotate anticlockwise')}
                        </Button>
                        <Button
                            size="sm"
                            variant="default"
                            leftSection={<MdRotateRight />}
                            onClick={() => dispatch(rotateStations(true))}
                        >
                            {t('Rotate clockwise')}
                        </Button>
                    </Group>
                )}
            </RMSectionBody>

            <AutoNumModal isOpen={isAutoNumModalOpen} onClose={() => setIsAutoNumModalOpen(false)} />
            <SwapBranchModal isOpen={isSwapModalOpen} onClose={() => setIsSwapModalOpen(false)} />
        </RMSection>
    );
}
