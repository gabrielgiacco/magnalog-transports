// Explicacoes para leigo de cada numero das estatisticas: o que e e para que
// serve. Aparecem no icone "i" ao lado do nome.

const SETA = "A setinha compara com o período anterior do mesmo tamanho (ex.: estes 30 dias contra os 30 dias antes).";

export const EXPLICA_GERAL = {
  concluidas: ["Quantas entregas foram feitas (entregues ou finalizadas) dentro do período.", "Serve para ver o volume de trabalho realizado.", SETA],
  noPrazo: [
    "Das entregas que tinham data agendada, quantas foram entregues no dia marcado ou antes.",
    "Serve para saber se estamos cumprindo o combinado com o cliente. Quanto mais perto de 100%, melhor.",
  ],
  atrasoMedio: [
    "Quando uma entrega atrasou, quantos dias ela atrasou em média.",
    "Ex.: 2 d = as entregas que atrasaram chegaram, em média, 2 dias depois do agendado.",
  ],
  armazem: [
    "Quanto tempo a carga normalmente fica parada no nosso CD, do dia que chega até o dia que é entregue.",
    "Usa a mediana (o caso do meio), para um caso muito demorado não distorcer. Quanto menor, mais rápido a carga sai.",
  ],
  nfs: ["Quantas notas fiscais entraram no sistema (XML importado) no período.", "Mostra quanta carga chegou para a gente trabalhar.", SETA],
  entregasRecebidas: [
    "Quantas entregas foram criadas no período. Uma entrega pode juntar várias notas do mesmo destinatário.",
    "Comparando com as concluídas, dá para ver se está entrando mais carga do que saindo.",
    SETA,
  ],
  ocorrencias: [
    "Quantos problemas foram registrados nas entregas: recusa, cliente fechado, devolução etc.",
    "Serve para ver quantas vezes algo deu errado na hora de entregar. Quanto menor, melhor.",
  ],
  avarias: ["Quantos registros de produto danificado ou faltando foram abertos no período (devoluções não entram).", "Quanto menor, melhor."],
  motivos: [
    "Por que as entregas atrasadas do período não saíram no dia agendado.",
    "O motivo é escolhido no aviso que abre quando se marca uma entrega como entregue depois do dia agendado.",
    "\"Não informado\" = entregas antigas (antes desse aviso existir) ou em que o aviso foi fechado sem escolher. Clique num motivo para ver as entregas.",
  ],
  frete: ["Soma do frete das entregas concluídas no período — quanto essas entregas faturam.", SETA],
  peso: ["Total de toneladas entregues no período.", SETA],
  semanas: [
    "Cada barra é uma semana. A altura é quantas entregas foram concluídas.",
    "Verde = no prazo. Vermelho = atrasadas.",
    "Cinza = sem agendamento: o cliente recebe sem agenda marcada. Não é problema, só não entra na conta do \"no prazo\".",
    "Barra com muito vermelho = semana com problema. Clique na semana para ver quais atrasaram (e por quê) e quais foram sem agendamento.",
  ],
};

export const EXPLICA_MOTORISTA: Record<string, string[]> = {
  nome: ["Nome do motorista e o tipo: Frota (nosso), Terceiro ou Diária."],
  viagens: [
    "Quantas vezes ele saiu com o caminhão numa rota no período (rota cancelada não conta).",
    "Uma viagem pode ter várias entregas. Mostra quem está rodando mais.",
  ],
  entregas: [
    "Quantas entregas ele concluiu no período.",
    "O \"+N\" ao lado são entregas em que ele foi o motorista complementar (ajudou com um segundo veículo).",
  ],
  peso: ["Total de toneladas que ele entregou no período.", "Mostra quem leva mais carga, não só quem faz mais entregas."],
  pctNoPrazo: [
    "Das entregas dele com data agendada, quantas foram entregues no dia marcado ou antes.",
    "Verde = 85% ou mais. Amarelo = de 70% a 85%. Vermelho = menos de 70%.",
    "Serve para ver quem cumpre a agenda com o cliente.",
  ],
  atrasoMedioDias: [
    "Quando ele atrasou, quantos dias atrasou em média.",
    "Ex.: 3 d = nas vezes que atrasou, a entrega chegou 3 dias depois do agendado.",
  ],
  ocorrencias: [
    "Quantos problemas foram registrados nas entregas dele: recusa, cliente fechado, devolução etc.",
    "Clique no número para ver quais foram.",
  ],
  avarias: ["Quantas avarias (produto danificado ou faltando) foram atribuídas a ele no período.", "Devoluções não entram."],
  pctCanhoto: [
    "Das entregas dele, em quantas o canhoto assinado foi anexado no sistema.",
    "O número depois do ponto é quantos dias depois da entrega o canhoto costuma chegar.",
    "Serve para cobrar o comprovante de quem não devolve. Só conta a partir da data de início do canhoto escolhida no filtro.",
  ],
  ocupacaoPct: [
    "Em média, quanto do caminhão ele usou nas viagens: peso carregado ÷ capacidade do veículo.",
    "100% = caminhão cheio. 40% = viajou com mais da metade vazio.",
    "Ocupação baixa pode indicar que dava para juntar cargas numa viagem só.",
  ],
  valorMotorista: ["Quanto foi pago a ele no período (rotas mais entregas diretas)."],
  valorPrejuizo: ["Valor do prejuízo das avarias atribuídas a ele no período."],
};
