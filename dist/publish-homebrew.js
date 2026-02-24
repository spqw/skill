#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const homebrew_1 = require("./homebrew");
function printHelp() {
    console.error(`publish-homebrew - Update a Homebrew tap formula from a GitHub release

Usage:
  publish-homebrew [options]

Options:
  --tap <owner/repo>        Homebrew tap repo (e.g. spqw/homebrew-tap)
  --formula <name>          Formula name (e.g. vcopilot)
  --repo <owner/repo>       Source GitHub repo (e.g. spqw/lib-copilot)
  --tag <tag>               Release tag (e.g. v1.0.7)
  --asset <filename>        Release asset filename (e.g. vcopilot-1.0.7.tgz)
  --desc <text>             Formula description
  --license <id>            License identifier (default: MIT)
  --depends-on <formula>    Dependency (repeatable)
  --bin <name>              Binary name exposed by the formula
  -h, --help                Show this help
  -v, --version             Show version

Example:
  publish-homebrew \\
    --tap spqw/homebrew-tap \\
    --formula vcopilot \\
    --repo spqw/lib-copilot \\
    --tag v1.0.7 \\
    --asset vcopilot-1.0.7.tgz \\
    --depends-on node \\
    --bin vcopilot
`);
}
function parseArgs(argv) {
    const result = { flags: {}, multiFlags: {} };
    let i = 0;
    while (i < argv.length) {
        const arg = argv[i];
        if (arg === '-h' || arg === '--help') {
            printHelp();
            process.exit(0);
        }
        else if (arg === '-v' || arg === '--version') {
            const pkg = require('../package.json');
            console.log(`publish-homebrew ${pkg.version}`);
            process.exit(0);
        }
        else if (arg.startsWith('--') && i + 1 < argv.length) {
            const key = arg.slice(2);
            const val = argv[++i];
            result.flags[key] = val;
            if (!result.multiFlags[key])
                result.multiFlags[key] = [];
            result.multiFlags[key].push(val);
        }
        i++;
    }
    return result;
}
async function main() {
    const args = parseArgs(process.argv.slice(2));
    await (0, homebrew_1.publishHomebrew)({
        tap: args.flags['tap'],
        formula: args.flags['formula'],
        repo: args.flags['repo'],
        tag: args.flags['tag'],
        asset: args.flags['asset'],
        desc: args.flags['desc'],
        license: args.flags['license'] || 'MIT',
        dependsOn: args.multiFlags['depends-on'] || [],
        bin: args.flags['bin'],
    });
}
main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
});
//# sourceMappingURL=publish-homebrew.js.map