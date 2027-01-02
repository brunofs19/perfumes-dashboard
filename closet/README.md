# Closet

App de gestão de roupas para celular, iPad e Mac. Next.js, com o Notion como banco de dados e o Gemini para tratar fotos, ler etiquetas, sugerir looks e vestir o avatar.

## Colocar no ar

1. **Notion**: em https://www.notion.so/profile/integrations crie uma integração interna com leitura, inserção e atualização de conteúdo. Dê acesso a ela (menu ••• > Conexões) nas cinco tabelas: Closet — Acloset, Looks, Pessoas, Viagens e Lavanderia.
2. **Google AI Studio**: em https://aistudio.google.com/apikey crie uma chave, clique em **Set up billing** e compre créditos (**Billing > Buy credits**). Sem créditos, o app não trata fotos e avisa o motivo. As fotos enviadas ao app passam pela IA do Google.
3. **Vercel**: importe o repositório como um projeto novo, com **Root Directory = `closet`**, e cadastre as variáveis de `.env.example`: `CLOSET_SENHA`, `NOTION_TOKEN` e `GEMINI_API_KEY`.
4. Abra o endereço no celular ou iPad e use Compartilhar > Adicionar à Tela de Início.

## Rodar no computador

    cp .env.example .env.local   # preencha os valores
    npm install
    npm run dev

## Regras que valem a pena saber

- Academia, Trabalho e Lazer não se misturam. A separação é feita no servidor (`lib/uso.ts`): a IA só recebe peças do uso pedido. A coluna Uso no Notion manda; vazia, o app deduz pelas ocasiões.
- Peça sem dono é da primeira pessoa cadastrada.
- Impermeabilização aparece em calçados e jaquetas (`impermeabiliza` em `lib/uso.ts`).
- A foto original fica guardada em "Foto original" ao lado da tratada.
- Apagar no app manda para a lixeira do Notion.
