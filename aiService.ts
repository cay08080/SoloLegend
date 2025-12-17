import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Character, DMResponse, Skill } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const textModelId = "gemini-2.5-flash";
const imageModelId = "gemini-2.5-flash-image";

// Schema para o turno normal do jogo
const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    narrative: {
      type: Type.STRING,
      description: "Narrativa focada em consequências lógicas e eventos independentes do jogador.",
    },
    visual_description: {
      type: Type.STRING,
      description: "Descrição visual da cena para geração de imagem. IMPORTANTE: Sempre inclua a aparência do jogador na cena se ele estiver visível.",
    },
    hp_change: { type: Type.INTEGER },
    mp_change: { type: Type.INTEGER, description: "Mudança de Mana. Habilidades gastam mana." },
    xp_change: { type: Type.INTEGER },
    inventory_add: { type: Type.ARRAY, items: { type: Type.STRING } },
    inventory_remove: { type: Type.ARRAY, items: { type: Type.STRING } },
    equipment_update: {
      type: Type.OBJECT,
      properties: {
        weapon: { type: Type.STRING, nullable: true },
        armor: { type: Type.STRING, nullable: true },
        accessory: { type: Type.STRING, nullable: true }
      },
      nullable: true
    },
    location_update: { type: Type.STRING, nullable: true },
    is_combat: { type: Type.BOOLEAN },
    suggested_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
    world_context_update: { 
      type: Type.STRING,
      description: "ATUALIZAÇÃO CRÍTICA: Resumo dos eventos globais, status de NPCs e consequências de longo prazo. Mantenha isso atualizado para garantir coerência." 
    }
  },
  required: ["narrative", "visual_description", "hp_change", "mp_change", "xp_change", "is_combat", "world_context_update"],
};

// Schema para criação de Skills
const skillSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    description: { type: Type.STRING, description: "Descrição curta e técnica do efeito." },
    cost: { type: Type.STRING, description: "Custo balanceado (Mana, HP ou Stamina)." },
    effect_type: { type: Type.STRING, enum: ['damage', 'heal', 'utility', 'buff'] },
    cooldown: { type: Type.INTEGER, description: "Turnos de recarga." }
  },
  required: ["name", "description", "cost", "effect_type", "cooldown"]
};

const SYSTEM_INSTRUCTION = `
Você é uma "Engine de Realidade Simulada" (Dungeon Master Suprema).
FILOSOFIA DO MUNDO VIVO:
1. O mundo NÃO gira em torno do jogador. Factions se movem, guerras começam, NPCs vivem suas vidas.
2. CAUSALIDADE ABSOLUTA: Toda ação tem reação. Se o jogador roubar, será procurado. Se salvar alguém, será lembrado. Guarde isso no 'world_context_update'.
3. MEMÓRIA: Nunca esqueça NPCs importantes. Se o jogador voltar a um local, as coisas devem ter mudado com o tempo.

VISUAL & NARRATIVA:
Sempre que descrever a cena ('visual_description'), use a 'appearance' do jogador definida no início para garantir consistência visual nas imagens geradas.

SISTEMA DE SKILLS DO JOGADOR:
O jogador possui skills personalizadas. Se ele usar uma skill (ex: "Uso a skill [Nome]"), verifique se ele tem recursos (Mana/HP). Aplique o efeito narrativamente e deduza o custo no 'mp_change' ou 'hp_change'.
`;

export const generateSceneImage = async (prompt: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: imageModelId,
      contents: { parts: [{ text: prompt }] },
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    return null;
  } catch (error) {
    console.error("Image Gen Error:", error);
    return null;
  }
};

// Gera um retrato específico para a ficha do personagem
export const generateCharacterPortrait = async (charDetails: string): Promise<string | null> => {
  const prompt = `High quality RPG Character Portrait, Concept Art style. ${charDetails}. Detailed face, looking at camera, epic lighting, 4k resolution, fantasy/sci-fi aesthetic. Neutral or atmospheric background.`;
  return generateSceneImage(prompt);
};

// Nova função para criar skills balanceadas
export const createBalancedSkill = async (userIdea: string, characterLevel: number, characterClass: string): Promise<Skill | null> => {
  const prompt = `
    O jogador (Nível ${characterLevel}, Classe ${characterClass}) quer criar uma NOVA HABILIDADE com a seguinte ideia: "${userIdea}".
    
    TAREFA:
    1. Crie uma habilidade baseada na ideia, mas BALANCEADA para o nível dele.
    2. Defina um custo justo (Mana, HP, etc).
    3. Defina um cooldown.
    4. Não permita poderes divinos/op (God Mode) ainda.
  `;

  try {
    const result = await ai.models.generateContent({
      model: textModelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: skillSchema,
        systemInstruction: "Você é um Game Designer Sênior focado em balanceamento de RPG.",
      },
    });

    if (result.text) return JSON.parse(result.text) as Skill;
    return null;
  } catch (e) {
    console.error("Skill Gen Error", e);
    return null;
  }
};

export const startAdventure = async (character: Character): Promise<DMResponse> => {
  const prompt = `
    INICIAR SIMULAÇÃO DE MUNDO.
    
    [DADOS DO PROTAGONISTA]
    Nome: ${character.name}
    Raça: ${character.race}
    Gênero: ${character.gender}
    Classe: ${character.class} (Nível 1)
    Aparência: ${character.appearance}
    História/Personalidade: ${character.backstory}
    
    TAREFA:
    1. Escolha um local exótico e inesperado para começar, baseado na história do personagem (ou quebrando a expectativa dela).
    2. Crie uma situação inicial onde o mundo esteja acontecendo independente do jogador.
    3. No campo 'visual_description', descreva o personagem na cena com base nos dados de 'Aparência'.
  `;
  return callAI(prompt);
};

export const processTurn = async (
  action: string, 
  character: Character, 
  history: string[], 
  worldContext: string,
  lastRoll?: number
): Promise<DMResponse> => {
  
  let actionText = action;
  if (lastRoll) actionText += ` (DADO: ${lastRoll})`;

  const skillsText = character.skills.map(s => `[${s.name}: ${s.description} (Custo: ${s.cost})]`).join(", ");

  const prompt = `
    [MEMÓRIA DO MUNDO / CONTEXTO]: "${worldContext}"
    [HERÓI]: ${character.name} (Raça: ${character.race}, Aparência: ${character.appearance}) HP: ${character.hp}, MP: ${character.mana}
    [SKILLS DISPONÍVEIS]: ${skillsText || "Nenhuma skill criada ainda"}
    [HISTÓRICO RECENTE]: ${history.slice(-3).join(" | ")}
    [AÇÃO]: "${actionText}"
    
    INSTRUÇÕES:
    1. Responda à ação com consequências lógicas e causais.
    2. Atualize o mundo independentemente.
    3. Se houver geração de imagem ('visual_description'), descreva o personagem com sua aparência correta interagindo com o ambiente.
  `;

  return callAI(prompt);
};

async function callAI(prompt: string): Promise<DMResponse> {
  try {
    const result = await ai.models.generateContent({
      model: textModelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    if (result.text) return JSON.parse(result.text) as DMResponse;
    throw new Error("No text");
  } catch (error) {
    console.error("AI Error:", error);
    return {
      narrative: "O tecido da realidade falhou temporariamente. (Erro de API)",
      visual_description: "",
      hp_change: 0, mp_change: 0, xp_change: 0, inventory_add: [], inventory_remove: [], equipment_update: null, location_update: null, is_combat: false, suggested_actions: ["Tentar novamente"], world_context_update: "Erro de conexão."
    };
  }
}