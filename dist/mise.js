"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.publishMise = publishMise;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const utils_1 = require("./utils");
function validate(opts) {
    const required = ['pluginRepo', 'repo', 'tool', 'asset'];
    for (const key of required) {
        if (!opts[key]) {
            throw new Error(`Missing required option: --${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`);
        }
    }
}
function generateUtils(repo, tool, assetTemplate) {
    return `#!/usr/bin/env bash
set -euo pipefail

GH_REPO="https://github.com/${repo}"
TOOL_NAME="${tool}"

fail() {
  echo -e "asdf-\${TOOL_NAME}: $*" >&2
  exit 1
}

sort_versions() {
  sed 'h; s/[+-]/\\x00/g; s/[^[:digit:][:space:]\\x00]//g; s/^\\s//; G; s/\\n/ /' |
    sort -t. -k 1,1n -k 2,2n -k 3,3n -k 4,4n |
    awk '{print $2}'
}

list_github_tags() {
  git ls-remote --tags --refs "\${GH_REPO}" |
    grep -o 'refs/tags/.*' |
    cut -d/ -f3- |
    sed 's/^v//'
}

list_all_versions() {
  list_github_tags
}

download_release() {
  local version="$1"
  local filename="$2"
  local asset="${assetTemplate.replace('{version}', '${version}')}"
  local url="\${GH_REPO}/releases/download/v\${version}/\${asset}"

  echo "* Downloading \${TOOL_NAME} release \${version}..."

  local curl_opts=(-fsSL)
  if [ -n "\${GITHUB_API_TOKEN:-}" ]; then
    curl_opts+=(-H "Authorization: token \${GITHUB_API_TOKEN}")
  fi

  curl "\${curl_opts[@]}" -o "\${filename}" "\${url}" || fail "Could not download \${url}"
}
`;
}
function generateListAll() {
    return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

list_all_versions | sort_versions | xargs echo
`;
}
function generateDownload() {
    return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

mkdir -p "\${ASDF_DOWNLOAD_PATH}"

release_file="\${ASDF_DOWNLOAD_PATH}/\${TOOL_NAME}-\${ASDF_INSTALL_VERSION}.tgz"

download_release "\${ASDF_INSTALL_VERSION}" "\${release_file}"
`;
}
function generateInstallNpm(tool) {
    return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

if [ "\${ASDF_INSTALL_TYPE}" != "version" ]; then
  fail "asdf-\${TOOL_NAME} supports release installs only"
fi

(
  mkdir -p "\${ASDF_INSTALL_PATH}"

  release_file="\${ASDF_DOWNLOAD_PATH}/\${TOOL_NAME}-\${ASDF_INSTALL_VERSION}.tgz"

  npm install --global --prefix "\${ASDF_INSTALL_PATH}" "\${release_file}"

  test -x "\${ASDF_INSTALL_PATH}/bin/${tool}" ||
    fail "Expected \${ASDF_INSTALL_PATH}/bin/${tool} to be executable."

  echo "\${TOOL_NAME} \${ASDF_INSTALL_VERSION} installation was successful!"
) || (
  rm -rf "\${ASDF_INSTALL_PATH}"
  fail "An error occurred while installing \${TOOL_NAME} \${ASDF_INSTALL_VERSION}."
)
`;
}
function generateInstallBinary(tool) {
    return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

if [ "\${ASDF_INSTALL_TYPE}" != "version" ]; then
  fail "asdf-\${TOOL_NAME} supports release installs only"
fi

(
  mkdir -p "\${ASDF_INSTALL_PATH}/bin"

  release_file="\${ASDF_DOWNLOAD_PATH}/\${TOOL_NAME}-\${ASDF_INSTALL_VERSION}.tgz"

  tar -xzf "\${release_file}" -C "\${ASDF_INSTALL_PATH}/bin" --strip-components=1 2>/dev/null ||
    tar -xzf "\${release_file}" -C "\${ASDF_INSTALL_PATH}/bin"

  chmod +x "\${ASDF_INSTALL_PATH}/bin/${tool}"

  test -x "\${ASDF_INSTALL_PATH}/bin/${tool}" ||
    fail "Expected \${ASDF_INSTALL_PATH}/bin/${tool} to be executable."

  echo "\${TOOL_NAME} \${ASDF_INSTALL_VERSION} installation was successful!"
) || (
  rm -rf "\${ASDF_INSTALL_PATH}"
  fail "An error occurred while installing \${TOOL_NAME} \${ASDF_INSTALL_VERSION}."
)
`;
}
function generateLatestStable() {
    return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

list_all_versions |
  sort_versions |
  grep -vE '(rc|beta|alpha|dev|pre)' |
  tail -1 |
  xargs echo
`;
}
async function publishMise(opts) {
    validate(opts);
    // Check if the plugin repo already exists on GitHub
    let repoExists = false;
    try {
        (0, utils_1.runCapture)(`gh repo view ${opts.pluginRepo} --json name 2>/dev/null`);
        repoExists = true;
    }
    catch { }
    if (repoExists) {
        // Clone, regenerate, and push if changed
        console.error(`Plugin repo ${opts.pluginRepo} exists. Updating...`);
        const workDir = (0, utils_1.tmpDir)();
        (0, utils_1.runCapture)(`git clone https://github.com/${opts.pluginRepo}.git "${workDir}"`);
        writePluginFiles(workDir, opts);
        // Check for changes
        (0, utils_1.runCapture)(`git -C "${workDir}" add -A`);
        try {
            (0, utils_1.runCapture)(`git -C "${workDir}" diff --cached --quiet`);
            console.error('Plugin is already up to date.');
        }
        catch {
            (0, utils_1.runCapture)(`git -C "${workDir}" commit -m "update plugin scripts"`);
            (0, utils_1.runCapture)(`git -C "${workDir}" push`);
            console.error(`Pushed updates to ${opts.pluginRepo}`);
        }
        fs.rmSync(workDir, { recursive: true, force: true });
    }
    else {
        // Create from scratch
        console.error(`Creating plugin repo ${opts.pluginRepo}...`);
        const workDir = (0, utils_1.tmpDir)();
        writePluginFiles(workDir, opts);
        (0, utils_1.runCapture)(`git -C "${workDir}" init`);
        (0, utils_1.runCapture)(`git -C "${workDir}" add -A`);
        (0, utils_1.runCapture)(`git -C "${workDir}" commit -m "initial asdf/mise plugin for ${opts.tool}"`);
        const [owner, name] = opts.pluginRepo.split('/');
        (0, utils_1.runCapture)(`gh repo create ${opts.pluginRepo} --public --source="${workDir}" --push --description "asdf/mise plugin for ${opts.tool}"`);
        fs.rmSync(workDir, { recursive: true, force: true });
        console.error(`Created ${opts.pluginRepo}`);
    }
    console.log(`mise: ${opts.pluginRepo} (${opts.tool})`);
    console.log(`  install: mise plugin install ${opts.tool} https://github.com/${opts.pluginRepo}`);
    console.log(`  use:     mise use -g ${opts.tool}@latest`);
}
function writePluginFiles(dir, opts) {
    const binDir = path.join(dir, 'bin');
    const libDir = path.join(dir, 'lib');
    fs.mkdirSync(binDir, { recursive: true });
    fs.mkdirSync(libDir, { recursive: true });
    fs.writeFileSync(path.join(libDir, 'utils.bash'), generateUtils(opts.repo, opts.tool, opts.asset));
    const scripts = {
        'list-all': generateListAll(),
        'download': generateDownload(),
        'install': opts.type === 'npm' ? generateInstallNpm(opts.tool) : generateInstallBinary(opts.tool),
        'latest-stable': generateLatestStable(),
    };
    for (const [name, content] of Object.entries(scripts)) {
        const filePath = path.join(binDir, name);
        fs.writeFileSync(filePath, content);
        fs.chmodSync(filePath, 0o755);
    }
}
//# sourceMappingURL=mise.js.map