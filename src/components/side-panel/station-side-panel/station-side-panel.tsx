import { Accordion, Badge, Button, Divider, Group, Stack, Text, TextInput } from '@mantine/core';
import { MonoColour } from '@railmapgen/rmg-palette-resources';
import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineAdd, MdOutlineCheck } from 'react-icons/md';
import { RmgStyle } from '../../../constants/constants';
import useBranchOptions from '../../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { setSelectedBranch, setSelectedStation } from '../../../redux/app/app-slice';
import RMLineBadge from '../../common/rm-line-badge';
import AddStationModal from '../../modal/add-station-modal';
import classes from '../side-panel.module.css';
import BranchSection from './branch-section';
import GzmtrStationCode from './gzmtr-station-code';
import InfoSection from './info-section';
import InterchangeSection from './interchange-section';
import MoreSection from './more-section';

const isValidStation = (stationId: string) => !['linestart', 'lineend'].includes(stationId);

export default function StationSidePanel() {
    const { t } = useTranslation();

    const dispatch = useRootDispatch();
    const { selectedBranch, selectedStation } = useRootSelector(state => state.app);
    const { style, line_num: lineNumber, theme, stn_list: stationList } = useRootSelector(state => state.param);
    const { branches } = useRootSelector(state => state.helper);

    const [isAddStationModalOpen, setIsAddStationModalOpen] = useState(false);
    const [stationFilter, setStationFilter] = useState('');
    const [isStationBrowserOpen, setIsStationBrowserOpen] = useState(true);

    const branchOptions = useBranchOptions();
    const stationOptions = branchOptions.map(branch => ({
        branchId: Number(branch.value),
        group: branch.label,
        items: branches[Number(branch.value)].flatMap(stationId => {
            if (!isValidStation(stationId)) return [];
            const stationInfo = stationList[stationId];
            const label = `${stationInfo.localisedName.zh}/${stationInfo.localisedName.en}`;
            return [{ stationId, stationInfo, label }];
        }),
    }));

    const filteredStationOptions = stationOptions.map(group => ({
        ...group,
        items: group.items.filter(item => item.label.toLocaleLowerCase().includes(stationFilter.toLocaleLowerCase())),
    }));
    const selectedStationInfo = stationList[selectedStation];
    const hasSelectedStation = isValidStation(selectedStation) && selectedStationInfo;
    const selectedInterchangeLines = hasSelectedStation
        ? selectedStationInfo.transfer.groups.flatMap(group => group.lines ?? [])
        : [];
    const stationBrowserLabel = hasSelectedStation
        ? `${selectedStationInfo.localisedName.zh}/${selectedStationInfo.localisedName.en}`
        : t('Station');

    const handleSelectStation = (branchId: number, stationId: string) => {
        dispatch(setSelectedBranch(branchId));
        dispatch(setSelectedStation(stationId));
    };

    return (
        <Stack className={clsx(classes['tab-body'], classes['station-tab-body'])} gap="xs">
            <Accordion
                className={classes['station-browser']}
                variant="contained"
                radius="sm"
                mt="xs"
                styles={{
                    control: { paddingInline: 'var(--mantine-spacing-xs)' },
                    label: { paddingBlock: 'var(--mantine-spacing-xs)' },
                    content: { padding: 'var(--mantine-spacing-xs)' },
                }}
                value={isStationBrowserOpen ? 'stations' : null}
                onChange={value => setIsStationBrowserOpen(value === 'stations')}
            >
                <Accordion.Item value="stations">
                    <Accordion.Control>
                        <Group gap="xs" wrap="nowrap" w="100%">
                            <Text size="sm" truncate flex={1}>
                                {stationBrowserLabel}
                            </Text>
                            {hasSelectedStation &&
                                (style === RmgStyle.GZMTR ? (
                                    <GzmtrStationCode
                                        lineNumber={lineNumber}
                                        stationNumber={selectedStationInfo.num}
                                        lineColour={theme[2]}
                                    />
                                ) : (
                                    <Badge size="sm" variant="light" color="gray">
                                        {selectedStationInfo.num}
                                    </Badge>
                                ))}
                            <Group gap={4} wrap="nowrap">
                                {selectedInterchangeLines.map((line, i) => (
                                    <RMLineBadge
                                        key={i}
                                        name={line.name}
                                        bg={line.theme?.[2] ?? '#aaaaaa'}
                                        fg={line.theme?.[3] ?? MonoColour.white}
                                        showShortName
                                    />
                                ))}
                            </Group>
                        </Group>
                    </Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap={4}>
                            <Group gap="xs" align="flex-end" wrap="wrap">
                                <TextInput
                                    aria-label={t('Search stations')}
                                    placeholder={t('Search stations')}
                                    size="xs"
                                    value={stationFilter}
                                    onChange={event => setStationFilter(event.currentTarget.value)}
                                    flex={1}
                                />
                                <Button
                                    size="xs"
                                    leftSection={<MdOutlineAdd />}
                                    onClick={() => setIsAddStationModalOpen(true)}
                                >
                                    {t('New station')}
                                </Button>
                            </Group>

                            <Stack className={classes['station-list']} gap="xs">
                                {filteredStationOptions.map(group =>
                                    group.items.length > 0 ? (
                                        <Stack key={group.branchId} gap={2}>
                                            <Text size="xs" fw={600} c="dimmed">
                                                {group.group}
                                            </Text>
                                            {group.items.map(({ stationId, stationInfo, label }) => {
                                                const isSelected =
                                                    selectedBranch === group.branchId && selectedStation === stationId;
                                                return (
                                                    <Button
                                                        key={`${group.branchId}-${stationId}`}
                                                        fullWidth
                                                        size="xs"
                                                        color="gray"
                                                        variant={isSelected ? 'light' : 'subtle'}
                                                        justify="flex-start"
                                                        aria-pressed={isSelected}
                                                        onClick={() => handleSelectStation(group.branchId, stationId)}
                                                    >
                                                        <Group gap="xs" wrap="nowrap" w="100%">
                                                            {isSelected && <MdOutlineCheck />}
                                                            {style === RmgStyle.GZMTR && (
                                                                <GzmtrStationCode
                                                                    lineNumber={lineNumber}
                                                                    stationNumber={stationInfo.num}
                                                                    lineColour={theme[2]}
                                                                />
                                                            )}
                                                            <Text size="sm" truncate flex={1} ta="left">
                                                                {label}
                                                            </Text>
                                                            <Group gap={4} wrap="nowrap">
                                                                {stationInfo.transfer.groups
                                                                    .flatMap(group => group.lines ?? [])
                                                                    .map((line, i) => (
                                                                        <RMLineBadge
                                                                            key={i}
                                                                            name={line.name}
                                                                            bg={line.theme?.[2] ?? '#aaaaaa'}
                                                                            fg={line.theme?.[3] ?? MonoColour.white}
                                                                            showShortName
                                                                        />
                                                                    ))}
                                                            </Group>
                                                        </Group>
                                                    </Button>
                                                );
                                            })}
                                        </Stack>
                                    ) : null
                                )}
                                {filteredStationOptions.every(group => group.items.length === 0) && (
                                    <Text size="sm" c="dimmed" ta="center">
                                        {t('No matching stations')}
                                    </Text>
                                )}
                            </Stack>
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
            </Accordion>

            <Stack className={classes['station-settings']} gap="xs">
                {isValidStation(selectedStation) && (
                    <>
                        <InfoSection />

                        <Divider />

                        <InterchangeSection />

                        <Divider />

                        <BranchSection />

                        <Divider />

                        <MoreSection />
                    </>
                )}
            </Stack>

            <AddStationModal isOpen={isAddStationModalOpen} onClose={() => setIsAddStationModalOpen(false)} />
        </Stack>
    );
}
