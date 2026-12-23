'use client';
import PulseView from './PulseView';
import { usePulse } from './usePulse';

export default function PulseApp() {
  return <PulseView v={usePulse()} />;
}
