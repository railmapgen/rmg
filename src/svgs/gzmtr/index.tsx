import type { ReactNode } from 'react';
import type { CanvasType } from '../../constants/constants';
import RailMapGZMTR from './rail-map/railmap-gzmtr';
import RunInGZMTR from './runin/runin-gzmtr';

const gzmtrSvgs: Partial<Record<CanvasType, ReactNode>> = {
    runin: <RunInGZMTR />,
    railmap: <RailMapGZMTR />,
};

export default gzmtrSvgs;
