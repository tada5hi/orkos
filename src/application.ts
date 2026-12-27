/*
 * Copyright (c) 2025-2026.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { IssueItem } from '@ebec/core';
import { defineIssueItem, isError } from '@ebec/core';
import type { IContainer } from 'eldin';
import { Container } from 'eldin';
import semver from 'semver';
import { ApplicationErrorCode, ModuleStatus } from './constants.ts';
import { ApplicationError } from './error.ts';
import { resolveExternalModules } from './resolve.ts';
import type {
    ApplicationContext,
    ExternalModuleReference,
    IApplication,
    IModule,
    ModuleDependency,
    ModuleInput,
    ModuleOptions,
    SetupOptions,
} from './types.ts';

export class Application implements IApplication {
    public readonly container: IContainer;

    protected modules: Map<string, IModule>;

    protected modulesOrdered: IModule[];

    protected modulesPending: ExternalModuleReference[];

    protected modulesExternal: ExternalModuleReference[];

    /**
     * Modules installed by the external resolution, including dependencies and sub-modules.
     */
    protected modulesResolved: Set<IModule>;

    protected moduleStatus: Map<string, ModuleStatus>;

    protected autoInstall: boolean;

    protected maxResolveDepth: number;

    constructor(context?: ApplicationContext) {
        this.container = context?.container ?? new Container();
        this.modules = new Map();
        this.modulesOrdered = [];
        this.modulesPending = [];
        this.modulesExternal = [];
        this.modulesResolved = new Set();
        this.moduleStatus = new Map();
        this.autoInstall = context?.autoInstall ?? false;
        this.maxResolveDepth = context?.maxResolveDepth ?? 10;

        if (context?.modules) {
            this.addModules(context.modules);
        }
    }

    addModule(module: ModuleInput): void {
        if (typeof module === 'string') {
            this.modulesPending.push({
                name: module,
                source: 'explicit',
            });

            return;
        }

        if (Array.isArray(module)) {
            this.modulesPending.push({
                name: module[0],
                options: module[1] as ModuleOptions,
                source: 'explicit',
            });

            return;
        }

        for (const child of module.modules ?? []) {
            // may be shared by several modules
            if (this.modules.get(child.name) !== child) {
                this.addModule(child);
            }
        }

        this.modules.set(module.name, module);
        this.moduleStatus.set(module.name, ModuleStatus.Pending);
    }

    addModules(modules: ModuleInput[]): void {
        modules.forEach((module) => this.addModule(module));
    }

    getModuleStatus(name: string): ModuleStatus {
        const status = this.moduleStatus.get(name);

        if (status === undefined) {
            throw new ApplicationError({
                message: `Module "${name}" is not registered`,
                code: ApplicationErrorCode.MODULE_NOT_REGISTERED,
            });
        }

        return status;
    }

    getStatus(): Map<string, ModuleStatus> {
        return new Map(this.moduleStatus);
    }

    async setup(options?: SetupOptions): Promise<void> {
        const resolveCache = options?.resolveCache ?? true;

        if (this.modulesPending.length > 0 || !resolveCache) {
            await this.resolveExternals(resolveCache);
        }

        this.modulesOrdered = this.resolveOrder();

        for (const module of this.modulesOrdered) {
            this.moduleStatus.set(module.name, ModuleStatus.SettingUp);

            try {
                await module.setup(this.container);
                this.moduleStatus.set(module.name, ModuleStatus.Ready);
            } catch (error) {
                this.moduleStatus.set(module.name, ModuleStatus.Failed);

                await this.notifyError(module, error as Error);

                // teardown failures are reflected in the module status, but must not mask the setup error
                await this.teardownModules(this.modulesOrdered);

                throw error;
            }
        }

        for (const module of this.modulesOrdered) {
            await module.onReady?.(this.container);
        }
    }

    async teardown(): Promise<void> {
        const failures = await this.teardownModules(this.modulesOrdered);

        if (failures.size > 0) {
            throw new ApplicationError({
                message: `Teardown failed for: ${Array.from(failures.keys()).join(', ')}`,
                code: ApplicationErrorCode.MODULE_TEARDOWN_FAILED,
                errors: Array.from(failures.values()),
            });
        }
    }

    protected async notifyError(module: IModule, error: Error): Promise<void> {
        try {
            await module.onError?.(error, this.container);
        } catch {
            // must not mask the original error
        }
    }

    protected async resolveExternals(useCache: boolean): Promise<void> {
        const pending = useCache ?
            [...this.modulesPending] :
            [...this.modulesExternal, ...this.modulesPending];

        if (pending.length === 0) {
            return;
        }

        const modules = new Map(this.modules);

        if (!useCache) {
            // Remove previously resolved modules so they can be re-resolved
            for (const module of this.modulesResolved) {
                // the name may be taken by a module of the host application
                if (modules.get(module.name) === module) {
                    modules.delete(module.name);
                }
            }
        }

        const known = new Set(modules.values());

        await resolveExternalModules({
            pending,
            registered: modules,
            autoInstall: this.autoInstall,
            maxDepth: this.maxResolveDepth,
        });

        // Apply the result only when everything was resolved, so a failed attempt can be repeated
        const status = new Map<string, ModuleStatus>();
        const resolved = new Set<IModule>(useCache ? this.modulesResolved : []);

        for (const [name, module] of modules) {
            if (known.has(module)) {
                status.set(name, this.moduleStatus.get(name)!);
            } else {
                status.set(name, ModuleStatus.Pending);
                resolved.add(module);
            }
        }

        this.modules = modules;
        this.moduleStatus = status;
        this.modulesResolved = resolved;
        // dependencies are discovered again on re-resolution, so only explicit references are kept
        this.modulesExternal = [...this.modulesExternal, ...this.modulesPending];
        this.modulesPending = [];
    }

    /**
     * Tear down all ready modules in reverse order. A failure does not prevent
     * the remaining modules from tearing down.
     *
     * @returns The errors of the failed modules by module name.
     */
    protected async teardownModules(modules: IModule[]): Promise<Map<string, Error>> {
        const failures = new Map<string, Error>();

        for (const module of [...modules].reverse()) {
            if (this.moduleStatus.get(module.name) !== ModuleStatus.Ready) {
                continue;
            }

            this.moduleStatus.set(module.name, ModuleStatus.TearingDown);

            try {
                await module.teardown?.(this.container);
                this.moduleStatus.set(module.name, ModuleStatus.TornDown);
            } catch (e) {
                const error = isError(e) ?
                    e :
                    new Error(`Teardown of module "${module.name}" threw a non-error value`, { cause: e });

                this.moduleStatus.set(module.name, ModuleStatus.Failed);
                failures.set(module.name, error);

                await this.notifyError(module, error);
            }
        }

        return failures;
    }

    protected resolveOrder(): IModule[] {
        const names = Array.from(this.modules.keys());
        const registered = new Set(names);
        const inDegree = new Map<string, number>();
        const adjacency = new Map<string, string[]>();

        names.forEach((name) => {
            inDegree.set(name, 0);
            adjacency.set(name, []);
        });

        names.forEach((name) => {
            const module = this.modules.get(name)!;

            if (!module.dependencies) {
                return;
            }

            module.dependencies.forEach((raw) => {
                const dep = this.normalizeDependency(raw);

                if (!registered.has(dep.name)) {
                    if (dep.optional) {
                        return;
                    }

                    throw this.createDependencyError({
                        message: `Module "${name}" depends on "${dep.name}", which is not registered`,
                        code: ApplicationErrorCode.MODULE_NOT_FOUND,
                        path: [name, 'dependencies', dep.name],
                    });
                }

                this.validateDependencyVersion(module.name, dep);

                adjacency.get(dep.name)!.push(name);
                inDegree.set(name, inDegree.get(name)! + 1);
            });
        });

        const queue: string[] = names.filter((name) => inDegree.get(name) === 0);

        const sorted: IModule[] = [];

        while (queue.length > 0) {
            const current = queue.shift()!;

            sorted.push(this.modules.get(current)!);

            const neighbors = adjacency.get(current)!;

            for (const neighbor of neighbors) {
                const newDegree = inDegree.get(neighbor)! - 1;

                inDegree.set(neighbor, newDegree);

                if (newDegree === 0) {
                    queue.push(neighbor);
                }
            }
        }

        if (sorted.length !== this.modules.size) {
            const remaining = names
                .filter((name) => sorted.every((m) => !(m.name === name)));

            throw new ApplicationError({
                message: `Circular module dependency detected involving: ${remaining.join(', ')}`,
                code: ApplicationErrorCode.CIRCULAR_DEPENDENCY,
            });
        }

        return sorted;
    }

    protected normalizeDependency(dep: string | ModuleDependency): ModuleDependency {
        if (typeof dep === 'string') {
            return { name: dep };
        }

        return dep;
    }

    protected createDependencyError(
        issue: Pick<IssueItem, 'message' | 'path' | 'expected' | 'received'> & { code: ApplicationErrorCode },
    ): ApplicationError {
        return new ApplicationError({
            message: issue.message,
            code: issue.code,
            issues: [defineIssueItem<string>(issue)],
        });
    }

    protected validateDependencyVersion(moduleName: string, dep: ModuleDependency): void {
        if (!dep.version) {
            return;
        }

        const target = this.modules.get(dep.name);

        if (!target) {
            return;
        }

        if (!target.version) {
            throw this.createDependencyError({
                message: `Module "${moduleName}" requires "${dep.name}" version ${dep.version}, but "${dep.name}" does not declare a version`,
                code: ApplicationErrorCode.VERSION_MISMATCH,
                path: [moduleName, 'dependencies', dep.name, 'version'],
                expected: dep.version,
                received: target.version,
            });
        }

        // a pre-release is registered on purpose, so it may satisfy ranges below it
        if (!semver.satisfies(target.version, dep.version, { includePrerelease: true })) {
            throw this.createDependencyError({
                message: `Module "${moduleName}" requires "${dep.name}" version ${dep.version}, but version ${target.version} is registered`,
                code: ApplicationErrorCode.VERSION_MISMATCH,
                path: [moduleName, 'dependencies', dep.name, 'version'],
                expected: dep.version,
                received: target.version,
            });
        }
    }
}
