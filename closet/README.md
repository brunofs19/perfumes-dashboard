# Closet

App de gestão de roupas para celular, iPad e Mac. Next.js, com o Notion como banco de dados. O Claude lê fotos, etiquetas e notas e sugere looks e malas; o Gemini só gera imagens: trata as fotos e veste o avatar.

## Colocar no ar

1. **Notion**: em https://www.notion.so/profile/integrations crie uma integração interna com leitura, inserção e atualização de conteúdo. Dê acesso a ela (menu ••• > Conexões) nas cinco tabelas: Closet — Acloset, Looks, Pessoas, Viagens e Lavanderia.
2. **Claude**: em https://platform.claude.com/keys/api-keys crie uma chave com o escopo de um workspace (com o escopo Organização, os pedidos são recusados) e compre créditos em https://platform.claude.com/spending/billing. É uma conta à parte da assinatura do Claude. Sem chave ou créditos, o app não preenche os campos nem sugere, e avisa o motivo.
3. **Google AI Studio**: em https://aistudio.google.com/apikey crie uma chave, clique em **Set up billing** e compre créditos (**Billing > Buy credits**). Sem créditos, o app não trata fotos e avisa o motivo.
4. **Vercel**: importe o repositório como um projeto novo, com **Root Directory = `closet`**, e cadastre as variáveis de `.env.example`: `CLOSET_SENHA`, `NOTION_TOKEN`, `ANTHROPIC_API_KEY` e `GEMINI_API_KEY`.
5. Abra o endereço no celular ou iPad e use Compartilhar > Adicionar à Tela de Início.

## Rodar no computador

    cp .env.example .env.local   # preencha os valores
    npm install
    npm run dev

## Regras que valem a pena saber

- O closet é desenhado como um armário (`components/Armario.tsx`). O lugar de cada tipo está em `lib/armario.ts`: cabide, presilha, prateleira ou gaveta, com as medidas em centímetros. Tipo com 10 peças ou mais ganha um vão só dele; os menores dividem um.
- O servidor recorta o fundo da foto e põe a peça na altura certa do cabide (`lib/recorte.ts`). Foto com fundo que não seja branco ou transparente aparece inteira, sem recorte.
- As imagens do móvel (`app/armario/`) são cenas 3D feitas no Blender. `vao-94.webp`, por exemplo, mostra 200 cm de largura por 94 cm de altura, mais 9 cm do tampo de baixo.
- São seis usos: Trabalho, Academia, Viagem, Praia, Festa e Casual, e uma peça pode ter vários. Um look é de um uso só, e a separação é feita no servidor (`lib/uso.ts`): a IA só recebe peças do uso pedido. A coluna Uso no Notion manda; vazia, o app deduz pelo tipo da peça. O estilo da peça vai para a IA como sinal de formalidade. Roupa de treino fica só em Academia, e roupa de banho, só em Praia.
- "Usei hoje", na peça ou num look salvo, soma um uso em cada peça, no máximo um por dia (`app/api/pecas/usar`). O app grava as colunas Usos, Último uso e Custo por uso. Copiar a tabela do Acloset de novo pode apagar essa contagem.
- A foto tratada tem posição padrão: calçado com o bico para a direita e boné de frente (`APRESENTACAO` em `lib/gemini.ts`). Peça antiga fora do padrão se acerta em Editar, "Tratar foto".
- "O que vestir hoje?", no closet, é uma conversa com o Claude (`conversarStylist` em `lib/claude.ts`). Ele só recebe as peças disponíveis da pessoa, e o look que mistura usos é descartado no servidor.
- Com `CLOSET_SENHA_2`, cada pessoa tem a sua senha e cuida só do que é seu (`lib/acesso.ts`): `CLOSET_SENHA` é da primeira pessoa cadastrada em Avatar e `CLOSET_SENHA_2`, da segunda. A lavanderia é da casa, e a busca do closet mostra também as peças do outro, só para consulta e sem o preço. Sem ela, uma senha abre tudo.
- O tom ao lado de cada cor está em `CORES` (`lib/armario.ts`). O retalho de cada estampa está em `components/amostras.tsx`; estampa sem retalho próprio usa o último.
- O gesto de voltar fecha uma coisa por vez, e cada folha aberta tem uma entrada no histórico do navegador (`components/voltar.ts`). As abas visitadas continuam montadas, para manter a busca e a posição.
- Peça sem dono é da primeira pessoa cadastrada.
- As gavetas Relógios e Perfumes leem duas tabelas à parte no Notion (`listarColecoes` em `lib/notion.ts`), sem gravar nada nelas. A integração precisa de acesso às duas; sem ele, o closet abre igual e avisa. Os ids podem ser trocados em `NOTION_RELOGIOS` e `NOTION_PERFUMES`.
- Cada coleção é da primeira pessoa cadastrada. Para um item ser da outra pessoa, crie na tabela a coluna Dono, de seleção, com o nome dela. Quem não é dono só acha o item pela busca, sem valores nem papéis (`lib/colecoes.ts`).
- As fotos do closet entram na ficha do relógio quando a marca é a mesma e a referência aparece no código, no nome ou nas notas da peça. Sem referência, entram só se um único relógio servir.
- Impermeabilização aparece em calçados e jaquetas (`impermeabiliza` em `lib/uso.ts`).
- Tratar a foto leva de 1 a 3 minutos (`lib/tratar.ts`): o Claude descreve a peça e acha etiqueta, logo e botões; o Google refaz a foto em estúdio vendo esses detalhes de perto; o Claude compara com a peça real; o Google corrige só o que saiu diferente. Se algo ainda puder estar errado, o app diz o quê. Sem o Claude, a foto sai sem essa conferência.
- Cada foto tratada custa por volta de US$ 0,25, e até o dobro quando precisa de mais correções (estimativa pelos preços de tabela das duas IAs).
- As fotos enviadas ao app passam pelas duas IAs. O modelo do Claude usado exige que a Anthropic guarde os pedidos por 30 dias.
- A IA preenche os campos sozinha ao receber a foto. Numa peça já salva, "Preencher campos" completa só o que está vazio.
- A foto original fica guardada em "Foto original" ao lado da tratada, em tamanho maior, porque é dela que os detalhes são copiados quando a foto é tratada de novo.
- Apagar no app manda para a lixeira do Notion.
