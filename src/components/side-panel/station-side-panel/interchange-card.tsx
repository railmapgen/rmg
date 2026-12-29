import { ActionIcon, Box, Fieldset, Flex, Group, Input, NativeSelect, Text } from '@mantine/core';
import { RMThemeButton } from '@railmapgen/mantine-components';
import { MonoColour } from '@railmapgen/rmg-palette-resources';
import { IntercityIcon } from '@railmapgen/svg-assets/gzmtr';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineAdd, MdOutlineContentCopy, MdOutlineDeleteOutline } from 'react-icons/md';
import {
    type ExtendedInterchangeInfo,
    FACILITIES,
    GUANGDONG_INTERCITY_NAME,
    GUANGDONG_INTERCITY_THEME,
    isGuangdongIntercity,
    RmgStyle,
} from '../../../constants/constants';
import { useRootDispatch, useRootSelector } from '../../../redux';
import { openPaletteAppClip } from '../../../redux/app/app-slice';
import classes from './interchange-card.module.css';

interface InterchangeCardProps {
    title: string;
    interchangeList: ExtendedInterchangeInfo[];
    beforeChildren?: ReactNode;
    onAdd?: (info: ExtendedInterchangeInfo) => void;
    onDelete?: (index: number) => void;
    onUpdate?: (index: number, info: ExtendedInterchangeInfo) => void;
}

