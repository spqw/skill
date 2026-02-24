export declare function run(cmd: string, opts?: {
    cwd?: string;
    silent?: boolean;
}): string;
export declare function runCapture(cmd: string, opts?: {
    cwd?: string;
}): string;
export declare function sha256File(filePath: string): string;
export declare function downloadFile(url: string, dest: string): Promise<void>;
export declare function tmpDir(): string;
export declare function sedInPlace(file: string, search: string, replace: string): void;
/** Regex-based sed: search is already a regex pattern string */
export declare function sedRegex(file: string, pattern: RegExp, replacement: string): void;
//# sourceMappingURL=utils.d.ts.map