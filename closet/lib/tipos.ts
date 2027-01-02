/** Links temporários do Notion (1h). Vão junto dos dados para a foto não precisar de outra consulta ao Notion. */
export type Links = { foto: string | null; original: string | null };

export type Peca = {
  links: Links;
  id: string;
  nome: string;
  dono: string;
  grupo: string;
  categoria: string;
  marca: string;
  tamanho: string;
  cores: string[];
  tecido: string[];
  estampa: string[];
  estacoes: string[];
  estilos: string[];
  uso: string[]; // os de USOS. Vazio = deduzido pelo tipo da peça em lib/uso.ts
  manga: string;
  caimento: string;
  loja: string;
  preco: number | null;
  dataCompra: string;
  codigo: string;
  impermeabilizado: string; // data; só para calçados e jaquetas
  notas: string;
  usos: number; // quantas vezes foi usada
  ultimoUso: string; // data
  subtipos: string[];
  status: string[];
  lavanderiaAte: string;
  foto: string | null; // versão da foto (muda quando o arquivo muda)
  original: string | null;
  notionUrl: string;
};

export type CamposPeca = Omit<Peca, 'id' | 'links' | 'foto' | 'original' | 'notionUrl' | 'status' | 'subtipos' | 'lavanderiaAte'>;

/** Posição de cada peça no quadro do look, em % do quadro, na ordem de `pecas`. */
export type Posicao = { x: number; y: number; l: number };

export type Look = {
  links: Links;
  id: string;
  nome: string;
  dono: string;
  pecas: string[];
  uso: string;
  montagem: Posicao[];
  foto: string | null;
  notionUrl: string;
};

export type Pessoa = { links: Links; id: string; nome: string; avatar: string | null };

/** O contador como estava antes de somar um uso, para desfazer. */
export type Contagem = Pick<Peca, 'id' | 'usos' | 'ultimoUso'>;

export type Opcoes = Record<
  'grupo' | 'categoria' | 'marca' | 'cores' | 'tecido' | 'estampa' | 'estacoes' | 'estilos' | 'manga' | 'caimento',
  string[]
>;

/** Andamento do tratamento da foto, do servidor para a tela. A foto vai em base64 (webp). */
export type Passo = { etapa?: string; foto?: string; nota?: string; erro?: string; fim?: boolean };

export type Item = { texto: string; ok: boolean };
export type Viagem = {
  id: string; nome: string; dono: string; destino: string; ida: string; volta: string; programacao: string;
  pecas: string[]; naMala: string[]; checklist: Item[]; notionUrl: string;
};
export type Remessa = {
  id: string; nome: string; situacao: string; enviado: string; previsao: string;
  pecas: string[]; devolvidas: string[]; avulsas: string[]; valor: number | null; conferencia: string; temNota: boolean; notionUrl: string;
};
export type Identificada = { descricao: string; candidatos: string[]; certeza: 'alta' | 'media' | 'baixa' };

/** Conversa com o stylist: o que a pessoa disse e o que o Claude respondeu. */
export type LookSugerido = { nome: string; uso: string; pecas: string[]; motivo: string };
export type Resposta = { mensagem: string; looks: LookSugerido[]; atalhos: string[] };
export type Fala = { eu: string } | Resposta;

/** Relógio da tabela de relógios. `dono`: nome da pessoa. Para a outra pessoa, os campos de valor e papéis vêm vazios. */
export type Relogio = {
  links: Links; id: string; dono: string; modelo: string; marca: string; referencia: string; estilo: string; mostrador: string; tamanho: number | null;
  material: string; movimento: string; pulseiras: string; status: string; estado: string; compra: string; garantia: string; revisao: string;
  pago: number | null; pagoUSD: number | null; novo: number | null; novoUSD: number | null; usadoUSD: number | null; faixa: string;
  decisao: string; analise: string; nota: string; manual: string; site: string; documentos: string; observacoes: string;
  foto: string | null; notionUrl: string;
};
/** Perfume da tabela de perfumes. `nivel`: de 0 a 1. */
export type Perfume = {
  links: Links; id: string; dono: string; nome: string; marca: string; categoria: string; concentracao: string; familia: string[]; notas: string;
  periodo: string; ocasiao: string[]; estilo: string; genero: string; nivel: number | null; tamanho: string; avaliacao: string; testado: string;
  compra: string; pago: string; precoUSD: number | null; pais: string; indicado: string; observacoes: string; status: string; prioridade: string; site: string;
  foto: string | null; notionUrl: string;
};

/** `eu`: com uma senha para cada pessoa, o nome de quem entrou. `primeiro`: dono das peças sem dono. `cabePessoa`: ainda dá para cadastrar alguém. `semAcesso`: tabelas que o Notion não deixou ler. */
export type Dados = { eu: string; primeiro: string; cabePessoa: boolean; pecas: Peca[]; looks: Look[]; pessoas: Pessoa[]; viagens: Viagem[]; remessas: Remessa[]; opcoes: Opcoes; relogios: Relogio[]; perfumes: Perfume[]; semAcesso: string[] };

/** Resposta da leitura automática: o que foi lido e o que é só estimativa visual. */
export type Leitura = { campos: Partial<CamposPeca>; estimados: string[] };

export const SEM_PROVADOR = /praia|banho|sunga|biqu[ií]ni|mai[oô]|lingerie|íntim|cueca|calcinha|suti/i;
