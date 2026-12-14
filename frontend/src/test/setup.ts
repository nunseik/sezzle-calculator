import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Unmount rendered components between tests (no vitest globals, so RTL can't do it itself).
afterEach(cleanup)
