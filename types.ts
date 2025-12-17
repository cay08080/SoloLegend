export enum CharacterClass {
  WARRIOR = 'Guerreiro',
  MAGE = 'Mago',
  ROGUE = 'Ladino',
  CLERIC = 'Clérigo'
}

export interface Equipment {
  weapon: string;
  armor: string;
  accessory: string;
}

export interface Skill {
  name: string;
  description: string;
  cost: string; // Ex: "5 Mana", "10 HP", "1 Turno"
  effect_type: 'damage' | 'heal' | 'utility' | 'buff';
  cooldown: number; // Turnos
}

export interface Character {
  name: string;
  class: CharacterClass;
  race: string;
  gender: string;
  appearance: string;
  backstory: string;
  portraitUrl?: string; // Novo: URL da imagem do personagem gerada na criação
  
  level: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  xp: number;
  inventory: string[]; 
  equipment: Equipment; 
  skills: Skill[]; 
  attributes: {
    strength: number;
    dexterity: number;
    intelligence: number;
    wisdom: number;
  };
}

export interface GameState {
  locationName: string;
  isCombat: boolean;
  lastTurnSummary: string;
  worldContext: string;
}

export interface DMResponse {
  narrative: string;
  visual_description: string;
  hp_change: number;
  mp_change: number; 
  xp_change: number;
  inventory_add: string[];
  inventory_remove: string[];
  equipment_update: Partial<Equipment> | null;
  location_update: string | null;
  is_combat: boolean;
  suggested_actions: string[];
  world_context_update: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'dm' | 'system';
  content: string;
  imageUrl?: string;
  type?: 'narrative' | 'roll' | 'info';
}