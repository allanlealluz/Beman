#!/usr/bin/env node
/**
 * Mescla a rotina de estudos num backup exportado do Beman, sem apagar
 * perfil, ajustes, tarefas ou sessões existentes.
 *
 * Uso:
 *   node scripts/merge-rotina-estudos.mjs <backup.json> <rotina.json> <saida.json>
 *
 * Exemplo:
 *   node scripts/merge-rotina-estudos.mjs "beman-dados-2026-12-20.json" docs/rotina-estudos-beman.json docs/beman-com-estudos.json
 *
 * Depois, no Beman: Ajustes → Importar dados → selecione o arquivo de saída.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [backupPath, rotinaPath, outPath] = process.argv.slice(2);

if (!backupPath || !rotinaPath || !outPath) {
  console.error(
    'Uso: node scripts/merge-rotina-estudos.mjs <backup.json> <rotina.json> <saida.json>',
  );
  process.exit(1);
}

const readJson = (path) =>
  JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

const backup = readJson(backupPath);
const rotina = readJson(rotinaPath);

// O export do Beman é o AppData direto; aceitamos também { data: AppData }.
const data = backup.data ?? backup;
const novos = rotina.data?.routineItems ?? rotina.routineItems ?? [];
const existentes = Array.isArray(data.routineItems) ? data.routineItems : [];

const titulosExistentes = new Set(existentes.map((item) => item.title));
const adicionar = novos.filter((item) => !titulosExistentes.has(item.title));

const merged = {
  ...data,
  updatedAt: new Date().toISOString(),
  routineItems: [...existentes, ...adicionar],
};

writeFileSync(outPath, JSON.stringify(merged, null, 2));

console.log(`${adicionar.length} item(ns) de rotina adicionado(s).`);
console.log(`Arquivo gerado: ${outPath}`);
console.log('Agora importe esse arquivo em Ajustes → Importar dados.');
