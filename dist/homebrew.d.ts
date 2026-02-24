export interface HomebrewOptions {
    tap: string;
    formula: string;
    repo: string;
    tag: string;
    asset: string;
    desc?: string;
    license?: string;
    dependsOn?: string[];
    bin?: string;
}
export declare function publishHomebrew(opts: HomebrewOptions): Promise<void>;
//# sourceMappingURL=homebrew.d.ts.map