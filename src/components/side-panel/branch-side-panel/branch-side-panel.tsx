import { Button, Divider, Group, Notification, Stack } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineAdd, MdOutlineCheck, MdOutlineClose } from 'react-icons/md';
import { RmgStyle } from '../../../constants/constants';
import useBranchOptions from '../../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { setSelectedBranch } from '../../../redux/app/app-slice';
import { isColineBranch } from '../../../redux/param/coline-action';
import NewBranchModal from '../../modal/new-branch-modal';
import classes from '../side-panel.module.css';
import ActionSection from './action-section';
import ColineSection from './coline-section';
import LoopSection from './loop-section';

export default function BranchSidePanel() {
    const { t } = useTranslation();

    const dispatch = useRootDispatch();
    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const { style, stn_list: stationList, loop } = useRootSelector(state => state.param);
    const branches = useRootSelector(state => state.helper.branches);

    const [isNewBranchModalOpen, setIsNewBranchModalOpen] = useState(false);

    const branchOptions = useBranchOptions();

    return (
        <Stack className={classes['tab-body']} gap="xs">
            <div className={classes['branch-options']}>
                <Group gap={4} wrap="wrap">
                    {branchOptions.map(branch => {
                        const branchId = Number(branch.value);
                        const isSelected = selectedBranch === branchId;
                        return (
                            <Button
                                key={branch.value}
                                className={classes['selector-option']}
                                size="xs"
                                color="gray"
                                variant={isSelected ? 'light' : 'subtle'}
                                aria-pressed={isSelected}
                                leftSection={isSelected ? <MdOutlineCheck /> : undefined}
                                disabled={branch.disabled}
                                onClick={() => dispatch(setSelectedBranch(branchId))}
                            >
                                {branch.label}
                            </Button>
                        );
                    })}
                    <Button
                        size="xs"
                        ml="auto"
                        leftSection={<MdOutlineAdd />}
                        onClick={() => setIsNewBranchModalOpen(true)}
                    >
                        {t('New branch')}
                    </Button>
                </Group>
            </div>

            {selectedBranch >= branches.length ? (
                <Notification icon={<MdOutlineClose />} color="red" withCloseButton={false} mb="xs">
                    {t('Invalid selection')}
                </Notification>
            ) : (
                <>
                    {style === RmgStyle.SHMetro &&
                        (selectedBranch === 0 || isColineBranch(branches[selectedBranch], stationList)) && (
                            <>
                                <ColineSection />
                                <Divider />
                            </>
                        )}

                    {loop && (
                        <>
                            <LoopSection />
                            <Divider />
                        </>
                    )}

                    <ActionSection />

                    <NewBranchModal isOpen={isNewBranchModalOpen} onClose={() => setIsNewBranchModalOpen(false)} />
                </>
            )}
        </Stack>
    );
}
