import { ActionIcon, Group, Switch, Text, TextInput, Title, Tooltip } from '@mantine/core';
import { RMSection, RMSectionBody, RMSectionHeader } from '@railmapgen/mantine-components';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { MdOutlineInfo } from 'react-icons/md';
import { RmgStyle } from '../../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../../redux';
import {
    toggleStationSecondaryName,
    updateStationName,
    updateStationNum,
    updateStationSecondaryName,
} from '../../../redux/param/action';
import classes from '../side-panel.module.css';

export default function InfoSection() {
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const selectedStation = useRootSelector(state => state.app.selectedStation);
    console.log('InfoSection:: Rendering for', selectedStation);
    const style = useRootSelector(state => state.param.style);
    const { num, localisedName, localisedSecondaryName } = useRootSelector(
        state => state.param.stn_list[selectedStation]
    );

    return (
        <RMSection>
            <RMSectionHeader>
                <Group gap={4} align="center">
                    <Title order={3} size="h4">
                        {t('StationSidePanel.info.title')}
                    </Title>
                    <Tooltip
                        multiline
                        w={280}
                        position="bottom-start"
                        events={{ hover: true, focus: true, touch: true }}
                        label={
                            <>
                                <Text size="sm">{t('StationSidePanel.info.nameMarkupLineBreak')}</Text>
                                <Text size="sm">{t('StationSidePanel.info.nameMarkupSuperscript')}</Text>
                            </>
                        }
                    >
                        <ActionIcon
                            variant="subtle"
                            color="gray"
                            size="sm"
                            aria-label={t('StationSidePanel.info.nameMarkup')}
                        >
                            <MdOutlineInfo />
                        </ActionIcon>
                    </Tooltip>
                </Group>
            </RMSectionHeader>

            <RMSectionBody className={clsx(classes['section-body'], classes.fields)}>
                <Group gap="xs">
                    {style === RmgStyle.GZMTR && (
                        <TextInput
                            label={t('StationSidePanel.info.num')}
                            value={num}
                            placeholder="01"
                            onChange={({ currentTarget: { value } }) =>
                                dispatch(updateStationNum(selectedStation, value))
                            }
                        />
                    )}
                    <TextInput
                        label={t('Chinese name')}
                        value={localisedName.zh ?? ''}
                        onChange={({ currentTarget: { value } }) =>
                            dispatch(updateStationName(selectedStation, 'zh', value))
                        }
                    />
                    <TextInput
                        label={t('English name')}
                        value={localisedName.en ?? ''}
                        placeholder="Jianshe 6^{th} Road"
                        onChange={({ currentTarget: { value } }) =>
                            dispatch(updateStationName(selectedStation, 'en', value))
                        }
                    />
                    {style === RmgStyle.GZMTR && (
                        <>
                            <Switch
                                label={t('Secondary names')}
                                checked={!!localisedSecondaryName}
                                onChange={({ currentTarget: { checked } }) =>
                                    dispatch(toggleStationSecondaryName(selectedStation, checked))
                                }
                            />
                            {localisedSecondaryName && (
                                <>
                                    <TextInput
                                        label={t('StationSidePanel.info.zhSecondary')}
                                        value={localisedSecondaryName?.zh ?? ''}
                                        placeholder="1号航站楼"
                                        onChange={({ currentTarget: { value } }) =>
                                            dispatch(updateStationSecondaryName(selectedStation, 'zh', value))
                                        }
                                    />
                                    <TextInput
                                        label={t('StationSidePanel.info.enSecondary')}
                                        value={localisedSecondaryName?.en ?? ''}
                                        placeholder="Terminal 1"
                                        onChange={({ currentTarget: { value } }) =>
                                            dispatch(updateStationSecondaryName(selectedStation, 'en', value))
                                        }
                                    />
                                </>
                            )}
                        </>
                    )}
                </Group>
            </RMSectionBody>
        </RMSection>
    );
}
