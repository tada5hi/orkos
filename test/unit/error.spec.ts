import { describe, expect, it } from 'vitest';
import { BaseError, markInstanceof } from '@ebec/core';
import {
    Application,
    ApplicationError,
    ApplicationErrorCode,
    isApplicationError,
} from '../../src';

describe('ApplicationError', () => {
    it('should extend BaseError', () => {
        const error = new ApplicationError('test');

        expect(error).toBeInstanceOf(BaseError);
    });

    it('should extend Error', () => {
        const error = new ApplicationError('test');

        expect(error).toBeInstanceOf(Error);
    });

    it('should have name set to ApplicationError', () => {
        const error = new ApplicationError('test');

        expect(error.name).toBe('ApplicationError');
    });

    it('should work with instanceof', () => {
        const error = new ApplicationError('test');

        expect(error instanceof ApplicationError).toBe(true);
    });

    it('should preserve the message', () => {
        const error = new ApplicationError('something went wrong');

        expect(error.message).toBe('something went wrong');
    });

    it('should accept options with code', () => {
        const error = new ApplicationError({
            message: 'circular dependency',
            code: ApplicationErrorCode.CIRCULAR_DEPENDENCY,
        });

        expect(error.message).toBe('circular dependency');
        expect(error.code).toBe(ApplicationErrorCode.CIRCULAR_DEPENDENCY);
    });

    it('should accept string and options arguments', () => {
        const error = new ApplicationError({
            message: 'test',
            code: ApplicationErrorCode.MODULE_NOT_FOUND,
        });

        expect(error.message).toBe('test');
        expect(error.code).toBe(ApplicationErrorCode.MODULE_NOT_FOUND);
    });
});

describe('isApplicationError', () => {
    it('should match an instance', () => {
        expect(isApplicationError(new ApplicationError('test'))).toBe(true);
    });

    it('should match an error of another package copy', () => {
        // same marker, but not the same class
        class ForeignError extends BaseError {
            constructor() {
                super('test');
                markInstanceof(this, Symbol.for('orkos/ApplicationError'));
            }
        }

        const error = new ForeignError();

        expect(error).not.toBeInstanceOf(ApplicationError);
        expect(isApplicationError(error)).toBe(true);
    });

    it('should match an error after a JSON round-trip', () => {
        const error = JSON.parse(JSON.stringify(new ApplicationError('test')));

        expect(isApplicationError(error)).toBe(true);
    });

    it.each([new BaseError('test'), new Error('test'), {}, null, undefined])('should not match %s', (input) => {
        expect(isApplicationError(input)).toBe(false);
    });
});

describe('dependency issues', () => {
    async function setup(version?: string, registered = true) {
        const noop = async () => { /* noop */ };
        const app = new Application({
            modules: [
                ...(registered ? [{
                    name: 'db', 
                    version, 
                    setup: noop, 
                }] : []),
                {
                    name: 'auth', 
                    dependencies: [{ name: 'db', version: '>=2.0.0' }], 
                    setup: noop, 
                },
            ],
        });

        return app.setup().catch((error: unknown) => error);
    }

    it('should describe a missing dependency', async () => {
        const error = await setup(undefined, false) as ApplicationError;

        expect(error.issues).toEqual([{
            type: 'item',
            code: ApplicationErrorCode.MODULE_NOT_FOUND,
            path: ['auth', 'dependencies', 'db'],
            message: error.message,
        }]);
    });

    it.each(['1.5.0', undefined])('should describe a version mismatch with %s', async (version) => {
        const error = await setup(version) as ApplicationError;

        expect(error.issues).toEqual([{
            type: 'item',
            code: ApplicationErrorCode.VERSION_MISMATCH,
            path: ['auth', 'dependencies', 'db', 'version'],
            message: error.message,
            expected: '>=2.0.0',
            received: version,
        }]);
    });
});
