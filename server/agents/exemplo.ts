/** Respostas fictícias e completas de cada etapa, usadas nos testes. */
export const exemplo = {
  profile: {
    origin: "Olinda, PE",
    destination_hint: null,
    period: "julho",
    days: 4,
    travelers: { adults: 2, children: 0 },
    budget_brl: 4000,
    style: ["praia"],
    restrictions: [],
    assumptions: [],
  },
  destinations: {
    recommended: {
      name: "Maragogi, AL",
      reason: "Praia calma e perto",
      climate: "Chuva passageira",
      attention: "Conferir a maré",
    },
    alternatives: [{ name: "Tamandaré, PE", reason: "Mais perto" }],
  },
  transport: {
    options: [
      { mode: "avião", duration: "5 h", total_brl: 1600, notes: "Com conexão" },
      { mode: "ônibus", duration: "4 h", total_brl: 300, notes: "Direto" },
    ],
    recommended: 1,
    local_transport: { description: "Táxi e caminhada", total_brl: 160 },
  },
  accommodation: {
    options: [
      { type: "pousada", area: "Centro", nightly_brl: 250, nights: 3, reason: "Perto da praia" },
      { type: "hotel", area: "Orla", nightly_brl: 480, nights: 3, reason: "Vista" },
    ],
    recommended: 0,
  },
  experiences: {
    days: [
      { day: 1, theme: "Chegada", morning: "Viagem", afternoon: "Orla", evening: "Jantar", cost_brl: 0 },
      { day: 2, theme: "Piscinas naturais", morning: "Passeio", afternoon: "Praia", evening: "Descanso", cost_brl: 240 },
      { day: 3, theme: "Praias vizinhas", morning: "Antunes", afternoon: "Barra Grande", evening: "Feira", cost_brl: 100 },
      { day: 4, theme: "Volta", morning: "Praia", afternoon: "Viagem", evening: "Casa", cost_brl: 0 },
    ],
    food: "Peixe e tapioca",
    food_total_brl: 800,
  },
  financial: { savings: ["Levar lanche no passeio"] },
};
