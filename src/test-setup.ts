import { afterEach } from 'vitest';

import { emulateViewportWidth } from '@/test-utils/viewport';
import { checkVueWarnings, recordVueWarnings } from '@/test-utils/vue-warnings';

// a Vue warning fails the test that emits it, unless the test allows it with expectVueWarning
recordVueWarnings();
afterEach(checkVueWarnings);

// before any test file imports Vuetify, which checks for `matchMedia` when its module loads; a spec in the node
// environment has no window
if (typeof window !== 'undefined') emulateViewportWidth();
