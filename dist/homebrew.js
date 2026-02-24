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
exports.publishHomebrew = publishHomebrew;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const utils_1 = require("./utils");
function validate(opts) {
    const required = ['tap', 'formula', 'repo', 'tag', 'asset'];
    for (const key of required) {
        if (!opts[key]) {
            throw new Error(`Missing required option: --${key}`);
        }
    }
}
async function publishHomebrew(opts) {
    validate(opts);
    const version = opts.tag.replace(/^v/, '');
    const assetUrl = `https://github.com/${opts.repo}/releases/download/${opts.tag}/${opts.asset}`;
    const formulaName = opts.formula;
    const className = formulaName.charAt(0).toUpperCase() + formulaName.slice(1).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    // 1. Download the asset to compute SHA256
    console.error(`Downloading ${assetUrl}...`);
    const tmp = (0, utils_1.tmpDir)();
    const assetPath = path.join(tmp, opts.asset);
    await (0, utils_1.downloadFile)(assetUrl, assetPath);
    const sha256 = (0, utils_1.sha256File)(assetPath);
    console.error(`SHA256: ${sha256}`);
    // 2. Clone the tap repo
    console.error(`Cloning tap ${opts.tap}...`);
    const tapDir = (0, utils_1.tmpDir)();
    (0, utils_1.runCapture)(`git clone https://github.com/${opts.tap}.git "${tapDir}"`);
    const formulaPath = path.join(tapDir, 'Formula', `${formulaName}.rb`);
    // 3. Create or update the formula
    if (fs.existsSync(formulaPath)) {
        // Update existing formula
        console.error(`Updating formula ${formulaName}.rb...`);
        (0, utils_1.sedRegex)(formulaPath, /url ".*"/, `url "${assetUrl}"`);
        (0, utils_1.sedRegex)(formulaPath, /sha256 ".*"/, `sha256 "${sha256}"`);
    }
    else {
        // Create new formula
        console.error(`Creating formula ${formulaName}.rb...`);
        fs.mkdirSync(path.join(tapDir, 'Formula'), { recursive: true });
        const deps = (opts.dependsOn || ['node']).map(d => `  depends_on "${d}"`).join('\n');
        const binName = opts.bin || formulaName;
        const desc = opts.desc || `${formulaName} CLI tool`;
        const license = opts.license || 'MIT';
        const formula = `class ${className} < Formula
  desc "${desc}"
  homepage "https://github.com/${opts.repo}"
  url "${assetUrl}"
  sha256 "${sha256}"
  license "${license}"

${deps}

  def install
    system "npm", "install", "--production", *std_npm_args
    bin.install_symlink libexec/"bin/${binName}"
  end

  test do
    assert_match "${formulaName}", shell_output("\#{bin}/${binName} --help 2>&1", 0)
  end
end
`;
        fs.writeFileSync(formulaPath, formula);
    }
    // 4. Commit and push
    (0, utils_1.runCapture)(`git -C "${tapDir}" add Formula/${formulaName}.rb`);
    // Check if there are changes to commit
    try {
        (0, utils_1.runCapture)(`git -C "${tapDir}" diff --cached --quiet`);
        console.error('Formula is already up to date.');
    }
    catch {
        (0, utils_1.runCapture)(`git -C "${tapDir}" commit -m "${formulaName} ${version}"`);
        (0, utils_1.runCapture)(`git -C "${tapDir}" push`);
        console.error(`Pushed ${formulaName} ${version} to ${opts.tap}`);
    }
    // 5. Cleanup
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(tapDir, { recursive: true, force: true });
    console.log(`homebrew: ${opts.tap}/${formulaName}@${version}`);
}
//# sourceMappingURL=homebrew.js.map