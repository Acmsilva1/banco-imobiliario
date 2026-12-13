# Banco imobiliário (web)

Jogo web. Estrutura por feature: `web/src/features/bank/`, `web/src/features/lobby/`, partilhados em `web/src/shared/`.

## Versão e releases

O projeto usa SemVer (`MAJOR.MINOR.PATCH`). A versão atual da V1 é **1.0.0** e fica sincronizada no `package.json` raiz, nos workspaces e no `package-lock.json`.

- Correção compatível: `npm run version:patch` (ex.: `1.0.0` → `1.0.1`).
- Funcionalidade compatível: `npm run version:minor` (ex.: `1.0.1` → `1.1.0`).
- Mudança incompatível: `npm run version:major` (ex.: `1.1.0` → `2.0.0`).
- Depois do bump, confira os manifests e o lockfile, faça commit e push. O deploy da VPS acompanha a branch configurada para o app.

O padrão compartilhado de versão e publicação está no README central da configuração da VPS.

## Documentação e agentes

- [documento.md](documento.md) — arquitetura e notas técnicas.
- [mudanca_arquitetura.md](mudanca_arquitetura.md) — histórico de migração e convenções.
- **[agents.md](agents.md)** — guia para Cursor (com **Checkpoint** no fim).

## Dev

Ver `package.json`: Vite em porta **5181** (`strictPort`).

`npm run build` compila API e frontend. Em produção, ambos rodam no container `app`, servidos pela porta interna 3000.
