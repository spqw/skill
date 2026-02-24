#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const homebrew_1 = require("./homebrew");
const mise_1 = require("./mise");
function printHelp() {
    console.error(`skill - Publish CLI tools to Homebrew and mise

Usage:
  skill publish homebrew [options]    Update a Homebrew tap formula
  skill publish mise [options]        Create/update an asdf plugin for mise

Homebrew options:
  --tap <owner/repo>        Homebrew tap repo (e.g. spqw/homebrew-tap)
  --formula <name>          Formula name (e.g. vcopilot)
  --repo <owner/repo>       Source GitHub repo (e.g. spqw/lib-copilot)
  --tag <tag>               Release tag (e.g. v1.0.7)
  --asset <pattern>         Release asset filename (e.g. vcopilot-1.0.7.tgz)
  --desc <text>             Formula description
  --license <id>            License identifier (default: MIT)
  --depends-on <formula>    Dependency (repeatable)
  --bin <name>              Binary name exposed by the formula

Mise options:
  --plugin-repo <owner/repo>  asdf plugin repo (e.g. spqw/asdf-vcopilot)
  --repo <owner/repo>         Source GitHub repo (e.g. spqw/lib-copilot)
  --tool <name>               Tool binary name (e.g. vcopilot)
  --asset <pattern>           Asset filename template with {version} placeholder
  --type <npm|binary>         Install type (default: npm)

Common options:
  -h, --help                Show this help
  -v, --version             Show version
`);
}
function parseArgs(argv) {
    const result = {
        command: argv[0] || '',
        subcommand: argv[1] || '',
        flags: {},
        multiFlags: {},
    };
    let i = 2;
    while (i < argv.length) {
        const arg = argv[i];
        if (arg === '-h' || arg === '--help') {
            printHelp();
            process.exit(0);
        }
        else if (arg === '-v' || arg === '--version') {
            const pkg = require('../package.json');
            console.log(`skill ${pkg.version}`);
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
    if (!args.command || args.command === '-h' || args.command === '--help') {
        printHelp();
        process.exit(args.command ? 0 : 1);
    }
    if (args.command === '-v' || args.command === '--version') {
        const pkg = require('../package.json');
        console.log(`skill ${pkg.version}`);
        process.exit(0);
    }
    if (args.command === 'publish') {
        if (args.subcommand === 'homebrew') {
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
        else if (args.subcommand === 'mise') {
            await (0, mise_1.publishMise)({
                pluginRepo: args.flags['plugin-repo'],
                repo: args.flags['repo'],
                tool: args.flags['tool'],
                asset: args.flags['asset'],
                type: args.flags['type'] || 'npm',
            });
        }
        else {
            console.error(`Unknown publish target: ${args.subcommand}`);
            console.error('Available: homebrew, mise');
            process.exit(1);
        }
    }
    else {
        console.error(`Unknown command: ${args.command}`);
        printHelp();
        process.exit(1);
    }
}
main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
});
//# sourceMappingURL=cli.js.map