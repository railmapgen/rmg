import { Button, Divider, Group, Notification, Select, Stack } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineAdd, MdOutlineClose } from 'react-icons/md';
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
            <Group gap="xs" mt="xs" align="flex-end">
                <Select
                    value={selectedBranch.toString()}
                    data={branchOptions}
                    onChange={value => dispatch(setSelectedBranch(Number(value)))}
                    flex={1}
                />
                <Button leftSection={<MdOutlineAdd />} onClick={() => setIsNewBranchModalOpen(true)}>
                    {t('New branch')}
                </Button>
            </Group>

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
