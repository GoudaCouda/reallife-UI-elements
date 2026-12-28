import React from 'react';
import {DominoDeleteAll} from '../components';

const DEMO_KEYS = [
  {id: 'prod', label: 'Production server', maskedKey: 'fn_live_••••••••84k2', meta: 'Last used 2m ago'},
  {id: 'ci', label: 'CI deploy hook', maskedKey: 'fn_live_••••••••39mQ', meta: 'Last used 4h ago'},
  {id: 'staging', label: 'Staging readonly', maskedKey: 'fn_test_••••••••7pRx', meta: 'Last used 2d ago'},
];

export const DominoDemo: React.FC<{soundEnabled: boolean}> = ({soundEnabled}) => {
  return <DominoDeleteAll items={DEMO_KEYS} soundEnabled={soundEnabled} />;
};
