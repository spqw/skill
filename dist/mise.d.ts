export interface MiseOptions {
    pluginRepo: string;
    repo: string;
    tool: string;
    asset: string;
    type: 'npm' | 'binary';
}
export declare function publishMise(opts: MiseOptions): Promise<void>;
//# sourceMappingURL=mise.d.ts.map