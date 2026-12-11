# Festivity

Monorepo da aplicação Festivity.

## Estrutura

- `frontend/`: aplicação React/Vite. Interface, rotas, componentes e dados locais do navegador.
- `backend/`: reservado para a API e banco de dados. Atualmente não possui implementação.
- `node_modules/`: dependências locais, geradas pelo npm.
- `dist/`: saída de produção do frontend, gerada pelo build e ignorada pelo Git.

## Executar

```powershell
npm install
npm run dev
```

## Comandos

```powershell
npm run typecheck
npm test
npm run build
npm run preview
```
