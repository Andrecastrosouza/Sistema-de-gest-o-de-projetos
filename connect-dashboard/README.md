Projeto front-end minimal que replica o layout do print.

Como usar

1. Abra `connect-dashboard/index.html` no seu navegador.
2. Preencha nome, responsável e escolha criticidade.
3. Clique em `+ Adicionar Projeto` para ver o cartão aparecer.

Funcionalidades

- Adicionar projetos com responsável e criticidade
- Filtrar por criticidade e buscar por nome
- Marcar como concluído / reabrir
- Persistência local via `localStorage`
 - Editar projetos inline (botão "Editar" nos cartões)
 - Editar projetos inline (botão "Editar" nos cartões)
 - Campo de `Data de início` por projeto
 - Histórico de comentários dentro de cada cartão (comentários persistem no `localStorage`)

Testes rápidos

1. Abra `connect-dashboard/index.html` no navegador.
2. Adicione um projeto (preencha `Data de início` se quiser).
3. No cartão do projeto, adicione comentários usando o campo "Adicionar comentário" — eles ficam salvos como histórico.
4. Clique em Editar no cartão para alterar nome, responsável, criticidade e data de início.
6. No modo de edição há uma opção "Impedimento" (switch) para marcar/desmarcar o projeto como com impeditivos — isso atualiza o contador "Projetos com impeditivos".
5. Use os chips para filtrar e a busca para localizar projetos.

Integração com Supabase
----------------------

Você pode opcionalmente persistir os projetos no Supabase em vez de usar apenas o `localStorage`.

1. Criar projeto no Supabase
	- Entre em https://app.supabase.com e crie um novo projeto.
	- Anote a `API URL` (formato: `https://<seu-projeto>.supabase.co`) e a `anon` key (API key pública).

2. Criar tabela `projects`
	- No SQL Editor do Supabase rode o comando abaixo para criar a tabela (ajuste nomes se preferir):

```sql
create table projects (
  id text primary key,
  name text,
  responsavel text,
  criticidade text,
  startDate text,
  endDate text,
  comments jsonb,
  status text,
  created bigint,
  updated bigint,
  blocked boolean
);
```

3. Políticas (opcional para produção)
	- Para desenvolvimento local você pode manter as permissões padrão (public). Em produção, habilite Row Level Security (RLS) e crie policies apropriadas.

4. Configurar o frontend
	- Abra `app.js` e substitua os placeholders no topo do arquivo:
	  - `SUPABASE_URL` → sua `API URL`
	  - `SUPABASE_KEY` → sua `anon` key

	- O `index.html` já inclui o CDN do `@supabase/supabase-js`; não é necessário instalar nada.

5. Como funciona
	- Quando `SUPABASE_URL`/`SUPABASE_KEY` estiverem preenchidos, o app tentará carregar os projetos de Supabase e fará `upsert` nas mudanças (criar/atualizar) e `delete` quando um projeto for removido.
	- Se os valores estiverem com os placeholders, o app usa `localStorage` normalmente.

Problemas comuns
- Se os dados não aparecerem, verifique a tabela `projects` no Supabase e as chaves usadas.
- Logs e erros aparecem no console do navegador para ajudar no diagnóstico.

Se quiser, atualizo aqui o `README.md` com instruções passo a passo para criar um projeto Supabase gratuito e coloco exemplo de requests curl.