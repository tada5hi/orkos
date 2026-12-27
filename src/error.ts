/*
 * Copyright (c) 2025-2026.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { ErrorInput, IBaseError } from '@ebec/core';
import { BaseError, markInstanceof, matchesInstanceof } from '@ebec/core';

const APPLICATION_ERROR_INSTANCE = Symbol.for('orkos/ApplicationError');

/**
 * Thrown on circular dependencies, missing required modules, version constraint
 * violations, or external module resolution failures.
 *
 * Uses error codes from {@link ApplicationErrorCode} for programmatic handling.
 */
export class ApplicationError extends BaseError {
    constructor(input?: ErrorInput) {
        super(input);
        markInstanceof(this, APPLICATION_ERROR_INSTANCE);
    }
}

/**
 * Check whether the input is an {@link ApplicationError}, including one of another
 * copy of this package or one parsed from its JSON form. The latter is plain data
 * without error methods, and the check does not validate untrusted input.
 */
export function isApplicationError(input: unknown): input is IBaseError {
    return matchesInstanceof(input, APPLICATION_ERROR_INSTANCE);
}
