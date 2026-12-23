import type { ReactNode } from 'react';
import type { CanvasType } from '../../constants/constants';
import DestinationMTR from './destination-mtr';
import { FONTS as PlatformNumFonts } from './platform-number';
import RailMapMTR from './railmap-mtr';
import { FONTS as StationNameFonts } from './station/station-name/station-name';

const mtrSvgs: Partial<Record<CanvasType, ReactNode>> = {
    destination: <DestinationMTR />,
    railmap: <RailMapMTR />,
};

export const mtrFonts = [...StationNameFonts, ...PlatformNumFonts];

export default mtrSvgs;
