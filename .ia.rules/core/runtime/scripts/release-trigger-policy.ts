// Autor: JeanCarloEM.com
// Site do Autor: https://jeancarloem.com
// Repositorio: https://github.com/jcempro/agents.md
// Licenca: Mozilla Public License 2.0
// Site da Licenca: https://www.mozilla.org/MPL/2.0/
// Resumo da Licenca: uso, copia, modificacao e distribuicao permitidos conforme os termos da MPL-2.0.
// Disclaimer: fornecido AS IS, sem garantias de qualquer tipo.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { assertRepositoryTarget, resolveRepositoryBoundary, replaceRepositoryFile } = require("./repository-boundary");

/** Executa resolveExistingReleaseTrigger no fluxo deste módulo; centraliza contrato reutilizável e preserva validações do chamador. */
function resolveExistingReleaseTrigger(existingVersion, requestedVersion, published) {
  if (existingVersion === requestedVersion) {
    return "preserve";
  }
  return published ? "replace" : "conflict";
}

/** Mantém o ZIP documental fora da seleção por extensão dos atualizadores legados. */
function documentationArchiveName(version) {
  return `documentation-v${version}.pkzip`;
}

/** Confirma no GitHub que todos os ativos obrigatórios terminaram o upload. */
function assertReleaseAssets(version, assets, code = "ASSETS_RELEASE_INCOMPLETOS") {
  for (const name of [`agents-v${version}.zip`, "release-note.txt", documentationArchiveName(version)]) {
    if (!Array.isArray(assets) || !assets.some((asset) => asset.name === name && asset.size > 0 && String(asset.state).toLowerCase() === "uploaded")) {
      throw new Error(`${code}:${name}`);
    }
  }
  if (assets.filter(asset => /\.zip$/iu.test(asset.name)).length !== 1) throw new Error(`${code}:ZIP_NORMATIVO_AMBIGUO`);
}

/** Calcula a impressão dos bytes reais. Não normaliza binários ou finais de linha. */
function digest(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

/** Resolve a lista positiva do consumidor sem invocar hooks nem escrever no ensaio. */
function productPlan(root, version, declaration) {
  const boundary = resolveRepositoryBoundary(root);
  const assets = declaration?.assets;
  if (!Array.isArray(assets) || !assets.length) throw new Error("RELEASE_PRODUTO_AUSENTE:agentsGovernance.release.assets");
  if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/u.test(version)) throw new Error("RELEASE_PRODUTO_VERSAO_INVALIDA");
  const directory = "dist/releases/v" + version;
  const destination = assertRepositoryTarget(boundary, directory);
  const reserved = new Set(["release.json", "release-note.txt", documentationArchiveName(version)]);
  const files = [];
  for (const item of assets) {
    const name = typeof item?.name === "string" && item.name.replaceAll("{version}", version);
    const source = typeof item?.source === "string" && item.source.replaceAll("{version}", version);
    if (!name || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/u.test(name) || name.endsWith(".") ||
        /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(name) || reserved.has(name.toLowerCase())) {
      throw new Error("RELEASE_PRODUTO_NOME_INVALIDO");
    }
    if (!source || !/^[\w./-]+$/u.test(source) || source.split("/").some(part => !part || part.startsWith(".")) ||
        /^dist\/releases\//iu.test(source) || files.some(file => file.source.toLowerCase() === source.toLowerCase())) {
      throw new Error("RELEASE_PRODUTO_ORIGEM_INVALIDA");
    }
    reserved.add(name.toLowerCase());
    files.push({ name, source });
  }
  const plan = { profile: "consumer", version, directory, files };
  if (fs.existsSync(destination)) return verifyProduct(root, plan);
  for (const file of files) {
    const input = assertRepositoryTarget(boundary, file.source);
    if (!fs.statSync(input, { throwIfNoEntry: false })?.isFile() || !fs.statSync(input).size) {
      throw new Error("RELEASE_PRODUTO_ARQUIVO_AUSENTE:" + file.source);
    }
    file.sha256 = digest(fs.readFileSync(input));
  }
  return plan;
}

