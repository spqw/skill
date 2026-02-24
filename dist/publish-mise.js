#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mise_1 = require("./mise");
function printHelp() {
    console.error(`publish-mise - Create/update an asdf plugin repo for mise

Usage:
  publish-mise [options]

Options:
  --plugin-repo <owner/repo>  asdf plugin repo (e.g. spqw/asdf-vcopilot)
  --repo <owner/repo>         Source GitHub repo (e.g. spqw/lib-copilot)
  --tool <name>               Tool binary name (e.g. vcopilot)
  --asset <pattern>           Asset filename template with {version} placeholder
  --type <npm|binary>         Install type (default: npm)
  -h, --help                  Show this help
  -v, --version               Show version

Example:
  publish-mise \\
    --plugin-repo spqw/asdf-vcopilot \\
    --repo spqw/lib-copilot \\
    --tool vcopilot \\
    --asset "vcopilot-{version}.tgz" \\
    --type npm
`);
}
function parseArgs(argv) {
    const result = { flags: {} };
    let i = 0;
    while (i < argv.length) {
        const arg = argv[i];
        if (arg === '-h' || arg === '--help') {
            printHelp();
            process.exit(0);
        }
        else if (arg === '-v' || arg === '--version') {
            const pkg = require('../package.json');
            console.log(`publish-mise ${pkg.version}`);
            process.exit(0);
        }
        else if (arg.startsWith('--') && i + 1 < argv.length) {
            const key = arg.slice(2);
            result.flags[key] = argv[++i];
        }
        i++;
    }
    return result;
}
async function main() {
    const args = parseArgs(process.argv.slice(2));
    await (0, mise_1.publishMise)({
        pluginRepo: args.flags['plugin-repo'],
        repo: args.flags['repo'],
        tool: args.flags['tool'],
        asset: args.flags['asset'],
        type: args.flags['type'] || 'npm',
    });
}
main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
});
//# sourceMappingURL=publish-mise.js.map