# Banco Imobiliário — V1

## Release

- Versão: `1.1.3` (SemVer), definida no `package.json` raiz, nos workspaces e no `package-lock.json`.
- O procedimento de incremento está no [README](../README.md); o padrão comum dos apps da VPS está no [README da configuração da VPS](../work/configuracao-vps/README.md).

## Arquitetura

- Frontend: React 18 + Vite em `web/`.
- API: Fastify + Socket.IO em `api/`; em produção também serve os arquivos estáticos do frontend.
- Persistência: arquivos JSON no volume Docker `banco-imobiliario-data`, montado em `/data`. Perfis são persistentes; encerramento da partida remove os dados da sala e o histórico dela, mantendo os perfis.
- Deploy: serviço único `app` definido em `compose.vps.yml`, limitado ao loopback da VPS na porta `5212`, atrás do Nginx. A comunicação em tempo real usa Socket.IO.

## Desenvolvimento e publicação

Na raiz do projeto:

```sh
npm install
npm run build
```

O deploy de produção é feito pela automação da VPS para a branch configurada. O Compose desta aplicação usa um container e um volume próprios; não remova o volume em atualizações normais.

## Dados e operação

- `GET /healthz` é o health check do container.
- Perfis ficam no volume entre partidas e reinícios do app.
- Cada sala mantém seus empresários e logs no mesmo volume até a partida ser encerrada.
- Logs operacionais do container têm rotação configurada no Compose; encerramento da partida limpa os registros de jogo da sala.
- A lista inicial comporta até oito empresários por sala; a interface mostra a versão e oferece aviso de atualização via PWA.