/** Confere somente os destinos declarados e o vínculo com a revisão de preparo da mesma linha Git. */
function verifyProduct(root, plan) {
  const boundary = resolveRepositoryBoundary(root);
  const output = assertRepositoryTarget(boundary, plan.directory);
  const metadata = JSON.parse(fs.readFileSync(assertRepositoryTarget(boundary, path.join(output, "release.json")), "utf8"));
  const expected = [...plan.files, { name: "release-note.txt" }, { name: documentationArchiveName(plan.version) }];
  if (metadata.version !== plan.version || metadata.profile !== plan.profile || !/^[0-9a-f]{40,64}$/u.test(metadata.commit) ||
      !Array.isArray(metadata.assets) || metadata.assets.length !== expected.length ||
      fs.readdirSync(output).length !== expected.length + 1) throw new Error("RELEASE_PRODUTO_MANIFESTO_INVALIDO");
  const git = require("child_process").execFileSync;
  const options = { cwd: root, encoding: "utf8", windowsHide: true, timeout: 30000 };
  git("git", ["merge-base", "--is-ancestor", metadata.commit, "HEAD"], options);
  const revision = JSON.parse(git("git", ["show", metadata.commit + ":package.json"], options));
  if (revision.version !== plan.version || git("git", ["diff", "--name-only", metadata.commit, "HEAD", "--", ".", ":(exclude)" + plan.directory, ":(exclude)release"], options).trim()) {
    throw new Error("RELEASE_PRODUTO_REVISAO_DIVERGENTE");
  }
  for (const [index, file] of expected.entries()) {
    const recorded = metadata.assets[index];
    // A CI recebe os anexos no commit, mesmo que as entradas locais do build sejam ignoradas.
    if (file.source) {
      const input = assertRepositoryTarget(boundary, file.source);
      if (fs.existsSync(input) && digest(fs.readFileSync(input)) !== recorded.sha256) {
        throw new Error("RELEASE_PRODUTO_ORIGEM_DIVERGENTE:" + file.name);
      }
    }
    const bytes = fs.readFileSync(assertRepositoryTarget(boundary, path.join(output, file.name)));
    if (recorded.name !== file.name || recorded.source !== file.source || !bytes.length ||
        bytes.length !== recorded.size || digest(bytes) !== recorded.sha256 || file.sha256 && file.sha256 !== recorded.sha256) {
      throw new Error("RELEASE_PRODUTO_DIVERGENTE:" + file.name);
    }
  }
  return { ...plan, metadata };
}

/** Publica localmente por troca de diretório. O destino anterior nunca é removido ou mesclado. */
function assembleProduct(root, plan, commit, notes, documentation) {
  const boundary = resolveRepositoryBoundary(root);
  const output = assertRepositoryTarget(boundary, plan.directory);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const stage = fs.mkdtempSync(output + ".tmp-");
  try {
    const assets = [];
    for (const file of [...plan.files, { name: "release-note.txt" }, { name: documentationArchiveName(plan.version) }]) {
      const bytes = file.source ? fs.readFileSync(assertRepositoryTarget(boundary, file.source)) :
        file.name === "release-note.txt" ? Buffer.from(notes) : fs.readFileSync(assertRepositoryTarget(boundary, documentation.asset));
      const sha256 = digest(bytes);
      if (!bytes.length || file.source && sha256 !== file.sha256 || file.name === documentationArchiveName(plan.version) && sha256 !== documentation.sha256) {
        throw new Error("RELEASE_PRODUTO_DIVERGENTE:" + file.name);
      }
      replaceRepositoryFile(boundary, path.join(stage, file.name), bytes);
      assets.push({ ...file, size: bytes.length, sha256 });
    }
    const metadata = { profile: plan.profile, version: plan.version, commit, assets };
    replaceRepositoryFile(boundary, path.join(stage, "release.json"), JSON.stringify(metadata));
    fs.renameSync(stage, output);
    return verifyProduct(root, plan);
  } finally {
    if (fs.existsSync(stage)) fs.rmSync(assertRepositoryTarget(boundary, stage), { recursive: true });
  }
}

/** Vincula anexos remotos ao manifesto local confirmado e recusa ambiguidade no provedor. */
function assertProductAssets(metadata, assets) {
  if (!Array.isArray(assets) || assets.length !== metadata.assets.length) throw new Error("ASSETS_PRODUTO_INCOMPLETOS");
  for (const file of metadata.assets) {
    const found = assets.filter(asset => asset.name === file.name);
    if (found.length !== 1 || found[0].size !== file.size || String(found[0].state).toLowerCase() !== "uploaded" ||
        found[0].digest !== "sha256:" + file.sha256) throw new Error("ASSET_PRODUTO_DIVERGENTE:" + file.name);
  }
}

module.exports = { productPlan, assembleProduct, verifyProduct, assertProductAssets, assertReleaseAssets, documentationArchiveName, resolveExistingReleaseTrigger };
