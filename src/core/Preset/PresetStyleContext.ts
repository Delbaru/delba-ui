'use client';

import { createContext } from 'react';
import type { PresetStyleOwner } from './PresetStyleOwner';

export const PresetStyleContext = createContext<PresetStyleOwner | null>(null);
