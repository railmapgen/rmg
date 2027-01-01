import { Accordion, Button, Divider, Group, Stack, Text, TextInput } from '@mantine/core';
import { MonoColour } from '@railmapgen/rmg-palette-resources';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineAdd, MdOutlineCheck } from 'react-icons/md';
import { RmgStyle, SidePanelMode } from '../../../constants/constants';
import useBranchOptions from '../../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { setSelectedBranch, setSelectedStation } from '../../../redux/app/app-slice';
import { stationNameLabel } from '../../../util/station-name';
import GzmtrStationCode from '../../common/gzmtr-station-code';
import RMLineBadge from '../../common/rm-line-badge';
import AddStationModal from '../../modal/add-station-modal';
import classes from '../side-panel.module.css';
import InfoSection from './info-section';
import InterchangeSection from './interchange-section';
import MoreSection from './more-section';

const isValidStation = (stationId: string) => !['linestart', 'lineend'].includes(stationId);

export default function StationSidePanel() {
    const { t } = useTranslation();

    const dispatch = useRootDispatch();
    const { isSidePanelOpen, sidePanelMode, selectedBranch, selectedStation } = useRootSelector(state => state.app);
    const { style, line_num: lineNumber, theme, stn_list: stationList } = useRootSelector(state => state.param);
    const { branches } = useRootSelector(state => state.helper);

    const [isAddStationModalOpen, setIsAddStationModalOpen] = useState(false);
    const [stationFilter, setStationFilter] = useState('');
    const [isStationBrowserOpen, setIsStationBrowserOpen] = useState(true);
    const stationListRef = useRef<HTMLDivElement>(null);

    // Returning to the station tab (or reopening the browser) scrolls the
    // selected station back into view inside the selector list.
    useEffect(() => {
        if (!isSidePanelOpen || sidePanelMode !== SidePanelMode.STATION || !isStationBrowserOpen) return;
        // Measure after the panel/tab layout settles: once shortly after
        // (selector shrinking after a selection) and again after the side
        // panel open transition, when the list becomes scrollable.
        const scrollSelectedIntoView = () => {
            const list = stationListRef.current;
            const selected = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
            if (!list || !selected) return;
            const listRect = list.getBoundingClientRect();
            const selectedRect = selected.getBoundingClientRect();
            if (selectedRect.top < listRect.top || selectedRect.bottom > listRect.bottom) {
                list.scrollTo({
                    top: list.scrollTop + selectedRect.top - listRect.top - (listRect.height - selectedRect.height) / 2,
                    behavior: 'smooth',
                });
            }
        };
        const timers = [setTimeout(scrollSelectedIntoView, 50), setTimeout(scrollSelectedIntoView, 400)];
        return () => timers.forEach(clearTimeout);
    }, [isSidePanelOpen, sidePanelMode, isStationBrowserOpen, selectedBranch, selectedStation]);

    const branchOptions = useBranchOptions();
    const stationOptions = branchOptions.map(branch => ({
        branchId: Number(branch.value),
        group: branch.label,
        items: branches[Number(branch.value)].flatMap(stationId => {
            if (!isValidStation(stationId)) return [];
            const stationInfo = stationList[stationId];
            const label = stationNameLabel(stationInfo.localisedName);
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
    const stationBrowserLabel = hasSelectedStation ? stationNameLabel(selectedStationInfo.localisedName) : t('Station');

    // The selected station may disappear (deletion, loading another param,
    // topology edits). Clear the stale selection instead of rendering
    // settings for a station that no longer exists. If it still exists but
    // moved to another branch (e.g. after swapping branches), follow it so
    // the selector check and the settings stay in sync.
    useEffect(() => {
        if (selectedBranch >= branches.length) dispatch(setSelectedBranch(0));
        if (!isValidStation(selectedStation)) return;
        if (!stationList[selectedStation]) {
            dispatch(setSelectedStation('linestart'));
        } else if (!branches[selectedBranch]?.includes(selectedStation)) {
            const branchId = branches.findIndex(branch => branch.includes(selectedStation));
            if (branchId >= 0) dispatch(setSelectedBranch(branchId));
        }
    }, [branches, dispatch, selectedBranch, selectedStation, stationList]);

    const handleSelectStation = (branchId: number, stationId: string) => {
        dispatch(setSelectedBranch(branchId));
        dispatch(setSelectedStation(stationId));
    };

    return (
        <Stack className={clsx(classes['tab-body'], classes['station-tab-body'])} gap="xs">
            <Accordion
                className={clsx(
                    classes['station-browser'],
                    !hasSelectedStation && isStationBrowserOpen && classes['station-browser-expanded']
                )}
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
                            {hasSelectedStation && style === RmgStyle.GZMTR && (
                                <GzmtrStationCode
                                    lineNumber={lineNumber}
                                    stationNumber={selectedStationInfo.num}
                                    lineColour={theme[2]}
                                />
                            )}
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
                        <Stack className={classes['station-browser-content']} gap={4}>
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

                            <Stack
                                ref={stationListRef}
                                className={clsx(
                                    classes['station-list'],
                                    !hasSelectedStation && classes['station-list-expanded']
                                )}
                                gap="xs"
                            >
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
                                                        className={classes['selector-option']}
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

            {hasSelectedStation && (
                <Stack className={classes['station-settings']} gap="xs">
                    <InfoSection />

                    <Divider />

                    <InterchangeSection />

                    <Divider />

                    <MoreSection />
                </Stack>
            )}

            <AddStationModal isOpen={isAddStationModalOpen} onClose={() => setIsAddStationModalOpen(false)} />
        </Stack>
    );
}