export default function InterchangeCard(props: InterchangeCardProps) {
    const { title, interchangeList, beforeChildren, onAdd, onDelete, onUpdate } = props;

    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const [indexRequestedTheme, setIndexRequestedTheme] = useState<number>();

    const { paletteAppClipOutput } = useRootSelector(state => state.app);
    const { style, theme, stn_list: stationList } = useRootSelector(state => state.param);

    const cardId = useId();

    useEffect(() => {
        if (indexRequestedTheme !== undefined && paletteAppClipOutput) {
            onUpdate?.(indexRequestedTheme, { ...interchangeList[indexRequestedTheme], theme: paletteAppClipOutput });
            setIndexRequestedTheme(undefined);
        }
    }, [paletteAppClipOutput?.toString()]);

    const usedNameList = Object.values(stationList).reduce<[string[], string[]]>(
        (acc, cur) => {
            const [zhAcc, enAcc] = acc;
            return [
                [
                    ...new Set(
                        zhAcc.concat(cur.transfer.groups.flatMap(it => it.lines?.map(line => line.name[0]) ?? []))
                    ),
                ],
                [
                    ...new Set(
                        enAcc.concat(cur.transfer.groups.flatMap(it => it.lines?.map(line => line.name[1]) ?? []))
                    ),
                ],
            ];
        },
        [[], []]
    );

    const facilityOptions = [
        { value: '', label: t('None') },
        ...Object.entries(FACILITIES)
            .filter(([p]) => !['railway'].includes(p))
            .map(([f, name]) => ({ value: f, label: t(name) })),
    ];

    // Name/theme overwritten by switching an interchange to Guangdong
    // Intercity, kept for this editing session only so switching back in the
    // same session restores the normal line instead of losing it. The param
    // itself stores no extra field (see GUANGDONG_INTERCITY_NAME).
    const previousInfoRef = useRef(new Map<number, ExtendedInterchangeInfo>());

    const handleToggleGuangdongIntercity = (index: number, info: ExtendedInterchangeInfo) => {
        if (isGuangdongIntercity(info)) {
            const previous = previousInfoRef.current.get(index);
            previousInfoRef.current.delete(index);
            onUpdate?.(index, previous ?? { theme: [theme[0], '', '#aaaaaa', MonoColour.white], name: ['', ''] });
        } else {
            previousInfoRef.current.set(index, info);
            onUpdate?.(index, { ...info, theme: GUANGDONG_INTERCITY_THEME, name: GUANGDONG_INTERCITY_NAME });
        }
    };

    const handleDelete = (index: number) => {
        // Rows below the deleted one shift up, so their stashed info follows.
        previousInfoRef.current = new Map(
            [...previousInfoRef.current.entries()]
                .filter(([i]) => i !== index)
                .map(([i, info]) => [i > index ? i - 1 : i, info] as const)
        );
        onDelete?.(index);
    };

    return (
        <Fieldset className={classes.card} legend={title}>
            {beforeChildren}

            {interchangeList.length === 0 && (
                <Group className={classes['empty-stack']} gap="xs" data-testid={`interchange-card-stack`}>
                    <Text fs="italic">{t('StationSidePanel.interchange.noInterchanges')}</Text>

                    <ActionIcon
                        size="sm"
                        variant="filled"
                        aria-label={t('StationSidePanel.interchange.add')}
                        title={t('StationSidePanel.interchange.add')}
                        onClick={() => onAdd?.({ theme: [theme[0], '', '#aaaaaa', MonoColour.white], name: ['', ''] })}
                    >
                        <MdOutlineAdd />
                    </ActionIcon>
                </Group>
            )}

            {interchangeList.map((it, i) => {
                const interchangeTheme = it.theme ?? [theme[0], '', '#aaaaaa', MonoColour.white];
                const isIntercity = isGuangdongIntercity(it);
                return (
                    <Flex key={i} className={classes.stack} data-testid={`interchange-card-stack-${i}`}>
                        <Group gap="xs">
                            <RMThemeButton
                                bg={interchangeTheme[2]}
                                fg={interchangeTheme[3]}
                                disabled={isIntercity}
                                aria-label={t('Colour')}
                                title={t('Colour')}
                                onClick={() => {
                                    setIndexRequestedTheme(i);
                                    dispatch(openPaletteAppClip(interchangeTheme));
                                }}
                            >
                                Aa
                            </RMThemeButton>
                            <Input.Wrapper size="xs" label={i === 0 && t('Chinese name')} style={{ minWidth: 85 }}>
                                <Input
                                    size="xs"
                                    value={it.name[0]}
                                    disabled={isIntercity}
                                    list={`${cardId}-${i}-zh-list`}
                                    onChange={({ currentTarget: { value } }) =>
                                        onUpdate?.(i, { ...it, name: [value, it.name[1]] })
                                    }
                                />
                                <datalist id={`${cardId}-${i}-zh-list`}>
                                    {usedNameList[0].map((value, j) => (
                                        <option key={j}>{value}</option>
                                    ))}
                                </datalist>
                            </Input.Wrapper>
                            <Input.Wrapper size="xs" label={i === 0 && t('English name')}>
                                <Input
                                    size="xs"
                                    value={it.name[1]}
                                    disabled={isIntercity}
                                    list={`${cardId}-${i}-en-list`}
                                    onChange={({ currentTarget: { value } }) =>
                                        onUpdate?.(i, { ...it, name: [it.name[0], value] })
                                    }
                                />
                                <datalist id={`${cardId}-${i}-en-list`}>
                                    {usedNameList[1].map((value, j) => (
                                        <option key={j}>{value}</option>
                                    ))}
                                </datalist>
                            </Input.Wrapper>
                            {style === RmgStyle.GZMTR && (
                                <ActionIcon
                                    // No border or filled background: the pictogram
                                    // tile already has its own border, and its
                                    // colours show the pressed state. It fills the
                                    // 28px button (same height as the colour
                                    // button); the margins compensate the button's
                                    // 1px transparent border so the pictogram sits
                                    // 10px from its neighbours like the other
                                    // controls (group gap on the left, copy/delete
                                    // buttons on the right). The small radius keeps
                                    // the button from clipping the pictogram's
                                    // border corners.
                                    variant="subtle"
                                    size={28}
                                    radius={2}
                                    aria-label={t('StationSidePanel.interchange.guangdongIntercity')}
                                    aria-pressed={isIntercity}
                                    title={t('StationSidePanel.interchange.guangdongIntercity')}
                                    style={{
                                        flex: '0 0 28px',
                                        padding: 0,
                                        marginLeft: -1,
                                        marginRight: 1,
                                        alignSelf: 'flex-end',
                                    }}
                                    onClick={() => handleToggleGuangdongIntercity(i, it)}
                                >
                                    <IntercityIcon
                                        width={28}
                                        height={28}
                                        foregroundColour={isIntercity ? MonoColour.white : GUANGDONG_INTERCITY_THEME[2]}
                                        backgroundColour={isIntercity ? GUANGDONG_INTERCITY_THEME[2] : 'transparent'}
                                        aria-hidden={true}
                                    />
                                </ActionIcon>
                            )}
                            {style === RmgStyle.MTR && (
                                <NativeSelect
                                    size="xs"
                                    label={i === 0 && t('Line icon')}
                                    value={it.facility}
                                    data={facilityOptions}
                                />
                            )}
                        </Group>
                        <Flex>
                            {onAdd && i === interchangeList.length - 1 ? (
                                <ActionIcon
                                    size="sm"
                                    variant="filled"
                                    aria-label={t('StationSidePanel.interchange.copy')}
                                    title={t('StationSidePanel.interchange.copy')}
                                    onClick={() => onAdd?.(interchangeList.slice(-1)[0])} // duplicate last leg
                                >
                                    <MdOutlineContentCopy />
                                </ActionIcon>
                            ) : (
                                <Box />
                            )}

                            {onDelete && (
                                <ActionIcon
                                    size="sm"
                                    variant="outline"
                                    aria-label={t('StationSidePanel.interchange.remove')}
                                    title={t('StationSidePanel.interchange.remove')}
                                    onClick={() => handleDelete(i)}
                                >
                                    <MdOutlineDeleteOutline />
                                </ActionIcon>
                            )}
                        </Flex>
                    </Flex>
                );
            })}
        </Fieldset>
    );
}
